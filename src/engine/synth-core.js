// Synth core: renders a list of parameter frames to audio samples, one continuous voice from the first frame to the last.
// Source: glottal pulse train (one phase for the whole phrase) + aspiration noise -> cascade of formant resonators.
// Frication: separate noise through one filter, added after the resonators. Pure code: no Web Audio, runs in the browser and in Node.
export const FRAME_SECONDS = 0.005;
/** Filter kinds of the frication noise (stored per frame). */
export const FILTER_TYPES = { none: 0, highpass: 1, lowpass: 2, bandpass: 3 };

const VOICE_GAIN = 0.06; // calibrates the cascade output: a vowel of voicing 1 has a comfortable level
const ASPIRATION_GAIN = 1.1; // breath noise relative to the voice excitation
const PRE_EMPHASIS = 0.8; // share of the previous sample taken off the voice: lifts the highs, so upper formants stand out like in speech
const TURBULENCE_RATE = 40; // Hz: how fast the loudness of frication noise wanders
const BURST_ATTACK = 0.0008; // seconds a burst takes to reach its level
const UPDATE_EVERY = 8; // samples between coefficient updates
const LIMITER_Q = [0.5412, 1.3065]; // Q of the two stages of a 4th-order Butterworth lowpass
const POLE_SHARE = 0.4; // how much of the extra low nasal resonance is added: too much turns every nasal into the same hum
const NASAL_BANDWIDTHS = { zero: 120, pole: 100 }; // Hz: width of the nasal notch and of the extra nasal resonance
const PULSE = { open: 0.4, close: 0.16 }; // glottal pulse: opening and closing share of the period

/** All parameters of the voice over time, one value per frame (FRAME_SECONDS apart). */
export function createFrames(count) {
  const array = () => new Float32Array(count);
  return {
    count, f0: array(), av: array(), ah: array(), af: array(), f1: array(), f2: array(), f3: array(), gain3: array().fill(1), damping: array().fill(1),
    nasalMix: array(), nasalZero: array().fill(1000), nasalPole: array().fill(270), // nasal side branch: how much of it is in the path, and where its zero and pole sit (Hz)
    vibrato: array(), filterFreq: array(), filterQ: array(), filterType: new Uint8Array(count),
    filter2Freq: array(), filter2Q: array(), filter2Type: new Uint8Array(count), // optional second stage of the frication filter (sibilants: a highpass and a lowpass)
    events: [], // bursts: short noise clicks that need finer timing than a frame
  };
}

/** A burst event: noise through one filter that starts at `time` (s) and dies away with time constant `decay` (s) from `level`. */
export function createBurst(time, decay, level, type, freq, q) {
  return { time, decay, level, type: FILTER_TYPES[type], freq, q };
}

/** Derivative of the glottal flow at phase 0..1 of a period, scaled so the closing peak is 1. */
export function glottalPulse(phase) {
  const { open, close } = PULSE;
  if (phase < open) return (close / open) * Math.sin(Math.PI * phase / open);
  if (phase < open + close) return -Math.sin(Math.PI * (phase - open) / (2 * close));
  return 0;
}

function resonator(freq, bandwidth, T) {
  const c = -Math.exp(-2 * Math.PI * bandwidth * T), b = 2 * Math.exp(-Math.PI * bandwidth * T) * Math.cos(2 * Math.PI * freq * T);
  return { a: 1 - b - c, b, c, y1: 0, y2: 0, x1: 0, x2: 0, zeroA: 1, zeroB: 0, zeroC: 0 };
}
/** Anti-resonator (a notch, gain 1 at DC): the zero of a nasal. State: x1, x2. */
function setAntiResonator(r, freq, bandwidth, T) {
  setResonator(r, freq, bandwidth, T);
  r.zeroA = 1 / r.a; r.zeroB = -r.b / r.a; r.zeroC = -r.c / r.a;
}
function runAntiResonator(r, x) {
  const y = r.zeroA * x + r.zeroB * r.x1 + r.zeroC * r.x2;
  r.x2 = r.x1; r.x1 = x;
  return y;
}
function setResonator(r, freq, bandwidth, T) {
  r.c = -Math.exp(-2 * Math.PI * bandwidth * T);
  r.b = 2 * Math.exp(-Math.PI * bandwidth * T) * Math.cos(2 * Math.PI * freq * T);
  r.a = 1 - r.b - r.c;
}
function runResonator(r, x) {
  const y = r.a * x + r.b * r.y1 + r.c * r.y2;
  r.y2 = r.y1; r.y1 = y;
  return y;
}
function newFilter() { return { b0: 0, b1: 0, b2: 0, a1: 0, a2: 0, x1: 0, x2: 0, y1: 0, y2: 0 }; }
/** One sample through a biquad filter (state kept in `f`). */
function runFilter(f, x) {
  const y = f.b0 * x + f.b1 * f.x1 + f.b2 * f.x2 - f.a1 * f.y1 - f.a2 * f.y2;
  f.x2 = f.x1; f.x1 = x; f.y2 = f.y1; f.y1 = y;
  return y;
}
function setFilter(f, type, freq, q, sampleRate) {
  const w = 2 * Math.PI * Math.min(freq, sampleRate * 0.45) / sampleRate, cosW = Math.cos(w), alpha = Math.sin(w) / (2 * Math.max(0.05, q));
  let b0 = 0, b1 = 0, b2 = 0;
  if (type === FILTER_TYPES.lowpass) { b0 = (1 - cosW) / 2; b1 = 1 - cosW; b2 = b0; }
  else if (type === FILTER_TYPES.highpass) { b0 = (1 + cosW) / 2; b1 = -(1 + cosW); b2 = b0; }
  else { b0 = alpha; b2 = -alpha; }
  const a0 = 1 + alpha;
  f.b0 = b0 / a0; f.b1 = b1 / a0; f.b2 = b2 / a0; f.a1 = -2 * cosW / a0; f.a2 = (1 - alpha) / a0;
}

/**
 * Renders frames to samples.
 * options: bandwidths [Hz x3], upper [freq, bandwidth] (a fixed fourth formant), softness (0 = bright pulse, higher = softer),
 * limit (Hz, 0 = off: a steep lowpass on the whole output, speech needs nothing above it), jitter (relative pitch wobble per period), vibratoRate (Hz), emphasis (high-frequency lift 0..1), turbulence (how much the frication loudness wanders, relative), random (() => 0..1, inject a seeded one for repeatable output).
 */
export function renderFrames(frames, sampleRate, options = {}) {
  const { bandwidths = [90, 120, 180], upper = [3600, 300], softness = 1, jitter = 0, vibratoRate = 5.3, emphasis = PRE_EMPHASIS, turbulence = 0.2, limit = 0, random = Math.random } = options;
  const T = 1 / sampleRate, hop = FRAME_SECONDS * sampleRate, total = Math.max(1, Math.floor((frames.count - 1) * hop));
  const out = new Float32Array(total);
  const res = [resonator(500, bandwidths[0], T), resonator(1500, bandwidths[1], T), resonator(2500, bandwidths[2], T), resonator(upper[0], upper[1], T)];
  const nasalZero = resonator(1000, NASAL_BANDWIDTHS.zero, T), nasalPole = resonator(270, NASAL_BANDWIDTHS.pole, T);
  const limiters = [newFilter(), newFilter()]; // 4th-order Butterworth lowpass as two stages
  if (limit > 0) limiters.forEach((f, n) => setFilter(f, FILTER_TYPES.lowpass, limit, LIMITER_Q[n], sampleRate));
  const filter = newFilter(), filter2 = newFilter();
  const turbulenceCoefficient = 1 - Math.exp(-2 * Math.PI * TURBULENCE_RATE * T), turbulenceScale = 1 / (0.58 * Math.sqrt(turbulenceCoefficient / (2 - turbulenceCoefficient)));
  let wander = 0, filterKind2 = 0;
  const tiltCoefficient = 1 - Math.exp(-2 * Math.PI * (9000 / (1 + 1.2 * softness)) * T);
  const waiting = frames.events.map((e) => ({ ...e, state: newFilter() })).sort((a, b) => a.time - b.time);
  for (const e of waiting) setFilter(e.state, e.type, e.freq, e.q, sampleRate);
  let active = [], nextEvent = 0;
  let previous = 0, phase = 0, wobble = 1, vibratoPhase = 0, tilt = 0, filterKind = 0;
  const at = (array, k, fr) => array[k] + (array[k + 1] - array[k]) * fr;
  for (let i = 0; i < total; i++) {
    const pos = i / hop, k = Math.min(frames.count - 2, Math.floor(pos)), fr = pos - k;
    if (i % UPDATE_EVERY === 0) {
      const damp = at(frames.damping, k, fr); // > 1 widens the resonances: a muffled nasal murmur
      setResonator(res[0], at(frames.f1, k, fr), bandwidths[0] * damp, T);
      setResonator(res[1], at(frames.f2, k, fr), bandwidths[1] * damp, T);
      setResonator(res[2], at(frames.f3, k, fr), bandwidths[2] * damp, T);
      setAntiResonator(nasalZero, at(frames.nasalZero, k, fr), NASAL_BANDWIDTHS.zero, T);
      setResonator(nasalPole, at(frames.nasalPole, k, fr), NASAL_BANDWIDTHS.pole, T);
      filterKind = frames.filterType[fr < 0.5 ? k : k + 1];
      if (filterKind) setFilter(filter, filterKind, at(frames.filterFreq, k, fr), at(frames.filterQ, k, fr), sampleRate);
      filterKind2 = frames.filter2Type[fr < 0.5 ? k : k + 1];
      if (filterKind2) setFilter(filter2, filterKind2, at(frames.filter2Freq, k, fr), at(frames.filter2Q, k, fr), sampleRate);
    }
    const av = at(frames.av, k, fr), ah = at(frames.ah, k, fr), af = at(frames.af, k, fr);
    let excitation = 0;
    if (av > 0.0005 || ah > 0.0005) {
      const f0 = at(frames.f0, k, fr) * (1 + at(frames.vibrato, k, fr) * Math.sin(vibratoPhase)) * wobble;
      vibratoPhase += 2 * Math.PI * vibratoRate * T;
      phase += f0 * T;
      if (phase >= 1) { phase -= 1; wobble = 1 + jitter * (random() * 2 - 1); }
      tilt += tiltCoefficient * (glottalPulse(phase) - tilt);
      excitation = av * tilt * 14 + ah * ASPIRATION_GAIN * (random() * 2 - 1);
    }
    let voice = excitation;
    const nasal = at(frames.nasalMix, k, fr);
    if (nasal > 0.001) { // the nose as a side branch: a notch takes energy out, an extra low resonance puts some in
      voice += nasal * (runAntiResonator(nasalZero, voice) - voice);
      voice += nasal * POLE_SHARE * (runResonator(nasalPole, voice) - voice);
    } else { nasalZero.x2 = nasalZero.x1; nasalZero.x1 = voice; runResonator(nasalPole, voice); }
    for (let r = 0; r < 4; r++) { voice = runResonator(res[r], voice); if (r === 2) voice *= at(frames.gain3, k, fr); } // keeps ringing after the voice stops
    const emphasized = voice - emphasis * previous;
    previous = voice;
    let noise = 0;
    if (af > 0.0005 && filterKind) {
      noise = runFilter(filter, random() * 2 - 1);
      if (filterKind2) noise = runFilter(filter2, noise);
      wander += turbulenceCoefficient * ((random() * 2 - 1) - wander); // slow random: turbulence makes the loudness of a hiss waver
      noise *= af * Math.max(0.3, 1 + turbulence * wander * turbulenceScale);
    }
    const now = i * T;
    while (nextEvent < waiting.length && waiting[nextEvent].time <= now) active.push(waiting[nextEvent++]);
    if (active.length) {
      active = active.filter((e) => now - e.time < e.decay * 8);
      for (const e of active) {
        noise += runFilter(e.state, random() * 2 - 1) * e.level * Math.exp(-(now - e.time) / e.decay) * Math.min(1, (now - e.time) / BURST_ATTACK);
      }
    }
    const mixed = emphasized * VOICE_GAIN + noise;
    out[i] = limit > 0 ? runFilter(limiters[1], runFilter(limiters[0], mixed)) : mixed;
  }
  return out;
}

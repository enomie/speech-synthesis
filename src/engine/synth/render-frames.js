// Renders a list of parameter frames to audio samples, one continuous voice from the first frame to the last.
// Source: glottal pulse train (one phase for the whole phrase) + aspiration noise -> formant resonators side by side.
// Frication: separate noise through one filter, added after the formants. Pure code: no Web Audio, runs in the browser and in Node.
import { FRAME_SECONDS, FILTER_TYPES, CLEAR_FORMANTS } from './frames.js';
import { setNotch, resonator, setResonator, runResonator, newFilter, runFilter, setFilter } from './filters.js';
import { PULSE, glottalPulse } from './source.js';

const HIGH_GAIN = 0.19; // level of the parallel high branch (presence)
const ASPIRATION_GAIN = 1.1; // breath noise relative to the voice excitation
const TURBULENCE_RATE = 40; // Hz: how fast the loudness of frication noise wanders
const BURST_ATTACK = 0.0008; // seconds a burst takes to reach its level
const UPDATE_EVERY = 8; // samples between coefficient updates
const LIMITER_Q = [0.5098, 0.6013, 0.9, 2.5629]; // Q of the four stages of an 8th-order Butterworth lowpass: steep enough to cut the noise above the band
const POLE_SHARE = 0.4; // how much of the extra low nasal resonance is added: too much turns every nasal into the same hum
const NASAL_BANDWIDTHS = { zero: 120, pole: 100 }; // Hz: width of the nasal notch and of the extra nasal resonance
const HIGH_NOISE = 0.04; // noise in the parallel high branch, relative to the voicing: real voices are not purely periodic up there
const CLEAR_GAIN = 0.19; // level of the formant bank
const SOURCE_ROLL_OFF = 0.8; // the source gets quieter towards the top: each formant is levelled by (its frequency / ROLL_OFF_FROM) to this power, so the table levels are what is heard
const ROLL_OFF_FROM = 600; // Hz
const BODY_GAIN = 0.05; // the fundamental next to the formants: without it a high voice sounds thin
const GROWL = { subharmonic: 0.5, jitter: 0.04, noise: 0.6, depth: 0.45, rate: 34 }; // options.roughness 1: every other period weaker, pitch wobble, noise in the open pulse, and a fast flutter (Hz) of the loudness
const DRIFT = { pitch: 0.018, loudness: 0.16, formant: 0.025, rate: 7 }; // options.drift 1: how far pitch, loudness and formants wander, and how many new targets per second
const EFFORT_LIFT = 1.5; // a shouting voice: how much louder the formants above the second get
const GRAIN_NOISE = 0.6; // texture of real vowels (frames.grain 1): breath noise in the open part of the pulse
const LEAN_BODY = 0.45; // options.lean 1: the share of BODY_GAIN that is left, as in recordings where the fundamental does not dominate
const CROAK = { jitter: 0.03, shimmer: 0.3 }; // frames.croak 1: pitch and loudness wobble per period

/**
 * Renders frames to samples.
 * options: higher [[freq, Q, gain]] (parallel bands for the highs the formants lose) and presence (their level, 0 = off), softness (0 = bright pulse, higher = softer),
 * roughness (0 = off: a growl on the voice, in both voice models),
 * drift (0 = off: pitch, loudness and formants wander slowly, as in a living voice),
 * lean (0..1: how far the extra fundamental of the clear voice is taken back),
 * limit (Hz, 0 = off: a steep lowpass on the whole output, speech needs nothing above it), jitter (relative pitch wobble per period), vibratoRate (Hz), turbulence (how much the frication loudness wanders, relative), random (() => 0..1, inject a seeded one for repeatable output).
 */
export function renderFrames(frames, sampleRate, options = {}) {
  const { softness = 1, presence = 0, higher = [], jitter = 0, lean = 0, roughness = 0, drift = 0, vibratoRate = 5.3, turbulence = 0.2, limit = 0, random = Math.random } = options;
  const bodyGain = BODY_GAIN * (1 - lean * (1 - LEAN_BODY));
  const T = 1 / sampleRate, hop = FRAME_SECONDS * sampleRate, total = Math.max(1, Math.floor((frames.count - 1) * hop));
  const out = new Float32Array(total);
  const top = higher.map(([freq, q, gain]) => {
    const filter = newFilter();
    setFilter(filter, FILTER_TYPES.bandpass, freq, q, sampleRate);
    return { filter, gain };
  });
  let lastExcitation = 0, pitch = 0;
  const bank = Array.from({ length: CLEAR_FORMANTS }, () => ({ filter: newFilter(), gain: 0 }));
  const body = newFilter(), notch = newFilter(); // notch: the nasal zero, which must not lift the highs
  const nasalPole = resonator(270, NASAL_BANDWIDTHS.pole, T);
  const limiters = LIMITER_Q.map(() => newFilter()); // 8th-order Butterworth lowpass as four stages
  if (limit > 0) limiters.forEach((f, n) => setFilter(f, FILTER_TYPES.lowpass, limit, LIMITER_Q[n], sampleRate));
  const filter = newFilter(), filter2 = newFilter();
  const turbulenceCoefficient = 1 - Math.exp(-2 * Math.PI * TURBULENCE_RATE * T), turbulenceScale = 1 / (0.58 * Math.sqrt(turbulenceCoefficient / (2 - turbulenceCoefficient)));
  let wander = 0, filterKind2 = 0;
  const tiltAt = (effort) => 1 - Math.exp(-2 * Math.PI * (9000 / (1 + 1.2 * softness * (1 - effort))) * T); // effort sharpens the pulse
  let tiltCoefficient = tiltAt(0), shimmer = 1, isWeakPeriod = false, growlPhase = 0;
  const waiting = frames.events.map((e) => ({ ...e, state: newFilter() })).sort((a, b) => a.time - b.time);
  for (const e of waiting) setFilter(e.state, e.type, e.freq, e.q, sampleRate);
  let active = [], nextEvent = 0;
  let phase = 0, wobble = 1, vibratoPhase = 0, tilt = 0, filterKind = 0;
  const wanderer = () => { // a slow random curve in -1..1
    let from = 0, to = 0, progress = 1;
    return () => {
      progress += DRIFT.rate * UPDATE_EVERY * T;
      if (progress >= 1) { progress -= 1; from = to; to = random() * 2 - 1; }
      return from + (to - from) * (0.5 - 0.5 * Math.cos(Math.PI * progress));
    };
  };
  const pitchWander = wanderer(), loudnessWander = wanderer(), formantWanders = [wanderer(), wanderer(), wanderer()];
  let driftPitch = 1, driftLoudness = 1;
  const driftFormants = [1, 1, 1];
  const at = (array, k, fr) => array[k] + (array[k + 1] - array[k]) * fr;
  for (let i = 0; i < total; i++) {
    const pos = i / hop, k = Math.min(frames.count - 2, Math.floor(pos)), fr = pos - k;
    if (i % UPDATE_EVERY === 0) {
      if (drift > 0) {
        driftPitch = 1 + drift * DRIFT.pitch * pitchWander();
        driftLoudness = 1 + drift * DRIFT.loudness * loudnessWander();
        formantWanders.forEach((next, n) => { driftFormants[n] = 1 + drift * DRIFT.formant * next(); });
      }
      const damp = at(frames.damping, k, fr); // > 1 widens the resonances: a muffled nasal murmur
      setResonator(nasalPole, at(frames.nasalPole, k, fr), NASAL_BANDWIDTHS.pole, T);
      tiltCoefficient = tiltAt(at(frames.effort, k, fr));
      const lift = 1 + EFFORT_LIFT * at(frames.effort, k, fr);
      bank.forEach((band, n) => {
        let freq = at(frames.clearFreq[n], k, fr) * (driftFormants[n] || 1);
        if (n === 0) freq = Math.max(freq, pitch); // as singers do: the lowest resonance never stays below the note
        const width = Math.max(30, at(frames.clearWidth[n], k, fr)) * damp;
        setFilter(band.filter, FILTER_TYPES.bandpass, Math.max(100, freq), Math.max(100, freq) / width, sampleRate);
        band.gain = at(frames.clearGain[n], k, fr) * (n > 1 ? lift : 1) * (Math.max(100, freq) / ROLL_OFF_FROM) ** SOURCE_ROLL_OFF;
      });
      setNotch(notch, at(frames.nasalZero, k, fr), at(frames.nasalZero, k, fr) / NASAL_BANDWIDTHS.zero / 2, sampleRate);
      setFilter(body, FILTER_TYPES.lowpass, Math.max(80, pitch * 1.3), 0.7, sampleRate);
      filterKind = frames.filterType[fr < 0.5 ? k : k + 1];
      if (filterKind) setFilter(filter, filterKind, at(frames.filterFreq, k, fr), at(frames.filterQ, k, fr), sampleRate);
      filterKind2 = frames.filter2Type[fr < 0.5 ? k : k + 1];
      if (filterKind2) setFilter(filter2, filterKind2, at(frames.filter2Freq, k, fr), at(frames.filter2Q, k, fr), sampleRate);
    }
    const av = at(frames.av, k, fr) * driftLoudness, ah = at(frames.ah, k, fr), af = at(frames.af, k, fr);
    let excitation = 0;
    if (av > 0.0005 || ah > 0.0005) {
      const f0 = at(frames.f0, k, fr) * (1 + at(frames.vibrato, k, fr) * Math.sin(vibratoPhase)) * wobble * driftPitch;
      vibratoPhase += 2 * Math.PI * vibratoRate * T;
      pitch = f0;
      phase += f0 * T;
      const croak = at(frames.croak, k, fr), grain = at(frames.grain, k, fr);
      if (phase >= 1) {
        phase -= 1; wobble = 1 + (jitter + croak * CROAK.jitter + roughness * GROWL.jitter) * (random() * 2 - 1);
        shimmer = croak > 0 ? 1 + croak * CROAK.shimmer * (random() * 2 - 1) : 1;
        isWeakPeriod = !isWeakPeriod;
        if (isWeakPeriod) shimmer *= Math.max(0, 1 - roughness * GROWL.subharmonic);
      }
      tilt += tiltCoefficient * (glottalPulse(phase) - tilt);
      excitation = av * shimmer * tilt * 14 + ah * ASPIRATION_GAIN * (random() * 2 - 1);
      if (grain > 0 && phase < PULSE.open + PULSE.close) excitation += av * grain * GRAIN_NOISE * (random() * 2 - 1);
      if (roughness > 0) {
        if (phase < PULSE.open + PULSE.close) excitation += av * roughness * GROWL.noise * (random() * 2 - 1);
        growlPhase += 2 * Math.PI * GROWL.rate * T;
        excitation *= Math.max(0, 1 - roughness * GROWL.depth * (0.5 + 0.5 * Math.sin(growlPhase)));
      }
    }
    let voice = excitation;
    const nasal = at(frames.nasalMix, k, fr);
    if (nasal > 0.001) { // the nose as a side branch: a notch takes energy out, an extra low resonance puts some in
      voice += nasal * (runFilter(notch, voice) - voice);
      voice += nasal * POLE_SHARE * (runResonator(nasalPole, voice) - voice);
    } else runResonator(nasalPole, voice);
    let shaped = 0;
    for (let n = 0; n < CLEAR_FORMANTS; n++) shaped += runFilter(bank[n].filter, voice) * bank[n].gain;
    shaped = shaped * CLEAR_GAIN + runFilter(body, voice) * bodyGain;
    let bright = 0;
    if (presence > 0 && top.length) { // parallel branch: the rising edge of the source, plus a little noise while the folds are open
      let input = excitation - lastExcitation;
      if (av > 0.0005 && phase < PULSE.open + PULSE.close) input += av * HIGH_NOISE * (random() * 2 - 1);
      for (const band of top) bright += runFilter(band.filter, input) * band.gain;
      bright *= presence * (1 + at(frames.effort, k, fr));
    }
    lastExcitation = excitation;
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
    const mixed = shaped + bright * HIGH_GAIN + noise;
    out[i] = limit > 0 ? limiters.reduce((signal, stage) => runFilter(stage, signal), mixed) : mixed;
  }
  return out;
}

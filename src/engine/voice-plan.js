// Voice plan: turns phones (with their start times) into parameter frames for the synth core.
// Every parameter is a track of keys (time, value) that is read out at the frame times, so sounds glide into each other:
// pitch, formants and voicing run on across phone boundaries instead of restarting with every phone.
import * as D from './voice-data.js';
import { FRAME_SECONDS, FILTER_TYPES, createFrames, createBurst } from './synth-core.js';

export const BREATH_LEVEL = 0.5; // breath noise in voiced sounds: this share of the voice's breath value, scaled by tuning.breath
export const DROP_SHARE = 0.6; // share of a phone's own pitch fall that is kept: the sentence melody carries the rest
export const R_EMPHASIS = { loudness: 0.15, thirdFormant: 0.35 }; // extra loudness and third formant of an r, scaled by tuning.liquid
export const VIBRATO = { depth: 0.011, minDuration: 0.14 }; // slow pitch wave on held vowels
const STOP_CLOSURE = 0.5; // share of a stop that is closure (voice bar or silence) before the burst
const FRICATIVE_VOICE = 0.35; // level of the voice in a voiced fricative (v z zh): a weak buzz under the noise
const FRICATIVE_FIRST_FORMANT = 300; // its first formant stays low like a voice bar; a high one would make the buzz sound like a vowel (a quack)
const NASAL = { level: 0.55, damping: 1.6, vowelLevel: 0.85, vowelDamping: 1.5 }; // a nasal murmur is quieter than a vowel and its resonances are wide (muffled)
const NASAL_BRANCH = { pole: 270, zero: { m: 1000, n: 1500, default: 1800 }, mix: 1, vowelMix: 0.45 }; // nasal side branch: pole Hz, zero Hz by place (lips, tongue tip, others), share of it in a nasal and in a nasal vowel; scaled by tuning.nasal
const NASAL_RELEASE = 0.03; // seconds a vowel after a nasal takes to reach its formants: this glide is what tells m from n (the second formant starts at the place of the nasal)
const TRILL_PERIOD = 0.045; // seconds per tap of a trilled rr
const QUICK_ONSET = 0.01; // seconds a sound after a consonant takes to reach its formants: slow glides would sound like a quack
const FINAL_STOP = { burst: 1.2, puff: 1.5, length: 1.2 }; // a stop before a pause (hap!) is released audibly: stronger burst, bigger puff, longer
// Where the burst of a stop sits (centre Hz, width as Q, how fast it dies away in s, how long the breath lasts in s): lips p b, back of the tongue k g, tongue tip t d.
// Never a narrow high hiss: that sounds like a hi-hat.
const STOP_PLACE = { lips: { freq: 800, q: 0.6, decay: 0.005, breath: 0.025 }, back: { freq: 1900, q: 0.7, decay: 0.006, breath: 0.04 }, tip: { freq: 2800, q: 0.5, decay: 0.004, breath: 0.03 } };
const stopPlace = (symbol) => (['t', 'd'].indexOf(symbol) !== -1 ? STOP_PLACE.tip : ['k', 'g', 'q'].indexOf(symbol) !== -1 ? STOP_PLACE.back : STOP_PLACE.lips);
const VOICE_BAR = 0.18; // voicing level during the closure of b d g
const BURST_LEVEL = 0.16; // level of the burst of p t k; a voiced stop (b d g) opens with this share of it, scaled by tuning.burst
const VOICED_BURST = 0.6;
const ASPIRATION = 3; // breath after the burst of p t k, relative to the voice's intensity (it runs through the formants of the next vowel)
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const finite = (v, f) => (isFinite(v) ? v : f);

/** A parameter over time: keys are added in any order, `fill` reads them out linearly at the frame times. */
function createTrack(before) {
  const keys = [];
  return {
    add(time, value) { keys.push([time, value, keys.length]); },
    fill(array) {
      if (!keys.length) { array.fill(before === undefined ? 0 : before); return; }
      keys.sort((a, b) => a[0] - b[0] || a[2] - b[2]);
      let n = 0;
      for (let j = 0; j < array.length; j++) {
        const t = j * FRAME_SECONDS;
        while (n + 1 < keys.length && keys[n + 1][0] <= t) n++;
        const a = keys[n], b = keys[n + 1];
        if (t <= a[0]) array[j] = n === 0 && before !== undefined ? before : a[1];
        else if (!b) array[j] = a[1];
        else array[j] = a[1] + (b[1] - a[1]) * Math.min(1, (t - a[0]) / Math.max(1e-6, b[0] - a[0]));
      }
    },
  };
}

// Sibilant plateau: lower edge (highpass Hz, Q), upper edge (lowpass Hz, Q), level factor. The edge rises a little with a brighter voice.
const SIBILANT = { s: { low: 3000, lowQ: 0.5, high: 6200, highQ: 0.55, level: 1.6 }, sh: { low: 1500, lowQ: 0.55, high: 4300, highQ: 0.6, level: 1.3 } }; // a spectral centre far above these edges (10 kHz and more) sounds like a hi-hat
const SIBILANT_ATTACK = 0.03, SIBILANT_TAIL = 0.015; // seconds a sibilant takes to swell, and how long it fades on into the next sound
const AFFRICATES = { ts: 'tip', tsh: 'tip', pf: 'lips' }; // a stop's closure and burst come first, then the hiss
const ROUNDED = ['o', 'u', 'ü', 'ö', 'õ']; // vowels with rounded lips: a sibilant next to them sounds lower
const isRounded = (p) => !!p && p.kind === 'vowel' && ROUNDED.indexOf(p.symbol[0]) !== -1;
function sibilant(profile, shape, vs) {
  return { ...profile, type: 'highpass', frequency: shape.low + vs.brightness * 500, q: shape.lowQ, type2: 'lowpass', frequency2: shape.high + vs.brightness * 700, q2: shape.highQ, peakScale: profile.peakScale * shape.level, holdLevel: 0.9, sibilant: true };
}

/** Shape of the noise of a sound (what filter, how loud, how it swells): by kind and symbol. */
export function noiseProfile(p, vs, blend) {
  const sym = p.symbol, br = vs.breath;
  const mk = (type, frequency, q, peak, blendPeak, breath, a, h, t, dur) => ({ type, frequency, q, durationScale: dur || 1, peakScale: blend ? blendPeak : peak, breathWeight: breath, attackRatio: a, holdRatio: h, tailRatio: t });
  if (p.kind === 'aspirate' || sym === 'h') return mk('lowpass', 420 + p.brightness * 420 + vs.brightness * 120, 0.22, 0.34, 0.18, 0.42, 0.24, 0.62, 0.9);
  if (['kh', 'gh', 'ch'].indexOf(sym) !== -1) return mk('bandpass', 520 + p.brightness * 820 + vs.brightness * 160, 0.48, 0.62, 0.2, 0.56, 0.2, 0.68, 0.92);
  // Sibilants are a broad plateau, not a band: a steep highpass at the lower edge and a lowpass far above. A narrow band sounds like a hi-hat.
  if (['s', 'z', 'ts', 'ks'].indexOf(sym) !== -1) return sibilant(mk('highpass', 0, 0, 0.76, 0.32, 0.5, 0.18, 0.72, 0.94), SIBILANT.s, vs);
  if (['sh', 'tsh'].indexOf(sym) !== -1) return sibilant(mk('highpass', 0, 0, 0.72, 0.3, 0.56, 0.2, 0.74, 0.95), SIBILANT.sh, vs);
  if (['f', 'v', 'pf', 'th'].indexOf(sym) !== -1 || p.kind === 'fricative-soft') return mk('bandpass', 720 + p.brightness * 980 + vs.brightness * 180, 0.44, 0.52, 0.24, 0.46, 0.22, 0.68, 0.92);
  return mk('bandpass', 900 + p.brightness * 1400 + vs.brightness * 280 + br * 120, 0.5, 0.58, 0.26, 0.46, 0.2, 0.7, 0.92);
}

const isContinuant = (p) => !!p && p.voiced && p.kind !== 'stop' && p.kind !== 'pause';

/**
 * Plans the frames of one utterance.
 * phones, starts (seconds, one per phone), melody ([from, to] pitch factors per phone), vs (the voice: pitch, breath, brightness, intensity, formantScale),
 * tuning (the live knobs), seconds (length to plan). Returns frames for the synth core.
 */
export function planFrames({ phones, starts, melody, vs, tuning, seconds }) {
  const frames = createFrames(Math.ceil(seconds / FRAME_SECONDS) + 2);
  const track = { f0: createTrack(), f1: createTrack(), f2: createTrack(), f3: createTrack(), gain3: createTrack(1), damping: createTrack(1), nasalMix: createTrack(0), nasalZero: createTrack(), nasalPole: createTrack(), av: createTrack(0), ah: createTrack(0), af: createTrack(0), vibrato: createTrack(0), filterFreq: createTrack(), filterQ: createTrack(), filter2Freq: createTrack(), filter2Q: createTrack() };
  const formant = (raw, brightness) => clamp(raw * vs.formantScale * (0.9 + vs.brightness * 0.24 + brightness * 0.08), 120, 4200);

  /** Noise of a phone from t0 for `dur` seconds through its frication filter. */
  function addNoise(p, t0, dur, blend, noise, color = [1, 1], quickAttack = false) {
    const prof = noiseProfile(p, vs, blend), d = Math.max(p.kind === 'stop' ? 0.016 : 0.026, finite(dur, 0.08) * prof.durationScale); // not shorter than a few frames, or the frames would miss it
    const hiss = prof.sibilant ? tuning.hiss : 1, edge = prof.sibilant ? 0.8 + 0.2 * tuning.hiss : 1; // the hiss knob: how loud and how bright sibilants are
    const peak = clamp(prof.peakScale * (noise + vs.breath * prof.breathWeight), 0.0001, 0.8) * 0.9 * (0.5 + 0.5 * hiss);
    const attack = quickAttack ? FRAME_SECONDS : prof.sibilant ? Math.min(SIBILANT_ATTACK, d * 0.3) : Math.max(FRAME_SECONDS, Math.min(0.018, d * prof.attackRatio));
    const fade = prof.sibilant ? SIBILANT_TAIL : 0;
    track.af.add(t0, 0); track.af.add(t0 + attack, peak);
    track.af.add(Math.max(t0 + attack + FRAME_SECONDS, t0 + d * prof.holdRatio), peak * (prof.holdLevel || 0.46)); track.af.add(t0 + d + fade, 0);
    track.filterFreq.add(t0, clamp(prof.frequency * edge * color[0], 160, 14000)); track.filterFreq.add(t0 + d, clamp(prof.frequency * edge * color[1], 160, 14000));
    track.filterQ.add(t0, prof.q); track.filterQ.add(t0 + d, prof.q);
    if (prof.type2) {
      track.filter2Freq.add(t0, clamp(prof.frequency2 * edge * color[0], 160, 16000)); track.filter2Freq.add(t0 + d, clamp(prof.frequency2 * edge * color[1], 160, 16000));
      track.filter2Q.add(t0, prof.q2); track.filter2Q.add(t0 + d, prof.q2);
    }
    const first = Math.max(0, Math.ceil(t0 / FRAME_SECONDS)), last = Math.min(frames.count - 1, Math.floor((t0 + d) / FRAME_SECONDS));
    for (let j = first; j <= last; j++) { frames.filterType[j] = FILTER_TYPES[prof.type]; frames.filter2Type[j] = prof.type2 ? FILTER_TYPES[prof.type2] : 0; }
  }

  phones.forEach((p, i) => {
    if (p.kind === 'pause') return;
    const prev = phones[i - 1], next = phones[i + 1];
    const s = starts[i], d = finite(p.duration, 0.08), end = next ? Math.max(s + 0.012, Math.min(starts[i + 1], s + d)) : s + d, span = end - s;
    const color = [isRounded(prev) ? 0.85 : 1, isRounded(next) ? 0.8 : 1]; // a sibilant glides lower into and out of a rounded vowel
    const rhotic = p.symbol === 'r' || p.symbol === 'rr' ? tuning.liquid : 0;
    const level = clamp(vs.intensity * p.intensity * (1 + R_EMPHASIS.loudness * rhotic), 0.03, 1.35);

    // formants: glide from the previous sound to this one's start value, then across the sound to its end value
    const aspirated = p.kind === 'stop' && !p.voiced && isContinuant(next); // p t k: the mouth is already shaped for the next vowel while closed, the breath after the burst runs through it
    const from = aspirated ? next.formants : p.formants, fromBrightness = aspirated ? next.brightness : p.brightness;
    const to = aspirated ? next.formants : (p.targetFormants || p.formants), tb = aspirated ? next.brightness : (p.targetBrightness !== null ? p.targetBrightness : p.brightness);
    const quick = (prev && prev.kind !== 'vowel' && prev.kind !== 'pause') || ['nasal', 'stop', 'fricative', 'fricative-soft', 'aspirate'].indexOf(p.kind) !== -1, a = s + Math.min(quick ? (prev && prev.kind === 'nasal' && p.kind === 'vowel' ? NASAL_RELEASE : QUICK_ONSET) : 0.03, span * 0.3), b = Math.max(a + 0.002, end - Math.min(0.012, span * 0.2));
    const voicedFricative = p.voiced && (p.kind === 'fricative' || p.kind === 'fricative-soft');
    ['f1', 'f2', 'f3'].forEach((name, n) => {
      const low = voicedFricative && n === 0;
      track[name].add(a, low ? formant(FRICATIVE_FIRST_FORMANT, 0.3) : formant(from[n] || 600, fromBrightness));
      track[name].add(b, low ? formant(FRICATIVE_FIRST_FORMANT, 0.3) : formant(to[n] || from[n] || 600, tb));
    });
    const damping = p.kind === 'nasal' ? NASAL.damping : p.nasalized ? NASAL.vowelDamping : 1;
    track.damping.add(a, damping); track.damping.add(b, damping);
    const branch = p.kind === 'nasal' ? NASAL_BRANCH.mix : p.nasalized ? NASAL_BRANCH.vowelMix : 0;
    track.nasalMix.add(a, branch * tuning.nasal); track.nasalMix.add(b, branch * tuning.nasal);
    if (branch) {
      const zero = NASAL_BRANCH.zero[p.symbol] || NASAL_BRANCH.zero.default;
      track.nasalZero.add(a, zero * vs.formantScale); track.nasalZero.add(b, zero * vs.formantScale);
      track.nasalPole.add(a, NASAL_BRANCH.pole * vs.formantScale); track.nasalPole.add(b, NASAL_BRANCH.pole * vs.formantScale);
    }
    track.gain3.add(a, 1 + R_EMPHASIS.thirdFormant * rhotic); track.gain3.add(b, 1 + R_EMPHASIS.thirdFormant * rhotic);

    if (p.voiced) { // pitch runs on through the voiced sounds
      const own = vs.pitch * (1 + p.pitchOffset), drop = finite(p.pitchDrop, 0.08), m = melody[i] || [1, 1];
      track.f0.add(s, clamp(finite(own * m[0], vs.pitch), 60, 520));
      track.f0.add(end, clamp(finite(own * m[1] * (1 - (drop > 0 ? drop * DROP_SHARE : drop)), vs.pitch), 50, 500));
    }

    if (isContinuant(p)) { // voice with an attack and a settling tail; it runs on into a voiced neighbour
      const peak = s + Math.min(0.04, span * 0.28), tail = end - Math.min(0.025, span * 0.22), lv = voicedFricative ? level * FRICATIVE_VOICE : p.kind === 'nasal' ? level * NASAL.level : p.nasalized ? level * NASAL.vowelLevel : level;
      if (!isContinuant(prev)) track.av.add(s, 0);
      track.av.add(peak, lv); track.av.add(Math.max(peak, tail), lv * 0.78);
      if (p.symbol === 'rr') for (let t = s + 0.03; t < end - 0.025; t += TRILL_PERIOD) { track.av.add(t, lv * 0.25); track.av.add(t + TRILL_PERIOD / 2, lv); } // trill: the tongue tip taps, the voice dips
      if (!isContinuant(next)) track.av.add(end, 0);
      const breath = vs.breath * BREATH_LEVEL * tuning.breath * lv;
      if (!isContinuant(prev)) track.ah.add(s, 0);
      track.ah.add(peak, breath); track.ah.add(Math.max(peak, tail), breath);
      if (!isContinuant(next)) track.ah.add(end, 0);
      if (p.kind === 'vowel' && d >= VIBRATO.minDuration && tuning.vibrato > 0) {
        track.vibrato.add(s, 0); track.vibrato.add(s + d * 0.6, VIBRATO.depth * tuning.vibrato); track.vibrato.add(end + 0.03, 0);
      }
      if (p.noise > 0.004) addNoise(p, s, d, true, p.noise, color);
    } else if (p.kind === 'stop') {
      const burstAt = s + d * STOP_CLOSURE, place = stopPlace(p.symbol), final = !next || next.kind === 'pause';
      const addBurst = (level) => frames.events.push(createBurst(burstAt, place.decay, level, 'bandpass', place.freq + vs.brightness * 150, place.q));
      if (p.voiced) { // b d g: a quiet voice bar through the closure, then a weaker burst
        if (!isContinuant(prev)) track.av.add(s, 0);
        track.av.add(s + 0.008, level * VOICE_BAR); track.av.add(burstAt, level * VOICE_BAR);
        track.av.add(end, isContinuant(next) ? level * 0.5 : 0);
        if (tuning.burst > 0) addBurst(vs.intensity * BURST_LEVEL * VOICED_BURST * tuning.burst);
      } else { // p t k: silence, a click, then the breath (aspiration) through the next vowel's formants
        addBurst(vs.intensity * BURST_LEVEL * (final ? FINAL_STOP.burst : 1));
        const room = final ? Infinity : Math.max(0.012, end - burstAt), length = Math.min(place.breath * (final ? FINAL_STOP.length : 1), room);
        track.ah.add(burstAt, 0); track.ah.add(burstAt + 0.004, vs.intensity * ASPIRATION * (final ? FINAL_STOP.puff : 1)); track.ah.add(burstAt + length, 0);
        track.av.add(s, 0); track.av.add(end, 0);
      }
    } else { // unvoiced fricatives and h: noise only (h also breathes through the vowel's formants)
      if (AFFRICATES[p.symbol]) { // ts tz tsch pf: closure, click, then the hiss with an abrupt start
        const closure = Math.min(0.02, d * 0.25), place = STOP_PLACE[AFFRICATES[p.symbol]];
        frames.events.push(createBurst(s + closure, place.decay, vs.intensity * BURST_LEVEL * VOICED_BURST, 'bandpass', place.freq + vs.brightness * 150, place.q));
        addNoise(p, s + closure, d - closure, false, p.noise, color, true);
      } else addNoise(p, s, d, false, p.noise, color);
      if (p.kind === 'aspirate') { track.ah.add(s, 0); track.ah.add(s + d * 0.4, vs.intensity * 0.12); track.ah.add(end, 0); }
    }
  });

  for (const name of Object.keys(track)) track[name].fill(frames[name]);
  return frames;
}

// Turns phones (with their start times) into parameter frames for the synth core.
// Every parameter is a track of keys (time, value) that is read out at the frame times, so sounds glide into each other:
// pitch, formants and voicing run on across phone boundaries instead of restarting with every phone.
import * as D from '../data/index.js';
import { FRAME_SECONDS, FILTER_TYPES, createFrames, createBurst, CLEAR_FORMANTS } from '../synth/frames.js';
import { createTrack } from './track.js';
import { throatRow } from './throat.js';
import { noiseProfile, isRounded, AFFRICATES, AFFRICATE, SIBILANT_ATTACK, SIBILANT_TAIL } from './noise-profile.js';
import { applyEffort, shapeEdges } from './shape-voice.js';
import { planNoise } from './plan-noises.js';
import { BREATH_LEVEL, DROP_SHARE, R_EMPHASIS, VIBRATO, STOP_CLOSURE, FRICATIVE_VOICE, FRICATIVE_FIRST_FORMANT, NASAL, NASAL_BRANCH, CLEAR_CONSONANT, EFFORT, SHOUT, NASAL_RELEASE, R_OPENING, TRILL_PERIOD, QUICK_ONSET, FINAL_STOP, STOP_PLACE, stopPlace, VOICE_BAR, BURST_LEVEL, VOICED_BURST, ASPIRATION } from './constants.js';

const WOBBLE_DEPTH = 0.07; // pitch wave of the "$" mark, per mark
const WHISPER_BREATH = 1.6; // breath that replaces the voice in a whisper
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const finite = (v, f) => (isFinite(v) ? v : f);

const isContinuant = (p) => !!p && p.voiced && p.kind !== 'stop' && p.kind !== 'pause';

/** [from, to] seconds of every phrase: the sounds between two pauses. */
function phraseSpans(phones, starts) {
  const spans = [];
  let open = null;
  phones.forEach((p, i) => {
    if (p.kind === 'pause') { open = null; return; }
    if (!open) spans.push((open = [starts[i], starts[i]]));
    open[1] = starts[i] + p.duration;
  });
  return spans;
}

/**
 * Plans the frames of one utterance.
 * phones, starts (seconds, one per phone), melody ([from, to] pitch factors per phone), vs (the voice: pitch, breath, brightness, intensity, formantScale),
 * tuning (the live knobs), seconds (length to plan). Returns frames for the synth core.
 */
export function planFrames({ phones, starts, melody, vs, tuning, seconds, intensity = 1 }) {
  const frames = createFrames(Math.ceil(seconds / FRAME_SECONDS) + 2);
  const track = { f0: createTrack(), f1: createTrack(), f2: createTrack(), f3: createTrack(), gain3: createTrack(1), damping: createTrack(1), nasalMix: createTrack(0), nasalZero: createTrack(), nasalPole: createTrack(), av: createTrack(0), ah: createTrack(0), af: createTrack(0), vibrato: createTrack(0), effort: createTrack(0), rough: createTrack(0), croak: createTrack(0), grain: createTrack(0), filterFreq: createTrack(), filterQ: createTrack(), filter2Freq: createTrack(), filter2Q: createTrack() };
  const clearTracks = Array.from({ length: CLEAR_FORMANTS }, () => ({ freq: createTrack(), gain: createTrack(), width: createTrack() }));
  /** Keys of the clear voice for one sound: a vowel from the singing table, anything else from its own formants. */
  function addClear(time, p, formants, brightness, isEnd, open, rhotic, vowel) {
    const isVowel = p.kind === 'vowel', isBuzz = p.voiced && (p.kind === 'fricative' || p.kind === 'fricative-soft');
    const levels = isBuzz ? CLEAR_CONSONANT.fricative : CLEAR_CONSONANT[p.kind] || CLEAR_CONSONANT.other;
    const row = throatRow(vs.throat, isVowel ? p.symbol[isEnd ? p.symbol.length - 1 : 0] : 'a', vs.spread);
    const isR = p.symbol === 'r' || p.symbol === 'rr', beside = isR && vowel ? throatRow(vs.throat, vowel, vs.spread) : null; // the vowel next to an r
    const isStillVowel = isR && !isEnd && !!p.fromVowel; // an r after a vowel starts as that vowel
    clearTracks.forEach((t, n) => {
      const own = !isVowel && n < 3;
      let freq = own ? formant(isBuzz && n === 0 ? FRICATIVE_FIRST_FORMANT : formants[n] || 600, brightness) : row[n][0] * vs.throatScale * (n === 0 ? open : 1);
      if (beside && isStillVowel) freq = beside[n][0] * vs.throatScale;
      else if (beside && n === 0) freq += (beside[0][0] * vs.throatScale - freq) * R_OPENING;
      t.freq.add(time, freq);
      t.gain.add(time, (isVowel ? row[n][1] : levels[n]) * (n === 2 ? 1 + R_EMPHASIS.thirdFormant * rhotic : 1));
      t.width.add(time, isVowel ? row[n][2] : CLEAR_CONSONANT.widths[n]);
    });
  }
  const formant = (raw, brightness) => clamp(raw * vs.formantScale * (0.9 + vs.brightness * 0.24 + brightness * 0.08), 120, 4200);

  /** Noise of a phone from t0 for `dur` seconds through its frication filter. */
  function addNoise(p, t0, dur, blend, noise, color = [1, 1], swell = 0) {
    const prof = noiseProfile(p, vs, blend), d = Math.max(p.kind === 'stop' ? 0.016 : 0.026, finite(dur, 0.08) * prof.durationScale); // not shorter than a few frames, or the frames would miss it
    const hiss = prof.sibilant ? tuning.hiss : 1, edge = prof.sibilant ? 0.8 + 0.2 * tuning.hiss : 1; // the hiss knob: how loud and how bright sibilants are
    const peak = clamp(prof.peakScale * (noise + vs.breath * prof.breathWeight), 0.0001, 0.8) * 0.9 * (0.5 + 0.5 * hiss);
    const attack = swell ? Math.min(swell, d * 0.3) : prof.sibilant ? Math.min(SIBILANT_ATTACK, d * 0.3) : Math.max(FRAME_SECONDS, Math.min(0.018, d * prof.attackRatio));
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

  const whispers = [];
  phones.forEach((p, i) => {
    if (p.kind === 'pause') return;
    const prev = phones[i - 1], next = phones[i + 1];
    const s = starts[i], d = finite(p.duration, 0.08), end = next ? Math.max(s + 0.012, Math.min(starts[i + 1], s + d)) : s + d, span = end - s;
    const color = [isRounded(prev) ? 0.85 : 1, isRounded(next) ? 0.8 : 1]; // a sibilant glides lower into and out of a rounded vowel
    const rhotic = p.symbol === 'r' || p.symbol === 'rr' ? tuning.liquid : 0;
    const shout = (p.shout || 0) * tuning.shout;
    const level = clamp(vs.intensity * p.intensity * (1 + R_EMPHASIS.loudness * rhotic) * (1 + SHOUT.loudness * shout), 0.03, 1.35);

    if (p.whisper) whispers.push([s, end]);
    if (p.croak) { track.croak.add(s - FRAME_SECONDS, 0); track.croak.add(s, p.croak); track.croak.add(end, p.croak); track.croak.add(end + FRAME_SECONDS, 0); }

    // formants: glide from the previous sound to this one's start value, then across the sound to its end value
    const aspirated = p.kind === 'stop' && !p.voiced && isContinuant(next); // p t k: the mouth is already shaped for the next vowel while closed, the breath after the burst runs through it
    const from = aspirated ? next.formants : p.formants, fromBrightness = aspirated ? next.brightness : p.brightness;
    const to = aspirated ? next.formants : (p.targetFormants || p.formants), tb = aspirated ? next.brightness : (p.targetBrightness !== null ? p.targetBrightness : p.brightness);
    const quick = (prev && prev.kind !== 'vowel' && prev.kind !== 'pause') || ['nasal', 'stop', 'fricative', 'fricative-soft', 'aspirate'].indexOf(p.kind) !== -1, a = s + Math.min(quick ? (prev && prev.kind === 'nasal' && p.kind === 'vowel' ? NASAL_RELEASE : QUICK_ONSET) : 0.03, span * 0.3), b = Math.max(a + 0.002, end - Math.min(0.012, span * 0.2));
    const voicedFricative = p.voiced && (p.kind === 'fricative' || p.kind === 'fricative-soft');
    ['f1', 'f2', 'f3'].forEach((name, n) => {
      const low = voicedFricative && n === 0, open = n === 0 ? 1 + SHOUT.firstFormant * shout : 1;
      track[name].add(a, low ? formant(FRICATIVE_FIRST_FORMANT, 0.3) : formant(from[n] || 600, fromBrightness) * open);
      track[name].add(b, low ? formant(FRICATIVE_FIRST_FORMANT, 0.3) : formant(to[n] || from[n] || 600, tb) * open);
    });
    const openness = 1 + SHOUT.firstFormant * shout, shape = aspirated ? next : p;
    const vowel = p.fromVowel || (next && next.kind === 'vowel' ? next.symbol[0] : null);
    addClear(a, shape, from, fromBrightness, false, openness, rhotic, vowel);
    addClear(b, shape, to, tb, true, openness, rhotic, vowel);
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

    const grain = p.kind === 'vowel' && !p.nasalized ? tuning.grain : 0; // vowels only: consonants and nasals stay clean
    track.grain.add(a, grain); track.grain.add(b, grain);

    if (p.voiced) { // pitch runs on through the voiced sounds
      const own = vs.pitch * (1 + p.pitchOffset), drop = finite(p.pitchDrop, 0.08), m = melody[i] || [1, 1];
      const lift = 1 + SHOUT.pitch * shout, arch = (share) => 1 + (share - 1) * Math.min(1, shout);
      track.f0.add(s, clamp(finite(own * m[0] * lift * arch(SHOUT.onset), vs.pitch), 60, 700));
      if (shout > 0) track.f0.add(s + d * SHOUT.crestAt, clamp(own * m[0] * lift * arch(SHOUT.crest), 60, 700));
      track.f0.add(end, clamp(finite(own * m[1] * lift * arch(SHOUT.fall) * (1 - (drop > 0 ? drop * DROP_SHARE : drop)), vs.pitch), 50, 700));
      track.effort.add(s, Math.min(1, shout)); track.effort.add(end, Math.min(1, shout));
      track.rough.add(s, SHOUT.rough * shout); track.rough.add(end, SHOUT.rough * shout);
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
      const wobble = (p.wobble || 0) + tuning.wobble; // the "$" mark and the knob add up
      if (wobble > 0) { track.vibrato.add(s, 0); track.vibrato.add(s + d * 0.15, WOBBLE_DEPTH * wobble); track.vibrato.add(end, WOBBLE_DEPTH * wobble); track.vibrato.add(end + 0.03, 0); }
      else if (p.kind === 'vowel' && d >= VIBRATO.minDuration && tuning.vibrato > 0) {
        track.vibrato.add(s, 0); track.vibrato.add(s + d * 0.6, VIBRATO.depth * tuning.vibrato); track.vibrato.add(end + 0.03, 0);
      }
      if (p.noise > 0.004) addNoise(p, s, d, true, p.noise, color);
    } else if (p.kind === 'noise') {
      planNoise(p, s, d, { frames, track, vs });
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
        const closure = Math.min(AFFRICATE.closure, d * AFFRICATE.closureShare), place = STOP_PLACE[AFFRICATES[p.symbol]];
        frames.events.push(createBurst(s + closure, place.decay, vs.intensity * BURST_LEVEL * AFFRICATE.burst, 'bandpass', place.freq + vs.brightness * 150, place.q));
        addNoise(p, s + closure, d - closure, false, p.noise, color, AFFRICATE.attack);
      } else addNoise(p, s, d, false, p.noise, color);
      if (p.kind === 'aspirate') { track.ah.add(s, 0); track.ah.add(s + d * 0.4, vs.intensity * 0.12); track.ah.add(end, 0); }
    }
  });

  for (const name of Object.keys(track)) track[name].fill(frames[name]);
  for (const [from, to] of whispers) { // whisper: the folds stay open, breath takes the place of the voice
    for (let j = Math.max(0, Math.floor(from / FRAME_SECONDS)); j < Math.min(frames.count, Math.ceil(to / FRAME_SECONDS)); j++) { frames.ah[j] = Math.max(frames.ah[j], frames.av[j] * WHISPER_BREATH); frames.av[j] = 0; }
  }
  clearTracks.forEach((t, n) => { t.freq.fill(frames.clearFreq[n]); t.gain.fill(frames.clearGain[n]); t.width.fill(frames.clearWidth[n]); });
  applyEffort(frames, tuning.effort + (intensity - 1) * EFFORT.perIntensity);
  shapeEdges(frames, phraseSpans(phones, starts), tuning);
  const hushed = clamp(tuning.whisper, 0, 1); // the whisper knob acts on the whole utterance
  if (hushed > 0) for (let j = 0; j < frames.count; j++) { frames.ah[j] = Math.max(frames.ah[j], frames.av[j] * WHISPER_BREATH * hushed); frames.av[j] *= 1 - hushed; }
  return frames;
}

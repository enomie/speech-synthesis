// Grunt voice: text -> phones -> parameter frames (voice-plan.js) -> samples (synth-core.js) -> played through Web Audio.
// Ported from the Apokalypto phonetic grunt synth. No sample files.
// Usage: const voice = createVoice(host); voice.say('autsh!', 'female', 1, 1);
// `host` is the audio environment (see audio-host.js): { ctx, bus, vrev, muted, voiceReverb(pitch) }.
// Text -> phonemes (voice.phones) is pure and needs no audio context.
import * as D from './voice-data.js';
import { renderFrames } from './synth-core.js';
import { planFrames } from './voice-plan.js';

const VOICE_BUS_GAIN = 0.8; // voice level into the master chain; the renders are quiet, so this brings speech to a normal listening level

/** Gains of the three voice reverb tails (short, mid, long) for a voice of `pitch` Hz: high voice ~dry, deep voice a longer tail. */
export function reverbMix(pitch) {
  const t = Math.max(0, Math.min(1, (220 - pitch) / 120)), wet = 0.06 + 0.08 * t;
  const s = Math.max(0, 1 - 2 * t), l = Math.max(0, 2 * t - 1);
  return [wet * s, wet * (1 - s - l), wet * l];
}

/** Pitch factor of the sentence melody at progress `u` (0..1) of a clause that lasts `seconds`: a slow fall (declination), shallower in short clauses; a question keeps its pitch. */
export function declination(u, mark, seconds, scale = 1) {
  const depth = (mark === '?' ? 0.03 : 0.1) * scale * Math.max(0, Math.min(1, seconds / 1.5));
  return 1 - depth * Math.max(0, Math.min(1, u));
}

/** Factor on all formants for a voice: a gender's vocal tract length, and with `size` (0..1) a deeper voice also has a longer tract (pitchScale < 1 lowers the formants). */
export function formantScale(tract, pitchScale, size) {
  const own = 1 + (tract - 1) * size, link = Math.pow(pitchScale > 0 ? pitchScale : 1, 0.5 * size);
  return Math.max(0.7, Math.min(1.4, own * link));
}

export function createVoice(A) {
  const V = { bus: null, cur: null, busyUntil: 0, lastPhrase: '' };
  /** Live knobs of the playground: 1 = default, 0 = off. */
  V.tuning = { melody: 1, vibrato: 1, jitter: 1, burst: 1, liquid: 1, nasal: 1, band: 1, glottal: 1, breath: 1, size: 1, hiss: 1, presence: 1, shout: 1, clear: 1, saw: 0, grain: 1, lean: 1 };
  const BAND_LIMIT = 7000; // Hz: speech carries nothing above this (16 kHz telephone-wideband speech is enough); tuning.band = 0 switches the lowpass off
  const HIGH_BANDS = [[2800, 4, 1.35], [3600, 4, 1.35], [4800, 3, 1.1], [6200, 3, 0.7]]; // [Hz, Q, gain] parallel bands for the highs, scaled with the vocal tract; tuning.presence sets their level
  const SHOUT_FROM = 0.27, SHOUT_FULL = 0.6; // seconds: a vowel before '!' is shouted the more, the longer it is held
  const JITTER = 0.004; // random pitch wobble of a living voice (relative)
  const MAX_PEAK = 0.95; // highest sample value of a rendered utterance
  const MIN_SPACING = 0.4; // seconds between the starts of two grunts: faster hits are ignored (the splat always speaks)
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const finite = (v, f) => (isFinite(v) ? v : f);
  const has = (o, k) => Object.prototype.hasOwnProperty.call(o, k);

  // ----------------------------------------------------------------- voices + phrases
  const VOICES = {
    male: { pitch: 118, breath: 0.14, brightness: 0.34, intensity: 0.82, tract: 1, throat: 'tenor', spread: 1, lean: 1 },
    female: { pitch: 208, breath: 0.12, brightness: 0.56, intensity: 0.72, tract: 1.12, throat: 'alto', spread: 0.55, lean: 0 }, // spread: how far apart the table levels stay (< 1: more highs, the alto table is a soft sung voice) // tract: relative vocal tract length (shorter = higher formants)
  };
  /** Pitch (Hz) and the three formants (Hz) a voice has on a vowel: the profile a host or a scream layer can tune to. */
  V.profile = function (gender, vowel) {
    const b = VOICES[gender === 'female' ? 'female' : 'male'], v = D.VOWEL_LIBRARY[vowel || 'a'];
    const k = 0.9 + b.brightness * 0.24 + v.brightness * 0.08;
    return { pitch: b.pitch, formants: v.formants.map((f) => f * k * b.tract) };
  };
  V.reverbMix = reverbMix;
  /** 20 things a jumper says (all written phonetically, see vocabulary) when something hits: text, and the impact strength (0..1) it fits. */
  V.PHRASES = [
    ['oo', 0, 0.3], ['hei!', 0, 0.35], ['umpf', 0, 0.5], ['uuf', 0, 0.5], ['woo!', 0, 0.5],
    ['au!', 0.1, 0.6], ['autsh!', 0.1, 0.6], ['mmf', 0.15, 0.6], ['ukh', 0.2, 0.7], ['iik!', 0.2, 0.6],
    ['hnng', 0.25, 0.75], ['ag!', 0.3, 0.8], ['oo noo!', 0.3, 0.8], ['noo noo!', 0.3, 0.8], ['aarg!', 0.4, 0.9],
    ['ak', 0.4, 0.9], ['help!', 0.5, 1], ['mama!', 0.5, 1], ['nooo!', 0.6, 1], ['aaarg!', 0.7, 1],
  ];

  /** Take-off and splat grunts: one is picked at random, never the same twice in a row. */
  V.JUMP_GRUNTS = ['ha', 'hap!', 'haa!', 'huu!', 'jaa!', 'wii!', 'wuu!', 'hei hoo!'];
  V.SPLAT_GRUNTS = ['ak', 'ukh!', 'erk', 'uuf!', 'gaa!', 'bleg', 'umpf!', 'ag!'];
  const lastPick = {};
  function pickFrom(list, key) {
    const pool = list.filter((t) => t !== lastPick[key]), t = pool[Math.floor(Math.random() * pool.length)];
    lastPick[key] = t; return t;
  }
  V.jump = function (gender, pitchScale) { return V.say(pickFrom(V.JUMP_GRUNTS, 'jump'), gender, 0.8, pitchScale); };
  V.splat = function (gender, pitchScale) { return V.say(pickFrom(V.SPLAT_GRUNTS, 'splat'), gender, 1.25, pitchScale, true); };

  // ----------------------------------------------------------------- text -> phonemes
  const isVowel = (l) => has(D.VOWEL_LIBRARY, l);
  const hasVowel = (t) => D.VOWEL_PATTERN.test(t);
  const isConsonant = (l) => D.LETTER_PATTERN.test(l) && !isVowel(l);
  const cluster = (k) => (has(D.CLUSTER_LIBRARY, k) ? D.CLUSTER_LIBRARY[k] : undefined);
  const consonant = (k) => (has(D.CONSONANT_LIBRARY, k) ? D.CONSONANT_LIBRARY[k] : undefined);
  const CLUSTER_KEYS = Object.keys(D.CLUSTER_LIBRARY);
  const LOOSEN = ['bl', 'br', 'dr', 'fl', 'fr', 'gl', 'gr', 'kl', 'kr', 'pl', 'pr', 'sk', 'sl', 'sm', 'sn', 'sp', 'st', 'sw', 'tr']; // pairs that need no vowel between them

  function clusterCoversBoundary(word, index) {
    return CLUSTER_KEYS.some((c) => { const s = word.lastIndexOf(c, index); return s !== -1 && s <= index && s + c.length > index + 1; });
  }
  function shouldLoosen(word, i) {
    const prev = word[i - 1] || '', cur = word[i] || '', next = word[i + 1] || '', after = word[i + 2] || '';
    if (!isConsonant(cur) || !isConsonant(next)) return false;
    if (clusterCoversBoundary(word, i)) return false;
    const pair = cur + next;
    if (cluster(pair) || LOOSEN.indexOf(pair) !== -1) return false;
    if (prev && isConsonant(prev) && after && isConsonant(after)) return true;
    return !!(prev && isConsonant(prev) && !cluster(prev + cur));
  }
  function speakable(word) {
    if (!word || word.length < 2) return word;
    if (!hasVowel(word)) {
      if (/^([bcdfgjklmnpqrstvwxyz])\1+$/.test(word) || /^(sh|tsh|zh|ff|ss|th|ch)[bcdfgjklmnpqrstvwxyz]*$/.test(word)) return word;
      return word.replace(/([bcdfgjklmnpqrstvwxyz])/g, '$1e').replace(/e$/, '');
    }
    let out = '';
    for (let i = 0; i < word.length; i++) { out += word[i]; if (shouldLoosen(word, i)) out += 'e'; }
    return out;
  }
  function transliterate(text) {
    let out = '';
    for (const c of text.normalize('NFC').toLowerCase()) {
      if (has(D.LETTER_REPLACEMENTS, c)) out += D.LETTER_REPLACEMENTS[c];
      else out += D.KEEP_PATTERN.test(c) ? c : c.normalize('NFD').replace(/[\u0300-\u036f]/g, ''); // accents go, sounds of their own stay
    }
    for (const [pattern, replacement] of D.TYPEABLE_SOUNDS) out = out.replace(pattern, replacement);
    return out;
  }
  function rewriteWord(word) {
    if (has(D.WORD_OVERRIDES, word) && D.WORD_OVERRIDES[word] !== '') return D.WORD_OVERRIDES[word];
    let out = word;
    for (let i = 0; i < D.WORD_REWRITES.length; i++) out = out.replace(D.WORD_REWRITES[i][0], D.WORD_REWRITES[i][1]);
    return speakable(out);
  }
  function normalizePhonetic(text) {
    return transliterate(text).replace(new RegExp("[^" + D.LETTER_CLASS + "!?.,'\\s-]", 'g'), ' ').replace(/\s+/g, ' ').trim().replace(new RegExp('[' + D.LETTER_CLASS + ']+', 'g'), rewriteWord);
  }

  function mkPhone(symbol, c) {
    return {
      symbol, kind: c.kind || 'pause', duration: c.duration !== undefined ? c.duration : 0.08, intensity: c.intensity !== undefined ? c.intensity : 1,
      pitchOffset: c.pitchOffset || 0, pitchDrop: c.pitchDrop !== undefined ? c.pitchDrop : 0.08, formants: c.formants || [600, 1200, 2400],
      targetFormants: c.targetFormants || null, nasalized: !!c.nasalized, noise: c.noise !== undefined ? c.noise : 0.04, voiced: !!c.voiced,
      brightness: c.brightness !== undefined ? c.brightness : 0.5, targetBrightness: c.targetBrightness !== undefined ? c.targetBrightness : null,
    };
  }
  const mkPause = (d) => mkPhone('pause', { duration: d, kind: 'pause', noise: 0, voiced: false, intensity: 0 });
  const vowelPhone = (l) => mkPhone(l, Object.assign({}, D.VOWEL_LIBRARY[l], { kind: 'vowel', voiced: true, noise: 0.002 }));
  function glidePhone(sym, from, to, duration, intensity) {
    const a = D.VOWEL_LIBRARY[from], b = D.VOWEL_LIBRARY[to];
    return mkPhone(sym, {
      kind: 'vowel', voiced: true, duration, intensity: intensity === undefined ? 1 : intensity, noise: 0.003, brightness: (a.brightness + b.brightness) * 0.5,
      formants: a.formants, targetFormants: b.formants, targetBrightness: b.brightness, pitchDrop: Math.max(a.pitchDrop, b.pitchDrop) + 0.02,
    });
  }
  function vowelRun(l, n) {
    const p = vowelPhone(l);
    p.duration *= 1 + (n - 1) * 0.8; p.intensity *= 1 + (n - 1) * 0.04; p.pitchDrop += (n - 1) * 0.012;
    return p;
  }
  function wordPause(s) { const q = mkPause(s === '!' ? 0.14 : s === '?' ? 0.16 : s === '.' ? 0.18 : s === ',' || s === '-' ? 0.09 : s === "'" ? 0.025 : 0.07); if (s === '!' || s === '?' || s === '.') q.mark = s; return q; }
  const cons = (sym, c, over) => mkPhone(sym, Object.assign({}, c, over || {}));

  function consumeCluster(text, i) {
    for (let n = 4; n >= 3; n--) { const k = text.slice(i, i + n), c = cluster(k); if (c) return { size: n, phones: [cons(k, c)] }; }
    const two = text.slice(i, i + 2);
    const c2 = cluster(two);
    return c2 ? { size: 2, phones: [cons(two, c2)] } : null;
  }
  function consumeRepeatedVowel(text, i) {
    const l = text[i] || '';
    if (!isVowel(l)) return null;
    let end = i + 1;
    while (text[end] === l) end++;
    return end - i < 2 ? null : { size: end - i, phones: [vowelRun(l, end - i)] };
  }
  function consumeVowelCombo(text, i) {
    const two = text.slice(i, i + 2);
    const combo = has(D.DIPHTHONG_LIBRARY, two) ? D.DIPHTHONG_LIBRARY[two] : undefined;
    if (combo) return combo.hold === true ? { size: 2, phones: [vowelRun(combo.from, 2)] } : { size: 2, phones: [glidePhone(two, combo.from, combo.to, combo.duration, combo.intensity)] };
    const f = text[i] || '', s = text[i + 1] || '';
    if (!isVowel(f) || !isVowel(s) || f === s) return null;
    const a = D.VOWEL_LIBRARY[f], b = D.VOWEL_LIBRARY[s];
    return { size: 2, phones: [glidePhone(two, f, s, (a.duration + b.duration) * 0.9, 1 + Math.abs(a.brightness - b.brightness) * 0.08)] };
  }
  function letterPhones(l, next, prev) {
    const C = D.CONSONANT_LIBRARY;
    if (isVowel(l)) return [vowelPhone(l)];
    if (l === 'h' && prev && prev.kind === 'vowel') return [cons('h', C.h, { duration: 0.06, noise: 0.028, brightness: 0.18 })];
    const c = consonant(l);
    return c ? [cons(l, c)] : [mkPause(0.04)];
  }
  const EXTENDABLE = ['vowel', 'fricative', 'fricative-soft', 'nasal', 'liquid', 'aspirate'];
  function stretch(prev, l) {
    if (!prev || prev.symbol !== l || EXTENDABLE.indexOf(prev.kind) === -1) return false;
    const vow = prev.kind === 'vowel';
    prev.duration += vow ? 0.09 : 0.05; prev.intensity += vow ? 0.05 : 0.02;
    if (prev.kind === 'fricative' || prev.kind === 'fricative-soft') prev.noise += 0.006;
    if (vow) prev.pitchDrop += 0.015;
    return true;
  }
  function prosody(phones) {
    let accent = true;
    phones.forEach((p, i) => {
      if (p.kind === 'pause') {
        accent = true;
        if (p.mark) { // the sign before a pause shapes the word before it, last voiced sound first
          const word = [];
          for (let j = i - 1; j >= 0 && phones[j].kind !== 'pause'; j--) if (phones[j].voiced) word.push(phones[j]);
          if (p.mark === '!') for (const q of word) if (q.kind === 'vowel') q.shout = clamp((q.duration - SHOUT_FROM) / (SHOUT_FULL - SHOUT_FROM), 0, 1);
          word.forEach((q, n) => {
            if (p.mark === '!') { q.intensity *= 1.18; if (n === 0) { q.duration *= 1.2; q.pitchDrop = Math.max(0, q.pitchDrop - 0.03); } } // stress: louder, held, falls less
            else if (p.mark === '?') { q.pitchOffset += 0.05; if (n === 0) { q.duration *= 1.25; q.pitchDrop = -0.22; } } // question: the voice lifts at the end
            else { q.intensity *= 0.92; if (n === 0) { q.duration *= 1.15; q.pitchDrop += 0.07; } } // statement: softer, settles down
          });
        }
        return;
      }
      if (p.voiced && accent) { p.intensity *= 1.12; p.duration *= 1.08; accent = false; }
      if (p.kind === 'vowel' && phones[i + 1] && phones[i + 1].kind === 'pause') p.duration *= 1.08;
      if (p.kind === 'glide' || p.symbol === 'w') p.duration *= 1.05;
    });
    return phones;
  }
  /** r after a vowel glides in from that vowel and its low third formant sweeps in, so it is heard as a coloring of the vowel; a final r is held longer. */
  function colorLiquids(phones) {
    phones.forEach((p, i) => {
      if (p.symbol !== 'r' && p.symbol !== 'rr') return;
      const prev = phones[i - 1];
      if (prev && prev.kind === 'vowel') {
        p.fromVowel = prev.symbol[prev.symbol.length - 1]; // the clear voice starts from that vowel's own table
        p.targetFormants = p.formants; p.targetBrightness = p.brightness;
        p.formants = prev.targetFormants || prev.formants; p.brightness = prev.targetBrightness !== null ? prev.targetBrightness : prev.brightness;
      }
      const next = phones[i + 1];
      if (!next || next.kind === 'pause') p.duration *= 1.3;
    });
    return phones;
  }
  const cache = new Map();
  /** phrases are a small fixed set: the phoneme list is built once per text and then read-only */
  V.phones = function (text) {
    const hit = cache.get(text);
    if (hit) return hit;
    const norm = normalizePhonetic(text), out = [];
    for (let i = 0; i < norm.length; i++) {
      const cur = norm[i];
      if (cur === ' ') { out.push(mkPause(0.06)); continue; }
      if ('.,!?-\''.indexOf(cur) !== -1) { out.push(wordPause(cur)); continue; }
      if (!D.LETTER_PATTERN.test(cur)) continue;
      const rv = consumeRepeatedVowel(norm, i) || consumeVowelCombo(norm, i) || consumeCluster(norm, i);
      if (rv) { for (let k = 0; k < rv.phones.length; k++) out.push(rv.phones[k]); i += rv.size - 1; continue; }
      const prev = out.length ? out[out.length - 1] : null;
      if (stretch(prev, cur)) continue;
      const lp = letterPhones(cur, norm[i + 1] || '', prev);
      for (let k = 0; k < lp.length; k++) out.push(lp[k]);
    }
    colorLiquids(prosody(out));
    cache.set(text, out);
    return out;
  };

  // ----------------------------------------------------------------- audio
  /** Seconds from the start of a phone to the start of the next one: voiced sounds overlap a little. */
  function advance(p, next) {
    if (!next || p.kind === 'pause') return p.duration;
    let ov = 0;
    if (p.voiced && next.voiced) ov = Math.min(0.035, p.duration * 0.18, next.duration * 0.18);
    else if (p.voiced && next.kind === 'aspirate') ov = Math.min(0.015, p.duration * 0.08);
    else if (p.kind === 'aspirate' && next.voiced) ov = Math.min(0.012, next.duration * 0.08);
    return Math.max(0.02, p.duration - ov);
  }
  function ensureBus() {
    if (V.bus && V.ctx === A.ctx) return V.bus;
    V.ctx = A.ctx; V.bus = A.ctx.createGain(); V.bus.gain.value = VOICE_BUS_GAIN; V.bus.connect(A.bus); V.bus.connect(A.vrev); // dry + a tiny voice reverb, no canyon echo
    return V.bus;
  }

  /**
   * Renders `text` to samples at `sampleRate`, with no audio context: the whole utterance in one go (also used for tests and WAV files).
   * Returns { samples, seconds, pitch, frames, phones, starts } or null if there is nothing to say. Pass a seeded `random` for repeatable output.
   */
  V.render = function (text, gender, intensity, pitchScale, sampleRate, random) {
    const phones = V.phones(text);
    if (!phones.length) return null;
    const base = VOICES[gender === 'female' ? 'female' : 'male'];
    const vs = {
      pitch: base.pitch * (pitchScale || 1), breath: base.breath, brightness: base.brightness, intensity: base.intensity * (intensity || 1),
      formantScale: formantScale(base.tract, pitchScale || 1, V.tuning.size),
      throat: base.throat, spread: base.spread, throatScale: formantScale(1, pitchScale || 1, V.tuning.size), // the singing tables already have the size of their singer
    };
    const starts = [], melody = [];
    let cur = 0;
    for (let i = 0; i < phones.length; i++) { starts.push(cur); cur += advance(phones[i], phones[i + 1] || null); }
    for (let i = 0, from = 0; i < phones.length; i++) { // sentence melody: one slow fall per clause (a clause ends at a longer pause)
      if (phones[i].kind !== 'pause' || phones[i].duration < 0.09) { if (i < phones.length - 1) continue; }
      const to = phones[i].kind === 'pause' ? i : i + 1, t1 = starts[from], t2 = to < phones.length ? starts[to] : cur, len = Math.max(0.01, t2 - t1), mark = phones[i].mark;
      for (let j = from; j < to; j++) melody[j] = [declination((starts[j] - t1) / len, mark, len, V.tuning.melody), declination((starts[j] + phones[j].duration - t1) / len, mark, len, V.tuning.melody)];
      from = i + 1;
    }
    const frames = planFrames({ phones, starts, melody, vs, tuning: V.tuning, seconds: cur + 0.12 });
    const samples = renderFrames(frames, sampleRate, {
      softness: V.tuning.glottal, limit: V.tuning.band > 0 ? BAND_LIMIT : 0, jitter: JITTER * V.tuning.jitter, random: random || Math.random,
      bandwidths: D.FORMANT_BANDWIDTHS, upper: [3600 * vs.formantScale, 300],
      clear: V.tuning.clear, saw: V.tuning.saw, lean: V.tuning.lean * base.lean,
      presence: V.tuning.presence, higher: HIGH_BANDS.map(([freq, q, gain]) => [freq * vs.formantScale, q, gain]),
    });
    let peak = 0;
    for (let i = 0; i < samples.length; i++) peak = Math.max(peak, Math.abs(samples[i]));
    if (peak > MAX_PEAK) for (let i = 0; i < samples.length; i++) samples[i] *= MAX_PEAK / peak; // never clip: a loud utterance is scaled down as a whole
    return { samples, seconds: cur, pitch: vs.pitch, frames, phones, starts };
  };

  /** Speak `text` once. intensity ~0.5..1.3 scales loudness, pitchScale shifts the voice (heavier = lower). `force` (the splat) cuts in over a running phrase. Returns true if started. */
  V.say = function (text, gender, intensity, pitchScale, force) {
    const ctx = A.ctx;
    if (!ctx || ctx.state !== 'running' || A.muted) return false;
    if (!force && ctx.currentTime < V.busyUntil) return false; // rate limit; a grunt that passes cuts the running one
    const rendered = V.render(text, gender, intensity, pitchScale, ctx.sampleRate);
    if (!rendered) return false;
    if (V.cur) { // cut the running grunt: fast fade, then drop it
      const old = V.cur, t = ctx.currentTime;
      try { old.gain.cancelScheduledValues(t); old.gain.setValueAtTime(old.gain.value, t); old.gain.linearRampToValueAtTime(0.0001, t + 0.03); } catch (e) { /* ignore */ }
      setTimeout(() => { try { old.disconnect(); } catch (e) { /* already gone */ } }, 60);
    }
    const buffer = ctx.createBuffer(1, rendered.samples.length, ctx.sampleRate);
    buffer.getChannelData(0).set(rendered.samples);
    const source = ctx.createBufferSource(), out = ctx.createGain();
    source.buffer = buffer; source.connect(out); out.connect(ensureBus()); V.cur = out; A.voiceReverb(rendered.pitch);
    const t0 = ctx.currentTime + 0.015, end = t0 + rendered.seconds;
    out.gain.setValueAtTime(0.0001, ctx.currentTime); out.gain.linearRampToValueAtTime(0.95, t0);
    out.gain.setValueAtTime(0.95, Math.max(t0, end - 0.02)); out.gain.linearRampToValueAtTime(0.0001, end + 0.06);
    source.start(t0);
    V.busyUntil = ctx.currentTime + MIN_SPACING;
    setTimeout(() => { try { out.disconnect(); } catch (e) { /* already gone */ } if (V.cur === out) V.cur = null; }, Math.max(0, (end + 0.2 - ctx.currentTime) * 1000));
    return true;
  };

  /** A hit of strength k (0..1): say one of the 20 phrases that fits, never the same twice in a row. Hits faster than the spacing are ignored; a new grunt cuts the running one. */
  V.impact = function (k, gender, pitchScale) {
    if (!A.ctx) return false;
    const pool = V.PHRASES.filter((p) => k >= p[1] && k <= p[2] && p[0] !== V.lastPhrase);
    if (!pool.length) return false;
    const pick = pool[Math.floor(Math.random() * pool.length)];
    if (!V.say(pick[0], gender, 0.62 + 0.62 * clamp(k, 0.12, 1), pitchScale)) return false;
    V.lastPhrase = pick[0];
    return true;
  };
  return V;
}

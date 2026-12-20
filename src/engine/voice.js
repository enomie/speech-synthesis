// Grunt voice: text -> phonemes -> Web Audio (sawtooth oscillators + three band-pass formants + noise bursts).
// Ported from the Apokalypto phonetic grunt synth. No sample files.
// Usage: const voice = createVoice(host); voice.say('autsch!', 'female', 1, 1);
// `host` is the audio environment (see audio-host.js): { ctx, bus, vrev, noise, muted, voiceReverb(pitch) }.
// Text -> phonemes (voice.phones) is pure and needs no audio context.
import * as D from './voice-data.js';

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

/** Pitch track of a phone as [time offset s, Hz] points: an exponential glide from `from` to `to`, with a small random wobble (jitter, relative) inside. */
export function pitchTrack(from, to, dur, step, jitter, random) {
  const n = Math.max(1, Math.ceil(dur / step)), pts = [];
  for (let k = 0; k <= n; k++) {
    const wobble = k === 0 || k === n ? 1 : 1 + jitter * (random() * 2 - 1);
    pts.push([dur * k / n, from * Math.pow(to / from, k / n) * wobble]);
  }
  return pts;
}

/** Amplitudes of the harmonics of the voice source, index = harmonic number: they fall as n^-tilt (a raw saw wave has tilt 1, the soft pulse of real vocal folds falls steeper). */
export function glottalAmplitudes(count, tilt) {
  const out = new Float32Array(count + 1);
  for (let n = 1; n <= count; n++) out[n] = Math.pow(n, -tilt);
  return out;
}

/** Factor on all formants for a voice: a gender's vocal tract length, and with `size` (0..1) a deeper voice also has a longer tract (pitchScale < 1 lowers the formants). */
export function formantScale(tract, pitchScale, size) {
  const own = 1 + (tract - 1) * size, link = Math.pow(pitchScale > 0 ? pitchScale : 1, 0.5 * size);
  return Math.max(0.7, Math.min(1.4, own * link));
}

export function createVoice(A) {
  const V = { bus: null, cur: null, busyUntil: 0, lastPhrase: '' };
  /** Live knobs of the playground: 1 = default, 0 = off. */
  V.tuning = { melody: 1, vibrato: 1, jitter: 1, burst: 1, liquid: 1, glottal: 1, breath: 1, size: 1 };
  const PITCH_STEP = 0.025; // seconds between the points of a pitch track
  const JITTER = 0.004; // random pitch wobble of a living voice (relative)
  const VIBRATO = { rate: 5.3, depth: 0.011, minDuration: 0.14 }; // slow pitch wave on held vowels
  const R_EMPHASIS = { loudness: 0.4, thirdFormant: 0.8 }; // extra loudness and extra third formant of an r, scaled by tuning.liquid
  const GLOTTAL_TILT = 0.6; // extra steepness of the source spectrum at tuning.glottal = 1 (on top of the saw wave's 1)
  const BREATH_LEVEL = 0.5; // breath noise in voiced sounds: this share of the voice's breath value, scaled by tuning.breath
  const waves = new WeakMap(); // audio context -> cache of source waves by tilt
  function glottalWave(ctx, tilt) {
    const key = Math.round(tilt * 20);
    if (!waves.has(ctx)) waves.set(ctx, new Map());
    const cache = waves.get(ctx);
    if (!cache.has(key)) cache.set(key, ctx.createPeriodicWave(new Float32Array(41), glottalAmplitudes(40, key / 20)));
    return cache.get(key);
  }
  const BURST_GAIN = 3; // a voiced stop (b d g) opens with a noise burst this many times its own noise
  const DROP_SHARE = 0.6; // share of a phone's own fall that is kept: the sentence melody carries the rest
  const MIN_SPACING = 0.4; // seconds between the starts of two grunts: faster hits are ignored (the splat always speaks)
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const finite = (v, f) => (isFinite(v) ? v : f);
  const has = (o, k) => Object.prototype.hasOwnProperty.call(o, k);

  // ----------------------------------------------------------------- voices + phrases
  const VOICES = {
    male: { pitch: 118, breath: 0.14, brightness: 0.34, intensity: 0.82, tract: 1 },
    female: { pitch: 208, breath: 0.12, brightness: 0.56, intensity: 0.72, tract: 1.12 }, // tract: relative vocal tract length (shorter = higher formants)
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
    ['au!', 0.1, 0.6], ['autsch!', 0.1, 0.6], ['mmf', 0.15, 0.6], ['ukh', 0.2, 0.7], ['iik!', 0.2, 0.6],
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
  const LOOSEN = ['bl', 'br', 'dr', 'fl', 'fr', 'gl', 'gr', 'kl', 'kr', 'pl', 'pr', 'sk', 'sl', 'sm', 'sn', 'sw', 'tr'];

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
      if (/^([bcdfgjklmnpqrstvwxyz])\1+$/.test(word) || /^(sh|sch|tsch|zh|ff|ss|th|ch)[bcdfgjklmnpqrstvwxyz]*$/.test(word)) return word;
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
      else out += D.UMLAUT_PATTERN.test(c) ? c : c.normalize('NFD').replace(/[\u0300-\u036f]/g, ''); // accents go, umlauts stay
    }
    return out;
  }
  function rewriteWord(word) {
    if (has(D.WORD_OVERRIDES, word) && D.WORD_OVERRIDES[word] !== '') return D.WORD_OVERRIDES[word];
    let out = word;
    for (let i = 0; i < D.WORD_REWRITES.length; i++) out = out.replace(D.WORD_REWRITES[i][0], D.WORD_REWRITES[i][1]);
    return speakable(out);
  }
  function normalizePhonetic(text) {
    return transliterate(text).replace(/[^a-zäöü!?.,'\s-]/g, ' ').replace(/\s+/g, ' ').trim().replace(/[a-zäöü]+/g, rewriteWord);
  }

  function mkPhone(symbol, c) {
    return {
      symbol, kind: c.kind || 'pause', duration: c.duration !== undefined ? c.duration : 0.08, intensity: c.intensity !== undefined ? c.intensity : 1,
      pitchOffset: c.pitchOffset || 0, pitchDrop: c.pitchDrop !== undefined ? c.pitchDrop : 0.08, formants: c.formants || [600, 1200, 2400],
      targetFormants: c.targetFormants || null, noise: c.noise !== undefined ? c.noise : 0.04, voiced: !!c.voiced,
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
  function noiseProfile(p, vs, blend) {
    const sym = p.symbol, br = vs.breath;
    const mk = (type, frequency, q, peak, blendPeak, breath, a, h, t, dur) => ({ type, frequency, q, durationScale: dur || 1, peakScale: blend ? blendPeak : peak, breathWeight: breath, attackRatio: a, holdRatio: h, tailRatio: t });
    if (p.kind === 'stop') return mk('highpass', 900 + p.brightness * 1200, 0.28, 0.55, 0.22, 0.18, 0.08, 0.16, 0.42, 0.42);
    if (p.kind === 'aspirate' || sym === 'h') return mk('lowpass', 420 + p.brightness * 420 + vs.brightness * 120, 0.22, 0.34, 0.18, 0.42, 0.24, 0.62, 0.9);
    if (['kh', 'gh', 'ch'].indexOf(sym) !== -1) return mk('bandpass', 520 + p.brightness * 820 + vs.brightness * 160, 0.48, 0.62, 0.2, 0.56, 0.2, 0.68, 0.92);
    if (['s', 'z', 'ts', 'tz', 'ks'].indexOf(sym) !== -1) return mk('bandpass', 1800 + p.brightness * 2500 + vs.brightness * 420, 1.15, 0.76, 0.32, 0.5, 0.18, 0.72, 0.94);
    if (['sh', 'sch', 'tsch', 'shch'].indexOf(sym) !== -1) return mk('bandpass', 1050 + p.brightness * 1600 + vs.brightness * 300, 0.72, 0.72, 0.3, 0.56, 0.2, 0.74, 0.95);
    if (['f', 'v', 'pf', 'ph', 'th'].indexOf(sym) !== -1 || p.kind === 'fricative-soft') return mk('bandpass', 720 + p.brightness * 980 + vs.brightness * 180, 0.44, 0.52, 0.24, 0.46, 0.22, 0.68, 0.92);
    return mk('bandpass', 900 + p.brightness * 1400 + vs.brightness * 280 + br * 120, 0.5, 0.58, 0.26, 0.46, 0.2, 0.7, 0.92);
  }
  function scheduleNoise(ctx, dest, vs, p, t0, dur, blend) {
    if (!A.noise) return;
    const prof = noiseProfile(p, vs, blend);
    const d = Math.max(0.018, finite(dur, 0.08) * prof.durationScale), end = t0 + d;
    const src = ctx.createBufferSource(); src.buffer = A.noise;
    const f = ctx.createBiquadFilter(); f.type = prof.type; f.frequency.value = clamp(prof.frequency, 160, 7000); f.Q.value = prof.q;
    const g = ctx.createGain();
    const peak = clamp(prof.peakScale * (p.noise + vs.breath * prof.breathWeight), 0.0001, 0.8) * 0.9;
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.linearRampToValueAtTime(peak, t0 + Math.min(0.018, d * prof.attackRatio));
    g.gain.linearRampToValueAtTime(Math.max(peak * 0.46, 0.0001), t0 + d * prof.holdRatio);
    g.gain.linearRampToValueAtTime(0.0001, end);
    src.connect(f); f.connect(g); g.connect(dest);
    src.start(t0, Math.random()); src.stop(end + 0.02);
  }
  function scheduleVoiced(ctx, dest, vs, p, t0, melody) {
    const dur = finite(p.duration, 0.08), end = t0 + dur;
    const rhotic = p.symbol === 'r' || p.symbol === 'rr' ? V.tuning.liquid : 0, level = p.intensity * (1 + R_EMPHASIS.loudness * rhotic);
    const peakT = t0 + Math.min(0.04, dur * 0.28), tailT = end - Math.min(0.025, dur * 0.22);
    const own = vs.pitch * (1 + p.pitchOffset), drop = finite(p.pitchDrop, 0.08);
    const base = clamp(finite(own * melody[0], vs.pitch), 60, 520);
    const endP = clamp(finite(own * melody[1] * (1 - (drop > 0 ? drop * DROP_SHARE : drop)), base), 50, 500);
    const vg = ctx.createGain(); vg.connect(dest);
    vg.gain.setValueAtTime(0.0001, t0);
    vg.gain.linearRampToValueAtTime(clamp(vs.intensity * level, 0.03, 1.35), peakT);
    vg.gain.linearRampToValueAtTime(clamp(vs.intensity * level * 0.78, 0.02, 1.1), tailT);
    vg.gain.linearRampToValueAtTime(0.0001, end);
    const main = ctx.createOscillator();
    if (V.tuning.glottal > 0) main.setPeriodicWave(glottalWave(ctx, 1 + GLOTTAL_TILT * V.tuning.glottal + (p.kind === 'glide' ? 0.6 : 0)));
    else main.type = p.kind === 'glide' ? 'triangle' : 'sawtooth';
    const track = pitchTrack(base, endP, dur, PITCH_STEP, JITTER * V.tuning.jitter, Math.random);
    const sup = ctx.createOscillator(); sup.type = p.kind === 'nasal' || p.kind === 'glide' ? 'sine' : 'triangle';
    track.forEach(([dt, hz], k) => {
      const set = k === 0 ? 'setValueAtTime' : 'linearRampToValueAtTime', frac = dt / dur;
      main.frequency[set](hz, t0 + dt); sup.frequency[set](clamp(hz * (2 + 0.02 * frac), 100, 1100), t0 + dt);
    });
    if (p.kind === 'vowel' && dur >= VIBRATO.minDuration && V.tuning.vibrato > 0) { // vibrato: a slow sine on both oscillators, fading in
      const lfo = ctx.createOscillator(), lg = ctx.createGain(), lg2 = ctx.createGain(), depth = base * VIBRATO.depth * V.tuning.vibrato;
      lfo.frequency.value = VIBRATO.rate * (0.92 + Math.random() * 0.16);
      lg.gain.setValueAtTime(0, t0); lg.gain.linearRampToValueAtTime(depth, t0 + dur * 0.6);
      lg2.gain.setValueAtTime(0, t0); lg2.gain.linearRampToValueAtTime(depth * 2, t0 + dur * 0.6);
      lfo.connect(lg); lg.connect(main.frequency); lfo.connect(lg2); lg2.connect(sup.frequency);
      lfo.start(t0); lfo.stop(end + 0.03);
    }
    const mg = ctx.createGain(); mg.gain.value = p.kind === 'nasal' ? 0.38 : p.kind === 'glide' ? 0.44 : 0.52;
    const sg = ctx.createGain(); sg.gain.value = p.kind === 'glide' ? 0.12 + vs.brightness * 0.05 + p.brightness * 0.03 : 0.2 + vs.brightness * 0.12 + p.brightness * 0.06;
    const mix = ctx.createGain();
    main.connect(mg); mg.connect(mix); sup.connect(sg); sg.connect(mix);
    if (A.noise && V.tuning.breath > 0) { // breath noise goes through the same formants as the voice: a breathy voice
      const bs = ctx.createBufferSource(), bg = ctx.createGain(); bs.buffer = A.noise;
      bg.gain.value = vs.breath * BREATH_LEVEL * V.tuning.breath;
      bs.connect(bg); bg.connect(mix); bs.start(t0, Math.random()); bs.stop(end + 0.03);
    }
    const FG = [1.1, 0.66, 0.34], tb = p.targetBrightness !== null ? p.targetBrightness : p.brightness;
    p.formants.forEach((raw, i) => {
      const bw = D.FORMANT_BANDWIDTHS[i] || 160;
      const fr = clamp(raw * vs.formantScale * (0.9 + vs.brightness * 0.24 + p.brightness * 0.08), 120, 4200);
      const traw = (p.targetFormants || p.formants)[i] || raw;
      const to = clamp(traw * vs.formantScale * (0.9 + vs.brightness * 0.24 + tb * 0.08), 120, 4200);
      const f = ctx.createBiquadFilter(); f.type = 'bandpass';
      f.frequency.setValueAtTime(fr, t0); f.frequency.linearRampToValueAtTime(to, end); f.Q.value = Math.max(1.2, fr / bw);
      const fg = ctx.createGain(); fg.gain.value = (FG[i] || 0.5) * (0.9 + p.intensity * 0.1) * (i === 2 ? 1 + R_EMPHASIS.thirdFormant * rhotic : 1);
      mix.connect(f); f.connect(fg); fg.connect(vg);
    });
    if (p.noise > 0.004) scheduleNoise(ctx, vg, vs, p, t0, dur, true);
    if (p.kind === 'stop' && V.tuning.burst > 0) { // the burst of a voiced stop: a short noise puff when it opens, outside the fading voice
      const burst = Object.assign({}, p, { noise: p.noise * BURST_GAIN * V.tuning.burst });
      scheduleNoise(ctx, dest, vs, burst, t0 + dur * 0.55, dur * 0.45, false);
    }
    main.start(t0); sup.start(t0); main.stop(end + 0.03); sup.stop(end + 0.03);
  }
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
    V.ctx = A.ctx; V.bus = A.ctx.createGain(); V.bus.gain.value = 0.16; V.bus.connect(A.bus); V.bus.connect(A.vrev); // dry + a tiny voice reverb, no canyon echo
    return V.bus;
  }

  /** Speak `text` once. intensity ~0.5..1.3 scales loudness, pitchScale shifts the voice (heavier = lower). `force` (the splat) cuts in over a running phrase. Returns true if started. */
  V.say = function (text, gender, intensity, pitchScale, force) {
    const ctx = A.ctx;
    if (!ctx || ctx.state !== 'running' || A.muted) return false;
    if (!force && ctx.currentTime < V.busyUntil) return false; // rate limit; a grunt that passes cuts the running one
    const phones = V.phones(text);
    if (!phones.length) return false;
    const base = VOICES[gender === 'female' ? 'female' : 'male'];
    const vs = { pitch: base.pitch * (pitchScale || 1), breath: base.breath, brightness: base.brightness, intensity: base.intensity * (intensity || 1), formantScale: formantScale(base.tract, pitchScale || 1, V.tuning.size) };
    if (V.cur) { // cut the running grunt: fast fade, then drop it
      const old = V.cur, t = ctx.currentTime;
      try { old.gain.cancelScheduledValues(t); old.gain.setValueAtTime(old.gain.value, t); old.gain.linearRampToValueAtTime(0.0001, t + 0.03); } catch (e) { /* ignore */ }
      setTimeout(() => { try { old.disconnect(); } catch (e) { /* already gone */ } }, 60);
    }
    const out = ctx.createGain(); out.connect(ensureBus()); V.cur = out; A.voiceReverb(vs.pitch);
    out.gain.setValueAtTime(0.0001, ctx.currentTime); out.gain.linearRampToValueAtTime(0.95, ctx.currentTime + 0.015);
    const t00 = ctx.currentTime + 0.015, starts = [], melody = [];
    let cur = t00;
    for (let i = 0; i < phones.length; i++) { starts.push(cur); cur += advance(phones[i], phones[i + 1] || null); }
    for (let i = 0, from = 0; i < phones.length; i++) { // sentence melody: one slow fall per clause (a clause ends at a longer pause)
      if (phones[i].kind !== 'pause' || phones[i].duration < 0.09) { if (i < phones.length - 1) continue; }
      const to = phones[i].kind === 'pause' ? i : i + 1, t1 = starts[from], t2 = to < phones.length ? starts[to] : cur, len = Math.max(0.01, t2 - t1), mark = phones[i].mark;
      for (let j = from; j < to; j++) melody[j] = [declination((starts[j] - t1) / len, mark, len, V.tuning.melody), declination((starts[j] + phones[j].duration - t1) / len, mark, len, V.tuning.melody)];
      from = i + 1;
    }
    for (let i = 0; i < phones.length; i++) {
      const p = phones[i];
      if (p.kind !== 'pause') { if (p.voiced) scheduleVoiced(ctx, out, vs, p, starts[i], melody[i] || [1, 1]); else scheduleNoise(ctx, out, vs, p, starts[i], p.duration, false); }
    }
    out.gain.linearRampToValueAtTime(0.0001, cur + 0.06);
    V.busyUntil = ctx.currentTime + MIN_SPACING;
    setTimeout(() => { try { out.disconnect(); } catch (e) { /* already gone */ } if (V.cur === out) V.cur = null; }, Math.max(0, (cur + 0.08 - ctx.currentTime) * 1000));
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

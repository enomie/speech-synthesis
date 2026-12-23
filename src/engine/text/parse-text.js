// Text -> phones: letters become sounds, signs (symbols.js) shape them. Pure code.
import * as D from '../data/index.js';
import { PAUSE_SIGNS, MARKS, PAIRS, CLOSERS, NOISES } from './symbols.js';
import { normalizePhonetic, isVowel, cluster } from './spelling.js';
import { mkPhone, mkPause, vowelPhone, glidePhone, vowelRun, wordPause, cons } from './phones.js';
import { applyProsody } from '../prosody.js';

const has = (o, k) => Object.prototype.hasOwnProperty.call(o, k);
const consonant = (k) => (has(D.CONSONANT_LIBRARY, k) ? D.CONSONANT_LIBRARY[k] : undefined);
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

/** A mark changes the sound right before it; repeating it makes it stronger. */
function applyMark(phones, mark) {
  for (let j = phones.length - 1; j >= 0; j--) {
    if (phones[j].kind === 'pause') continue;
    (phones[j].marks || (phones[j].marks = [])).push(mark);
    return;
  }
}
/** A pair opens with one sign and closes with its partner (the same sign for quotes). */
function togglePair(open, sign) {
  const opener = has(CLOSERS, sign) ? CLOSERS[sign] : sign, at = open.lastIndexOf(opener);
  if (at !== -1 && (sign !== opener || PAIRS[opener].close === sign)) open.splice(at, 1);
  else if (has(PAIRS, sign)) open.push(sign);
}
function withPairs(p, open) {
  if (open.length) p.pairs = open.map((sign) => PAIRS[sign]);
  return p;
}
function noisePhone(sign) {
  return mkPhone(sign, { kind: 'noise', noise: 0, voiced: false, ...NOISES[sign] });
}

export function parseText(text) {
  const norm = normalizePhonetic(text), out = [], open = [];
  for (let i = 0; i < norm.length; i++) {
    const cur = norm[i];
    if (cur === ' ') { out.push(mkPause(0.06)); continue; }
    if (has(PAUSE_SIGNS, cur)) { out.push(wordPause(cur)); continue; }
    if (has(MARKS, cur)) { applyMark(out, MARKS[cur]); continue; }
    if (has(PAIRS, cur) || has(CLOSERS, cur)) { togglePair(open, cur); continue; }
    if (has(NOISES, cur)) { out.push(withPairs(noisePhone(cur), open)); continue; }
    if (!D.LETTER_PATTERN.test(cur)) continue;
    const rv = consumeRepeatedVowel(norm, i) || consumeVowelCombo(norm, i) || consumeCluster(norm, i);
    if (rv) { for (const p of rv.phones) out.push(withPairs(p, open)); i += rv.size - 1; continue; }
    const prev = out.length ? out[out.length - 1] : null;
    if (stretch(prev, cur)) continue;
    const lp = letterPhones(cur, norm[i + 1] || '', prev);
    for (const p of lp) out.push(withPairs(p, open));
  }
  applyProsody(out);
  for (const p of out) { // signs come last: they win over what the punctuation did
    for (const effect of p.pairs || []) effect.apply(p);
    for (const mark of p.marks || []) mark.apply(p);
  }
  return out;
}

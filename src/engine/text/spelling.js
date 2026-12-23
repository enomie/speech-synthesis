// Plain spelling and typed stand-ins -> the phonetic letters of the voice. Signs that mean something are kept.
import * as D from '../data/index.js';
import { SIGN_CHARACTERS, MARKS } from './symbols.js';

const has = (o, k) => Object.prototype.hasOwnProperty.call(o, k);
export const isVowel = (l) => has(D.VOWEL_LIBRARY, l);
const hasVowel = (t) => D.VOWEL_PATTERN.test(t);
const isConsonant = (l) => D.LETTER_PATTERN.test(l) && !isVowel(l);
export const cluster = (k) => (has(D.CLUSTER_LIBRARY, k) ? D.CLUSTER_LIBRARY[k] : undefined);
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
/** A word with its marks. A mark inside a word cuts it in pieces that are not words, so such a word is taken as written, without rewrites. */
function wordPattern() {
  const letters = '[' + D.LETTER_CLASS + ']', marks = '[' + Object.keys(MARKS).map((m) => '\\' + m).join('') + ']';
  return new RegExp(letters + '+(?:' + marks + '+' + letters + '+)*', 'g');
}
export function normalizePhonetic(text) {
  return transliterate(text).replace(new RegExp('[^' + D.LETTER_CLASS + SIGN_CHARACTERS + '\\s]', 'g'), ' ').replace(/\s+/g, ' ').trim().replace(wordPattern(), (word) => (new RegExp('^[' + D.LETTER_CLASS + ']+$').test(word) ? rewriteWord(word) : word));
}

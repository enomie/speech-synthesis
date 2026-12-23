// Compares the colour of one vowel: a recording against synth renders (or other recordings).
// node scripts/compare-vowels.mjs --find <file.wav>            lists the steady vowels of a recording
// node scripts/compare-vowels.mjs <reference> <item> [item...]  measures each and its timbre distance to the reference
// Items as in audio-items.mjs. Pick the same vowel on both sides and a similar pitch (pitchScale), else the distance means little.
import { loadItem, RATE } from './audio-items.mjs';
import { analyzeVoice, median } from '../src/analysis/features.js';
import { measureSource } from '../src/analysis/source-measures.js';
import { measureTimbre, timbreDistance, findVowelSpans } from '../src/analysis/timbre.js';

const args = process.argv.slice(2);
if (args[0] === '--find' && args[1]) {
  for (const { from, to, f0, formants } of findVowelSpans(loadItem(args[1]), RATE)) {
    console.log(`${args[1]}@${from.toFixed(2)}-${to.toFixed(2)}  f0 ${Math.round(f0)}  F1 ${Math.round(formants[0])}  F2 ${Math.round(formants[1])}`);
  }
} else if (args.length >= 2) {
  let reference = null;
  for (const item of args) {
    const samples = loadItem(item), timbre = measureTimbre(samples, RATE), source = measureSource(samples, RATE);
    if (!timbre) { console.error(`${item}: too short`); process.exitCode = 1; continue; }
    const voiced = analyzeVoice(samples, RATE).filter((f) => f.f0 > 0 && f.level > -12);
    const formants = [0, 1, 2, 3].map((n) => Math.round(median(voiced.filter((f) => f.formants[n]).map((f) => f.formants[n]))));
    const number = (value) => value.toFixed(1);
    console.log(`${item}
  f0 ${Math.round(median(voiced.map((f) => f.f0)))}  formants ${formants.join(' ')}
  ${source ? `H1-H2 ${number(source.harmonicTilt)} dB  harmonics/noise ${number(source.harmonicsToNoise)} dB  jitter ${number(source.jitter)}%  shimmer ${number(source.shimmer)}%` : 'source: not voiced or too short'}${reference ? `\n  timbre distance ${number(timbreDistance(reference, timbre))} dB` : '  (reference)'}`);
    reference ??= timbre;
  }
} else {
  console.error('usage: node scripts/compare-vowels.mjs --find <file.wav> | <reference> <item> [item...]');
  process.exit(1);
}

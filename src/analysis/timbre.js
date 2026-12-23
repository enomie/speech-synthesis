// Timbre of a stretch of sound, how far two timbres are apart, and where the steady vowels of a recording are. Pure code.
import { computeSpectrogram } from './spectrogram.js';
import { analyzeVoice, median } from './features.js';

const RANGE = [150, 7000]; // Hz: below is rumble, above the synth sends nothing
const BAND_COUNT = 18;
const FLOOR_DB = -50; // bands this far below the strongest one count as silent, so recording noise does not decide
const STEADY = { periodicity: 0.7, level: -12, change: 0.15, seconds: 0.08, gap: 0.015 }; // limits for a steady vowel

const toMel = (hz) => 2595 * Math.log10(1 + hz / 700);
const fromMel = (mel) => 700 * (10 ** (mel / 2595) - 1);

/** Loudness (dB, mean removed) in bands spaced like hearing: the colour of a sound, independent of how loud it is. */
export function measureTimbre(samples, sampleRate) {
  const { columns, binHz } = computeSpectrogram(samples, sampleRate, { size: 2048, hop: 256 });
  if (!columns.length) return null;
  const low = toMel(RANGE[0]), step = (toMel(RANGE[1]) - low) / BAND_COUNT;
  const bands = Array.from({ length: BAND_COUNT }, (_, n) => {
    const from = Math.ceil(fromMel(low + n * step) / binHz), to = Math.ceil(fromMel(low + (n + 1) * step) / binHz);
    let sum = 0;
    for (const column of columns) for (let k = from; k < to; k++) sum += column[k];
    return 10 * Math.log10(sum / columns.length || 1e-20);
  });
  const top = Math.max(...bands), floored = bands.map((db) => Math.max(db, top + FLOOR_DB));
  const mean = floored.reduce((s, v) => s + v, 0) / BAND_COUNT;
  return floored.map((db) => db - mean);
}

/** Root mean square difference of two timbres in dB: 0 = same colour. */
export function timbreDistance(a, b) {
  return Math.sqrt(a.reduce((sum, v, i) => sum + (v - b[i]) ** 2, 0) / a.length);
}

/** Stretches where one vowel is held steadily, longest first: [{ from, to (s), f0, formants: [F1, F2] }]. */
export function findVowelSpans(samples, sampleRate) {
  const spans = [];
  let run = [];
  const close = () => {
    if (run.length > 1 && run[run.length - 1].time - run[0].time >= STEADY.seconds) {
      spans.push({ from: run[0].time, to: run[run.length - 1].time, f0: median(run.map((f) => f.f0)), formants: [0, 1].map((n) => median(run.map((f) => f.formants[n]))) });
    }
    run = [];
  };
  for (const frame of analyzeVoice(samples, sampleRate)) {
    const usable = frame.f0 > 0 && frame.strength >= STEADY.periodicity && frame.level >= STEADY.level && frame.formants.length >= 2;
    const previous = run[run.length - 1];
    if (previous && (!usable || frame.time - previous.time > STEADY.gap || [0, 1].some((n) => Math.abs(frame.formants[n] / previous.formants[n] - 1) > STEADY.change))) close();
    if (usable) run.push(frame);
  }
  close();
  return spans.sort((a, b) => b.to - b.from - (a.to - a.from));
}

// Measures of the voice source over a voiced stretch: soft or pressed, breathy, rough. Pure code; estimates for comparison only.
import { fft } from './spectrogram.js';
import { detectPitch, median } from './features.js';

const WINDOW = 4096, SHORTEST_WINDOW = 2048, HOP = 1024; // samples of the harmonic analysis; short vowels use a shorter window
const PITCH_WINDOW_SECONDS = 0.04;
const PERIOD_SEARCH = 0.2; // the next period may differ this much (relative) from the pitch of its window
const MAX_CORRELATION = 0.9999; // caps the harmonics-to-noise ratio of a perfectly periodic signal

/** Loudest spectrum level (power) within `width` Hz of `freq`. */
function harmonicPower(power, binHz, freq, width) {
  let best = 1e-20;
  for (let k = Math.max(1, Math.floor((freq - width) / binHz)); k <= Math.ceil((freq + width) / binHz) && k < power.length; k++) best = Math.max(best, power[k]);
  return best;
}

/** H1 - H2 (dB) of one window: high = soft, breathy voice; low or negative = pressed voice. */
function harmonicDifference(window, sampleRate, f0) {
  const re = new Float64Array(WINDOW), im = new Float64Array(WINDOW);
  for (let i = 0; i < window.length; i++) re[i] = window[i] * (0.5 - 0.5 * Math.cos(2 * Math.PI * i / (window.length - 1)));
  fft(re, im);
  const power = re.map((v, k) => v * v + im[k] * im[k]).subarray(0, WINDOW / 2), binHz = sampleRate / WINDOW;
  return 10 * Math.log10(harmonicPower(power, binHz, f0, f0 * 0.2) / harmonicPower(power, binHz, 2 * f0, f0 * 0.2));
}

/** Where the signal after `start` best repeats the period that begins there: { length (samples, fractional), score }. */
function periodAt(samples, start, expected) {
  const size = Math.round(expected), from = Math.floor(expected * (1 - PERIOD_SEARCH)), to = Math.ceil(expected * (1 + PERIOD_SEARCH));
  if (start + size + to + 1 >= samples.length) return null;
  const score = (lag) => {
    let xy = 0, xx = 0, yy = 0;
    for (let i = start; i < start + size; i++) { xy += samples[i] * samples[i + lag]; xx += samples[i] * samples[i]; yy += samples[i + lag] * samples[i + lag]; }
    return xy / Math.sqrt(xx * yy || 1);
  };
  let best = from, top = -1;
  for (let lag = from; lag <= to; lag++) { const value = score(lag); if (value > top) { top = value; best = lag; } }
  const before = score(best - 1), after = score(best + 1), curve = before - 2 * top + after;
  return { length: best + (curve < 0 ? 0.5 * (before - after) / curve : 0), score: top };
}

/** Mean change from one value to the next, relative to the mean value, in percent. */
function wobblePercent(values) {
  if (values.length < 3) return 0;
  let change = 0, sum = values[0];
  for (let i = 1; i < values.length; i++) { change += Math.abs(values[i] - values[i - 1]); sum += values[i]; }
  return 100 * (change / (values.length - 1)) / (sum / values.length);
}

/**
 * Source measures of a voiced stretch: { harmonicTilt (H1 - H2 in dB), harmonicsToNoise (dB), jitter (%), shimmer (%) }, or null if nothing is voiced.
 * Meant for one vowel: a gliding pitch or changing sounds raise jitter and shimmer.
 */
export function measureSource(samples, sampleRate) {
  const size = Math.round(PITCH_WINDOW_SECONDS * sampleRate);
  const tilts = [], ratios = [];
  const span = Math.max(SHORTEST_WINDOW, Math.min(WINDOW, samples.length));
  for (let start = 0; start + span <= samples.length; start += HOP) {
    const window = samples.subarray(start, start + span), { f0 } = detectPitch(window.subarray(0, size), sampleRate);
    if (f0) tilts.push(harmonicDifference(window, sampleRate, f0));
  }
  const periods = [], peaks = [];
  let at = 0, expected = 0, checkedUntil = 0;
  while (at < samples.length) {
    if (at >= checkedUntil) { // refresh the pitch estimate now and then
      const { f0 } = detectPitch(samples.subarray(at, at + size), sampleRate);
      expected = f0 ? sampleRate / f0 : 0;
      checkedUntil = at + size / 2;
    }
    const period = expected ? periodAt(samples, Math.round(at), expected) : null;
    if (!period) { at = Math.floor(checkedUntil) + 1; continue; }
    let low = 0, high = 0;
    for (let i = Math.round(at); i < Math.round(at + period.length); i++) { low = Math.min(low, samples[i]); high = Math.max(high, samples[i]); }
    periods.push(period.length); peaks.push(high - low);
    const r = Math.max(1e-4, Math.min(MAX_CORRELATION, period.score));
    ratios.push(10 * Math.log10(r / (1 - r)));
    at += period.length;
  }
  if (!periods.length || !tilts.length) return null;
  return { harmonicTilt: median(tilts), harmonicsToNoise: median(ratios), jitter: wobblePercent(periods), shimmer: wobblePercent(peaks) };
}

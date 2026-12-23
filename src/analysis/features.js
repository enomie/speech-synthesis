// Acoustic measures of a recording or a render: pitch and formants over time. Used to compare the synth with real voices.
// Pure code (no DOM, no audio context). Estimates for tuning by comparison, not calibrated measurements.

const PITCH_RANGE = [70, 900]; // Hz: from a deep growl to a scream
const VOICED_CORRELATION = 0.45; // autocorrelation peak above which a window counts as voiced
const WINDOW_SECONDS = 0.04, HOP_SECONDS = 0.01;
const SILENCE_DB = -35; // windows this far below the loudest one are skipped
const LPC_RATE = 11025; // formants are searched below half of this rate
const LPC_ORDER = 14;
const PRE_EMPHASIS = 0.9;
const MIN_FORMANT = 150, MAX_FORMANT_WIDTH = 500; // Hz: lower or wider roots shape the slope of the voice, they are not formants
const ROOT_TURNS = 80;

const rms = (x) => Math.sqrt(x.reduce((s, v) => s + v * v, 0) / Math.max(1, x.length));
export function median(values) {
  const s = values.slice().sort((a, b) => a - b);
  return s.length ? s[Math.floor(s.length / 2)] : 0;
}

/** Pitch of one window by normalised autocorrelation: { f0, strength } (f0 0 = not voiced). */
export function detectPitch(window, sampleRate) {
  const from = Math.floor(sampleRate / PITCH_RANGE[1]), to = Math.min(window.length - 2, Math.ceil(sampleRate / PITCH_RANGE[0]));
  const scores = new Float64Array(to + 2);
  for (let lag = from; lag <= to + 1; lag++) {
    let xy = 0, xx = 0, yy = 0;
    for (let i = 0; i + lag < window.length; i++) { xy += window[i] * window[i + lag]; xx += window[i] * window[i]; yy += window[i + lag] * window[i + lag]; }
    scores[lag] = xy / Math.sqrt(xx * yy || 1);
  }
  let best = 0;
  for (let lag = from + 1; lag <= to; lag++) best = Math.max(best, scores[lag]);
  if (best < VOICED_CORRELATION) return { f0: 0, strength: best };
  for (let lag = from + 1; lag <= to; lag++) { // the first strong peak: later ones are whole multiples of the period
    if (scores[lag] >= best * 0.9 && scores[lag] >= scores[lag - 1] && scores[lag] >= scores[lag + 1]) return { f0: sampleRate / lag, strength: scores[lag] };
  }
  return { f0: 0, strength: best };
}

function downsample(samples, sampleRate) {
  const step = sampleRate / LPC_RATE, out = new Float64Array(Math.floor(samples.length / step));
  for (let i = 0; i < out.length; i++) { // box average over one step as a simple anti-alias filter
    const a = Math.floor(i * step), b = Math.floor((i + 1) * step);
    let sum = 0;
    for (let j = a; j < b; j++) sum += samples[j];
    out[i] = sum / Math.max(1, b - a);
  }
  return out;
}

/** Linear prediction coefficients (autocorrelation method, Levinson-Durbin). */
export function lpc(window, order) {
  const r = new Float64Array(order + 1), a = new Float64Array(order + 1);
  for (let lag = 0; lag <= order; lag++) for (let i = 0; i + lag < window.length; i++) r[lag] += window[i] * window[i + lag];
  a[0] = 1;
  let error = r[0] || 1e-12;
  for (let i = 1; i <= order; i++) {
    let acc = r[i];
    for (let j = 1; j < i; j++) acc += a[j] * r[i - j];
    const k = -acc / error, previous = a.slice();
    for (let j = 1; j < i; j++) a[j] = previous[j] + k * previous[i - j];
    a[i] = k;
    error *= 1 - k * k;
  }
  return a;
}

/** Complex roots of the polynomial a[0] z^n + ... + a[n] with a[0] = 1 (Durand-Kerner iteration), as [re, im] pairs. */
function polynomialRoots(a) {
  const degree = a.length - 1;
  const roots = Array.from({ length: degree }, (_, i) => { const w = 2 * Math.PI * i / degree + 0.4; return [0.9 * Math.cos(w), 0.9 * Math.sin(w)]; });
  for (let turn = 0; turn < ROOT_TURNS; turn++) {
    let moved = 0;
    for (let i = 0; i < degree; i++) {
      const [x, y] = roots[i];
      let re = 1, im = 0; // value of the polynomial at this root estimate
      for (let k = 1; k <= degree; k++) [re, im] = [re * x - im * y + a[k], re * y + im * x];
      let dre = 1, dim = 0; // product of the distances to all other estimates
      for (let j = 0; j < degree; j++) if (j !== i) { const u = x - roots[j][0], v = y - roots[j][1]; [dre, dim] = [dre * u - dim * v, dre * v + dim * u]; }
      const size = dre * dre + dim * dim || 1e-30, stepRe = (re * dre + im * dim) / size, stepIm = (im * dre - re * dim) / size;
      roots[i] = [x - stepRe, y - stepIm];
      moved = Math.max(moved, Math.abs(stepRe) + Math.abs(stepIm));
    }
    if (moved < 1e-7) break;
  }
  return roots;
}

/** Resonances (Hz) of one window, lowest first: the narrow enough roots of its linear prediction. Unlike peaks of the envelope, roots keep two close formants apart. */
function findResonances(window) {
  const n = window.length, shaped = new Float64Array(n);
  for (let i = 1; i < n; i++) shaped[i] = (window[i] - PRE_EMPHASIS * window[i - 1]) * (0.54 - 0.46 * Math.cos(2 * Math.PI * i / (n - 1)));
  return polynomialRoots(lpc(shaped, LPC_ORDER))
    .filter(([, im]) => im > 0)
    .map(([re, im]) => ({ freq: Math.atan2(im, re) * LPC_RATE / (2 * Math.PI), width: -Math.log(Math.hypot(re, im)) * LPC_RATE / Math.PI }))
    .filter((r) => r.freq > MIN_FORMANT && r.width < MAX_FORMANT_WIDTH)
    .map((r) => r.freq)
    .sort((a, b) => a - b);
}

/** Pitch and formants over time: [{ time, level (dB below the loudest window), f0, strength, formants }] for every window that is not silent. */
export function analyzeVoice(samples, sampleRate) {
  const size = Math.round(WINDOW_SECONDS * sampleRate), hop = Math.round(HOP_SECONDS * sampleRate), low = downsample(samples, sampleRate);
  const lowSize = Math.round(0.025 * LPC_RATE), windows = [];
  for (let start = 0; start + size <= samples.length; start += hop) windows.push({ start, loud: rms(samples.subarray(start, start + size)) });
  const top = Math.max(1e-9, ...windows.map((w) => w.loud));
  return windows.map(({ start, loud }) => ({ start, level: 20 * Math.log10((loud || 1e-9) / top) }))
    .filter((w) => w.level > SILENCE_DB)
    .map(({ start, level }) => {
      const time = (start + size / 2) / sampleRate, at = Math.max(0, Math.min(low.length - lowSize, Math.round(time * LPC_RATE - lowSize / 2)));
      const { f0, strength } = detectPitch(samples.subarray(start, start + size), sampleRate);
      return { time, level, f0, strength, formants: findResonances(low.subarray(at, at + lowSize)).slice(0, 4) };
    });
}

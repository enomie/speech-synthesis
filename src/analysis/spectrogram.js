// Spectrogram analysis: samples -> columns of power per frequency bin, plus per-sound summaries (centroid, peak, band levels).
// Pure code (no DOM, no audio context): used by the playground panel and by tests. All numbers are for listening aids, not calibrated measurements.
export const SPECTROGRAM = { size: 512, hop: 128 }; // window length and step in samples
export const BAND_EDGES = [0, 500, 1000, 2000, 3000, 4000, 6000, 8000, 10000]; // Hz: the bands of the summary table
const FLOOR_DB = -120;

/** In-place radix-2 FFT of `re`/`im` (length a power of two). */
export function fft(re, im) {
  const n = re.length;
  for (let i = 1, j = 0; i < n; i++) {
    let bit = n >> 1;
    for (; j & bit; bit >>= 1) j ^= bit;
    j ^= bit;
    if (i < j) { [re[i], re[j]] = [re[j], re[i]]; [im[i], im[j]] = [im[j], im[i]]; }
  }
  for (let len = 2; len <= n; len <<= 1) {
    const angle = -2 * Math.PI / len, wr = Math.cos(angle), wi = Math.sin(angle);
    for (let i = 0; i < n; i += len) {
      let cr = 1, ci = 0;
      for (let k = 0; k < len / 2; k++) {
        const a = i + k, b = a + len / 2, tr = re[b] * cr - im[b] * ci, ti = re[b] * ci + im[b] * cr;
        re[b] = re[a] - tr; im[b] = im[a] - ti; re[a] += tr; im[a] += ti;
        const next = cr * wr - ci * wi; ci = cr * wi + ci * wr; cr = next;
      }
    }
  }
}

/** Power spectrogram: { columns: Float32Array[] (power per bin), binHz, columnSeconds, sampleRate, peak }. Hann window. */
export function computeSpectrogram(samples, sampleRate, { size = SPECTROGRAM.size, hop = SPECTROGRAM.hop } = {}) {
  const window = new Float32Array(size), columns = [], re = new Float32Array(size), im = new Float32Array(size);
  for (let i = 0; i < size; i++) window[i] = 0.5 - 0.5 * Math.cos(2 * Math.PI * i / (size - 1));
  let peak = 0;
  for (let start = 0; start + size <= samples.length; start += hop) {
    for (let i = 0; i < size; i++) { re[i] = samples[start + i] * window[i]; im[i] = 0; }
    fft(re, im);
    const power = new Float32Array(size / 2);
    for (let k = 0; k < size / 2; k++) { power[k] = (re[k] * re[k] + im[k] * im[k]) / (size * size); if (power[k] > peak) peak = power[k]; }
    columns.push(power);
  }
  return { columns, binHz: sampleRate / size, columnSeconds: hop / sampleRate, windowSeconds: size / sampleRate, sampleRate, peak };
}

const toDb = (power, reference) => (power > 0 ? Math.max(FLOOR_DB, 10 * Math.log10(power / reference)) : FLOOR_DB);

/** Summary of the time span t0..t1 (s): average spectrum -> loudness (dB below the loudest spot of the whole utterance), centroid and peak (Hz), level per band (dB, same reference). */
export function summarizeSpan(spectrogram, t0, t1) {
  const { columns, binHz, columnSeconds, windowSeconds, peak } = spectrogram;
  const first = Math.max(0, Math.round((t0 - windowSeconds / 2) / columnSeconds)), last = Math.min(columns.length - 1, Math.round((t1 - windowSeconds / 2) / columnSeconds));
  if (!columns.length || last < first) return null;
  const bins = columns[0].length, mean = new Float64Array(bins);
  for (let c = first; c <= last; c++) for (let k = 0; k < bins; k++) mean[k] += columns[c][k] / (last - first + 1);
  let total = 0, weighted = 0, top = 1;
  for (let k = 1; k < bins; k++) { total += mean[k]; weighted += mean[k] * k * binHz; if (mean[k] > mean[top]) top = k; }
  const reference = peak || 1;
  const bands = BAND_EDGES.slice(0, -1).map((from, n) => {
    let sum = 0;
    for (let k = Math.ceil(from / binHz); k < Math.min(bins, Math.ceil(BAND_EDGES[n + 1] / binHz)); k++) sum += mean[k];
    return { from, to: BAND_EDGES[n + 1], db: Math.round(toDb(sum, reference)) };
  });
  return { centroid: total > 0 ? Math.round(weighted / total) : 0, peak: Math.round(top * binHz), level: Math.round(toDb(total, reference)), bands };
}

/** One summary per sound: the middle 60% of each phone (its edges blend into the neighbours). `phones` have symbol and duration, `starts` are in seconds. */
export function summarizePhones(spectrogram, phones, starts) {
  return phones.map((phone, i) => {
    const t0 = starts[i] + phone.duration * 0.2, t1 = starts[i] + phone.duration * 0.8;
    return { symbol: phone.symbol, kind: phone.kind, start: +starts[i].toFixed(3), end: +(starts[i] + phone.duration).toFixed(3), ...(phone.kind === 'pause' ? {} : summarizeSpan(spectrogram, t0, t1)) };
  });
}

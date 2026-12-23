// Compares recordings with the synth: prints measures and writes a picture with the spectrograms stacked.
// Usage: node scripts/compare-spectrogram.mjs <out.png> <item> [item...]
// Items as in audio-items.mjs. Needs ffmpeg for the PNG.
import { execFileSync } from 'node:child_process';
import { loadItem, RATE } from './audio-items.mjs';
import { computeSpectrogram, summarizeSpan } from '../src/analysis/spectrogram.js';
import { analyzeVoice, median } from '../src/analysis/features.js';

const TOP_HZ = 8000, DYNAMIC_DB = 60, SECONDS_WIDE = 2.5, PIXELS_PER_SECOND = 400, PANEL_HEIGHT = 240;

const [outFile, ...items] = process.argv.slice(2);
if (!items.length) { console.error('usage: node scripts/compare-spectrogram.mjs <out.png> <item> [item...]'); process.exit(1); }
const width = SECONDS_WIDE * PIXELS_PER_SECOND, image = Buffer.alloc(width * PANEL_HEIGHT * items.length * 3);

items.forEach((item, panel) => {
  const samples = loadItem(item), spectrogram = computeSpectrogram(samples, RATE, { size: 1024, hop: Math.round(RATE / PIXELS_PER_SECOND) });
  const { columns, binHz, peak } = spectrogram;
  for (let x = 0; x < Math.min(width, columns.length); x++) {
    for (let y = 0; y < PANEL_HEIGHT; y++) {
      const k = Math.round((1 - y / PANEL_HEIGHT) * TOP_HZ / binHz), v = Math.max(0, 1 + 10 * Math.log10((columns[x][k] || 1e-20) / peak) / DYNAMIC_DB);
      const at = ((panel * PANEL_HEIGHT + y) * width + x) * 3;
      image[at] = 255 * Math.min(1, v * 2); image[at + 1] = 255 * Math.max(0, v * 2 - 1); image[at + 2] = 255 * Math.max(0, 0.5 - Math.abs(v - 0.35));
    }
  }
  for (let x = 0; x < width; x++) image.fill(255, (panel * PANEL_HEIGHT * width + x) * 3, (panel * PANEL_HEIGHT * width + x) * 3 + 3);

  const frames = analyzeVoice(samples, RATE), voiced = frames.filter((f) => f.f0 > 0);
  const whole = summarizeSpan(spectrogram, 0, samples.length / RATE);
  const formant = (n) => Math.round(median(voiced.filter((f) => f.level > -12 && f.formants[n]).map((f) => f.formants[n])));
  const contour = [0, 0.2, 0.4, 0.6, 0.8, 1].map((u) => Math.round(voiced[Math.round(u * (voiced.length - 1))]?.f0 || 0));
  const bend = []; // pitch change from window to window: how lively the voice is
  for (let i = 1; i < voiced.length; i++) if (voiced[i].time - voiced[i - 1].time < 0.02) bend.push(Math.abs(voiced[i].f0 / voiced[i - 1].f0 - 1));
  console.log(`[${panel + 1}] ${item}
  seconds ${(samples.length / RATE).toFixed(2)}  voiced ${Math.round(100 * voiced.length / Math.max(1, frames.length))}%  periodicity ${median(voiced.map((f) => f.strength)).toFixed(2)}
  f0 median ${Math.round(median(voiced.map((f) => f.f0)))}  contour ${contour.join(' ')}  step ${(100 * median(bend)).toFixed(1)}%
  formants ${[0, 1, 2, 3].map(formant).join(' ')}  centroid ${whole.centroid}
  bands dB ${whole.bands.map((b) => `${b.from / 1000}k:${b.db - whole.level}`).join(' ')}`);
});

execFileSync('ffmpeg', ['-v', 'error', '-y', '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-s', `${width}x${PANEL_HEIGHT * items.length}`, '-i', '-', outFile], { input: image });
console.log('wrote', outFile);

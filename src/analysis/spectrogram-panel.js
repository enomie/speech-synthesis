// Playground panel for the spectrogram: draws the picture, fills a text table of the same numbers, and exposes `window.spectrogramPanel`
// so a script (or an assistant using the browser) can run an analysis and read the result as data instead of looking at the picture.
import { computeSpectrogram, summarizePhones, BAND_EDGES } from './spectrogram.js';

const SAMPLE_RATE = 44100;
const MAX_FREQUENCY = 10000; // Hz shown at the top of the picture
const DYNAMIC_RANGE = 70; // dB below the loudest spot that are still drawn
const COLUMN_WIDTH = 2; // screen pixels per column: the picture keeps its size and scrolls, it is not squeezed
const AXIS_STEP = 2000; // Hz between frequency labels

function seededRandom() { let seed = 11; return () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; }; } // same text, same picture

/** Heat colour of a level 0..1 (dark, blue, red, yellow, white). */
function heat(v) {
  const stops = [[0, 0, 0], [20, 10, 90], [190, 30, 60], [250, 200, 40], [255, 255, 230]], x = Math.max(0, Math.min(1, v)) * (stops.length - 1), i = Math.min(stops.length - 2, Math.floor(x)), f = x - i;
  return stops[i].map((c, n) => Math.round(c + (stops[i + 1][n] - c) * f));
}

export function drawSpectrogram(canvas, spectrogram, rows) {
  const { columns, binHz, columnSeconds, peak } = spectrogram, rowsHigh = Math.floor(MAX_FREQUENCY / binHz), context = canvas.getContext('2d');
  canvas.width = Math.max(1, columns.length); canvas.height = rowsHigh; canvas.style.width = `${canvas.width * COLUMN_WIDTH}px`;
  const image = context.createImageData(canvas.width, canvas.height);
  columns.forEach((power, x) => {
    for (let k = 0; k < rowsHigh; k++) {
      const db = power[k] > 0 ? 10 * Math.log10(power[k] / peak) : -DYNAMIC_RANGE, [r, g, b] = heat(1 + db / DYNAMIC_RANGE), at = ((rowsHigh - 1 - k) * canvas.width + x) * 4;
      image.data[at] = r; image.data[at + 1] = g; image.data[at + 2] = b; image.data[at + 3] = 255;
    }
  });
  context.putImageData(image, 0, 0);
  context.font = '10px system-ui'; context.fillStyle = '#fff'; context.strokeStyle = 'rgba(255,255,255,.35)';
  for (let f = AXIS_STEP; f < MAX_FREQUENCY; f += AXIS_STEP) { const y = rowsHigh - f / binHz; context.beginPath(); context.moveTo(0, y); context.lineTo(canvas.width, y); context.stroke(); context.fillText(f / 1000 + ' kHz', 2, y - 2); }
  for (const row of rows) { // phone boundaries and labels along the top
    const x = row.start / columnSeconds; context.beginPath(); context.moveTo(x, 0); context.lineTo(x, 14); context.stroke(); context.fillText(row.symbol === 'pause' ? '' : row.symbol, x + 2, 11);
  }
}

const cell = (text) => { const td = document.createElement('td'); td.textContent = text; return td; };

/** Wires the panel: `render(text)` returns { samples, phones, starts } (voice.render with the current settings). */
export function createSpectrogramPanel({ render, root = document }) {
  const $ = (id) => root.getElementById(id);
  function analyze(text) {
    const rendered = render(text, SAMPLE_RATE, seededRandom());
    if (!rendered) return null;
    const spectrogram = computeSpectrogram(rendered.samples, SAMPLE_RATE), rows = summarizePhones(spectrogram, rendered.phones, rendered.starts);
    drawSpectrogram($('spectrogram-canvas'), spectrogram, rows);
    const body = $('spectrogram-rows'); body.replaceChildren();
    for (const row of rows) {
      if (row.kind === 'pause') continue;
      const tr = document.createElement('tr');
      tr.append(cell(row.symbol), cell(row.start.toFixed(2)), cell(row.end.toFixed(2)), cell(row.level), cell(row.centroid), cell(row.peak), cell(row.bands.map((b) => b.db).join(' ')));
      body.append(tr);
    }
    $('spectrogram-text').textContent = text;
    const result = { text, seconds: +(rendered.samples.length / SAMPLE_RATE).toFixed(3), bandEdges: BAND_EDGES, phones: rows.filter((r) => r.kind !== 'pause') };
    $('spectrogram-json').textContent = JSON.stringify(result);
    panel.last = result;
    return result;
  }
  const panel = { analyze, last: null };
  globalThis.spectrogramPanel = panel;
  return panel;
}

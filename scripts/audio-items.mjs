// Shared by the comparison scripts: turns an item into samples.
// An item is a WAV file (16 bit mono, optionally "file.wav@from-to" in seconds) or "say:<text>:<male|female>[:pitchScale[:intensity]]".
import { readFileSync } from 'node:fs';
import { createVoice } from '../src/engine/voice.js';

export const RATE = 44100;

function readWav(path) {
  const bytes = readFileSync(path);
  let at = 12;
  while (bytes.toString('ascii', at, at + 4) !== 'data') at += 8 + bytes.readUInt32LE(at + 4);
  const count = Math.min(bytes.readUInt32LE(at + 4), bytes.length - at - 8) >> 1, out = new Float32Array(count);
  for (let i = 0; i < count; i++) out[i] = bytes.readInt16LE(at + 8 + i * 2) / 32768;
  return out;
}
function seededRandom() { let seed = 11; return () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; }; }

export function loadItem(item) {
  if (item.startsWith('say:')) {
    const [, text, gender, pitch = '1', intensity = '1'] = item.split(':');
    return createVoice({}).render(text, gender, Number(intensity), Number(pitch), RATE, seededRandom()).samples;
  }
  const [path, span] = item.split('@'), samples = readWav(path);
  if (!span) return samples;
  const [from, to] = span.split('-').map(Number);
  return samples.subarray(Math.floor(from * RATE), Math.floor(to * RATE));
}

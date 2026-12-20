// Renders a text with the voice to a WAV file (no browser needed): node scripts/render-wav.mjs "autsch!" out.wav [male|female] [pitchScale]
import { writeFileSync } from 'node:fs';
import { createVoice } from '../src/engine/voice.js';

const [text, file = 'voice.wav', gender = 'male', pitchScale = '1'] = process.argv.slice(2);
if (!text) { console.error('usage: node scripts/render-wav.mjs "<text>" [file.wav] [male|female] [pitchScale]'); process.exit(1); }
const sampleRate = 44100;
let seed = 12345;
const random = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; }; // repeatable noise
const rendered = createVoice({}).render(text, gender, 1, Number(pitchScale), sampleRate, random);
if (!rendered) { console.error('nothing to say'); process.exit(1); }
const { samples } = rendered, bytes = Buffer.alloc(44 + samples.length * 2);
bytes.write('RIFF', 0); bytes.writeUInt32LE(36 + samples.length * 2, 4); bytes.write('WAVEfmt ', 8); bytes.writeUInt32LE(16, 16);
bytes.writeUInt16LE(1, 20); bytes.writeUInt16LE(1, 22); bytes.writeUInt32LE(sampleRate, 24); bytes.writeUInt32LE(sampleRate * 2, 28);
bytes.writeUInt16LE(2, 32); bytes.writeUInt16LE(16, 34); bytes.write('data', 36); bytes.writeUInt32LE(samples.length * 2, 40);
samples.forEach((v, i) => bytes.writeInt16LE(Math.round(Math.max(-1, Math.min(1, v)) * 32767), 44 + i * 2));
writeFileSync(file, bytes);
let peak = 0, sum = 0;
for (const v of samples) { peak = Math.max(peak, Math.abs(v)); sum += v * v; }
console.log(`${file}: ${(samples.length / sampleRate).toFixed(2)} s, peak ${peak.toFixed(3)}, rms ${Math.sqrt(sum / samples.length).toFixed(3)}`);

import { describe, it, expect } from 'vitest';
import { computeSpectrogram, summarizeSpan, summarizePhones } from './spectrogram.js';
import { createVoice } from '../engine/voice.js';

const SAMPLE_RATE = 44100;
const seeded = () => { let seed = 3; return () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; }; };

describe('spectrogram', () => {
  it('finds the frequency of a sine', () => {
    const samples = Float32Array.from({ length: 8000 }, (_, i) => Math.sin(2 * Math.PI * 2000 * i / SAMPLE_RATE));
    const summary = summarizeSpan(computeSpectrogram(samples, SAMPLE_RATE), 0.02, 0.15);
    expect(Math.abs(summary.peak - 2000)).toBeLessThan(120);
    expect(Math.abs(summary.centroid - 2000)).toBeLessThan(300);
  });
  it('puts s higher than sh and both far above a vowel', () => {
    const voice = createVoice({});
    const summary = (text, symbol) => {
      const { samples, phones, starts } = voice.render(text, 'male', 1, 1, SAMPLE_RATE, seeded());
      return summarizePhones(computeSpectrogram(samples, SAMPLE_RATE), phones, starts).find((p) => p.symbol === symbol);
    };
    const s = summary('aasaa', 's'), sh = summary('aashaa', 'sh'), vowel = summary('aasaa', 'a');
    expect(s.centroid).toBeGreaterThan(sh.centroid);
    expect(sh.centroid).toBeGreaterThan(vowel.centroid * 2);
  });
  it('reports pauses without a spectrum', () => {
    const { samples, phones, starts } = createVoice({}).render('aa aa', 'male', 1, 1, SAMPLE_RATE, seeded());
    const rows = summarizePhones(computeSpectrogram(samples, SAMPLE_RATE), phones, starts);
    expect(rows.some((r) => r.kind === 'pause' && r.centroid === undefined)).toBe(true);
  });
});

import { describe, it, expect } from 'vitest';
import { measureSource } from './source-measures.js';

const RATE = 44100;
function seeded() { let seed = 5; return () => (seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296; }

/** Two harmonics with a known level difference, plus noise; `jitter` and `shimmer` vary every period. */
function tone({ f0 = 150, secondDb = -6, noise = 0, jitter = 0, shimmer = 0 } = {}) {
  const random = seeded(), out = new Float32Array(RATE / 2), second = 10 ** (secondDb / 20);
  let phase = 0, wobble = 1, loud = 1;
  for (let i = 0; i < out.length; i++) {
    phase += f0 * wobble / RATE;
    if (phase >= 1) { phase -= 1; wobble = 1 + jitter * (random() * 2 - 1); loud = 1 + shimmer * (random() * 2 - 1); }
    out[i] = 0.4 * loud * (Math.sin(2 * Math.PI * phase) + second * Math.sin(4 * Math.PI * phase)) + noise * (random() * 2 - 1);
  }
  return out;
}

describe('voice source measures', () => {
  it('reads the level difference of the first two harmonics', () => {
    expect(measureSource(tone({ secondDb: -6 }), RATE).harmonicTilt).toBeCloseTo(6, 0);
    expect(measureSource(tone({ secondDb: 4 }), RATE).harmonicTilt).toBeCloseTo(-4, 0);
  });
  it('rates a noisy voice lower in harmonics-to-noise', () => {
    expect(measureSource(tone({ noise: 0.05 }), RATE).harmonicsToNoise).toBeLessThan(measureSource(tone(), RATE).harmonicsToNoise - 6);
  });
  it('finds period and loudness wobble', () => {
    const calm = measureSource(tone(), RATE), rough = measureSource(tone({ jitter: 0.04, shimmer: 0.2 }), RATE);
    expect(calm.jitter).toBeLessThan(0.3);
    expect(calm.shimmer).toBeLessThan(1);
    expect(rough.jitter).toBeGreaterThan(1.2);
    expect(rough.shimmer).toBeGreaterThan(5);
  });
  it('also measures a vowel as short as in a spoken word', () => {
    expect(measureSource(tone().subarray(0, RATE * 0.08), RATE)?.harmonicTilt).toBeCloseTo(6, 0);
  });
});

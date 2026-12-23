import { describe, it, expect } from 'vitest';
import { measureTimbre, timbreDistance, findVowelSpans } from './timbre.js';
import { createVoice } from '../engine/voice.js';

const RATE = 44100;
function say(text) {
  let seed = 11;
  return createVoice({}).render(text, 'male', 1, 1, RATE, () => (seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296).samples;
}

describe('timbre', () => {
  const a = say('aaaa');
  it('does not depend on loudness', () => {
    expect(timbreDistance(measureTimbre(a, RATE), measureTimbre(a.map((v) => v * 0.3), RATE))).toBeLessThan(0.1);
  });
  it('is further between different vowels than within one', () => {
    const same = timbreDistance(measureTimbre(a.subarray(0, RATE / 4), RATE), measureTimbre(a.subarray(RATE / 8, (RATE * 3) / 8), RATE));
    expect(timbreDistance(measureTimbre(a, RATE), measureTimbre(say('iiii'), RATE))).toBeGreaterThan(same * 3);
  });
  it('finds the steady vowel in a word', () => {
    const spans = findVowelSpans(say('aaaa'), RATE);
    expect(spans.length).toBeGreaterThan(0);
    expect(spans[0].to - spans[0].from).toBeGreaterThan(0.08);
  });
});

import { describe, it, expect } from 'vitest';
import { analyzeVoice, median } from './features.js';
import { createFrames } from '../engine/synth/frames.js';
import { renderFrames } from '../engine/synth/render-frames.js';
import { createVoice } from '../engine/voice.js';

const RATE = 44100;
const VOWELS = { a: [800, 1200, 2500], e: [530, 1850, 2600], i: [300, 2200, 3100], o: [450, 900, 2300], u: [380, 900, 1800] };
// Known limits: with a high voice F1 of i falls between harmonics, and the very weak F2 of a male clear u is not found.
const TOLERANCE = [0.15, 0.08, 0.08]; // relative error allowed for F1, F2, F3

/** A steady vowel with known formants from the synth core: the ground truth of the measurement. */
function steadyVowel(f0, formants) {
  const frames = createFrames(120);
  frames.f0.fill(f0); frames.av.fill(1);
  frames.f1.fill(formants[0]); frames.f2.fill(formants[1]); frames.f3.fill(formants[2]);
  let seed = 11;
  return renderFrames(frames, RATE, { random: () => (seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296 });
}

describe('formant measurement', () => {
  for (const f0 of [110, 200]) for (const [name, truth] of Object.entries(VOWELS)) {
    const check = name === 'i' && f0 === 200 ? it.fails : it;
    check(`finds the formants of ${name} at ${f0} Hz`, () => {
      const voiced = analyzeVoice(steadyVowel(f0, truth), RATE).filter((frame) => frame.f0 > 0);
      truth.forEach((expected, n) => {
        const measured = median(voiced.filter((frame) => frame.formants[n]).map((frame) => frame.formants[n]));
        expect(Math.abs(measured / expected - 1), `F${n + 1} ${Math.round(measured)} instead of ${expected}`).toBeLessThan(TOLERANCE[n]);
      });
    });
  }
});

describe('formant measurement of the clear voice', () => {
  // o and u: F1 and F2 sit close together and F2 is weak, the hard case
  for (const gender of ['male', 'female']) for (const text of ['aaaa', 'oooo', 'uuuu']) {
    const check = gender === 'male' && text === 'uuuu' ? it.fails : it;
    check(`finds F1 and F2 of ${gender} ${text}`, () => {
      let seed = 11;
      const { samples, frames } = createVoice({}).render(text, gender, 1, 1, RATE, () => (seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296);
      const sounding = [...frames.av.keys()].filter((i) => frames.av[i] > 0.5);
      const voiced = analyzeVoice(samples, RATE).filter((frame) => frame.f0 > 0 && frame.level > -12);
      [0, 1].forEach((n) => {
        const expected = median(sounding.map((i) => frames.clearFreq[n][i]));
        const measured = median(voiced.filter((frame) => frame.formants[n]).map((frame) => frame.formants[n]));
        expect(Math.abs(measured / expected - 1), `F${n + 1} ${Math.round(measured)} instead of ${Math.round(expected)}`).toBeLessThan(0.2);
      });
    });
  }
});

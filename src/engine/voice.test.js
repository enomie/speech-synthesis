import { describe, it, expect } from 'vitest';
import { createVoice, reverbMix, declination, pitchTrack, glottalAmplitudes, formantScale } from './voice.js';
import * as D from './voice-data.js';

const voice = createVoice({});

describe('voice phrases', () => {
  it('has 20 distinct phrases that all turn into phones', () => {
    expect(voice.PHRASES).toHaveLength(20);
    expect(new Set(voice.PHRASES.map((p) => p[0])).size).toBe(20);
    for (const [text] of voice.PHRASES) {
      const phones = voice.phones(text);
      expect(phones.some((p) => p.kind !== 'pause')).toBe(true);
      expect(phones.every((p) => isFinite(p.duration) && p.duration > 0)).toBe(true);
    }
  });

  it('offers at least two phrases for every impact strength', () => {
    for (let i = 0; i <= 20; i++) {
      const k = i / 20;
      expect(voice.PHRASES.filter((p) => k >= p[1] && k <= p[2]).length).toBeGreaterThanOrEqual(2);
    }
  });

  it('makes jump and splat grunts speakable', () => {
    for (const t of [...voice.JUMP_GRUNTS, ...voice.SPLAT_GRUNTS]) {
      expect(voice.phones(t).some((p) => p.kind !== 'pause')).toBe(true);
    }
  });

  it('stresses a word followed by "!"', () => {
    const voiced = (list) => list.filter((p) => p.voiced);
    const plain = voiced(voice.phones('help')), bang = voiced(voice.phones('help!'));
    const a = plain[plain.length - 1], b = bang[bang.length - 1];
    expect(b.intensity).toBeGreaterThan(a.intensity);
    expect(b.duration).toBeGreaterThan(a.duration);
  });
});

describe('sentence melody', () => {
  const last = (t) => { const v = voice.phones(t).filter((p) => p.voiced); return v[v.length - 1]; };
  it('lifts the end of a question', () => {
    expect(last('help?').pitchDrop).toBeLessThan(0);
    expect(last('help?').pitchOffset).toBeGreaterThan(last('help').pitchOffset);
  });
  it('lets a statement settle: softer and falling more', () => {
    expect(last('help.').intensity).toBeLessThan(last('help').intensity);
    expect(last('help.').pitchDrop).toBeGreaterThan(last('help').pitchDrop);
  });
});

describe('pitch melody', () => {
  it('falls slowly over a clause, less in a short one and not much in a question', () => {
    expect(declination(0, '.', 2)).toBe(1);
    expect(declination(1, '.', 2)).toBeLessThan(declination(0.5, '.', 2));
    expect(declination(1, '.', 0.3)).toBeGreaterThan(declination(1, '.', 2));
    expect(declination(1, '?', 2)).toBeGreaterThan(declination(1, '.', 2));
  });
  it('glides exponentially from start to end and wobbles only inside', () => {
    const pts = pitchTrack(200, 100, 0.2, 0.025, 0.004, () => 1);
    expect(pts[0]).toEqual([0, 200]);
    expect(pts[pts.length - 1][1]).toBeCloseTo(100, 6);
    expect(pts.length).toBe(9);
    const mid = pts[4][1];
    expect(mid).toBeGreaterThan(141 * 0.995);
    expect(mid).toBeLessThan(141.5 * 1.005);
    const flat = pitchTrack(150, 150, 0.01, 0.025, 0.004, Math.random);
    expect(flat).toHaveLength(2);
  });
});

describe('umlauts', () => {
  const symbols = (text) => voice.phones(text).filter((p) => p.kind !== 'pause').map((p) => p.symbol);
  it('plays ä, ö and ü as single vowels, not as glides', () => {
    expect(symbols('müde')).toEqual(['m', 'ü', 'd', 'e']);
    expect(symbols('Shöön')[1]).toBe('ö');
    expect(symbols('bääre')[1]).toBe('ä');
    for (const text of ['ä', 'ö', 'ü']) expect(voice.phones(text)[0].kind).toBe('vowel');
  });
  it('gives each umlaut its own formants between its neighbours', () => {
    const f = (l) => voice.phones(l)[0].formants;
    expect(f('ü')[1]).toBeGreaterThan(f('u')[1]);
    expect(f('ü')[1]).toBeLessThan(f('i')[1]);
    expect(f('ö')[1]).toBeGreaterThan(f('o')[1]);
    expect(f('ä')[0]).toBeGreaterThan(f('e')[0]);
  });
  it('holds repeated umlauts', () => {
    expect(voice.phones('üü')).toHaveLength(1);
  });
  it('still strips other accents', () => {
    expect(symbols('café')).toEqual(symbols('cafe'));
  });
});

describe('one letter, one sound', () => {
  const symbols = (text) => voice.phones(text).filter((p) => p.kind !== 'pause').map((p) => p.symbol);
  it('has no sounds for c, q, x and y', () => {
    for (const k of ['c', 'q', 'x']) expect(D.CONSONANT_LIBRARY[k]).toBeUndefined();
    expect(D.VOWEL_LIBRARY.y).toBeUndefined();
  });
  it('reads c, x and y by their sound when spelled plainly', () => {
    expect(symbols('cat')[0]).toBe('k');
    expect(symbols('city')[0]).toBe('s');
    expect(symbols('taxi')).toEqual(['t', 'a', 'ks', 'i']);
    expect(symbols('yes')[0]).toBe('j');
    expect(symbols('ja')).toEqual(['j', 'a']);
  });
  it('lets ai, ei and oi glide from different vowels', () => {
    const from = (t) => voice.phones(t)[0];
    expect(from('ei').formants).toEqual(D.VOWEL_LIBRARY.e.formants);
    expect(from('ei').targetFormants).toEqual(D.VOWEL_LIBRARY.i.formants);
    expect(from('ai').formants).toEqual(D.VOWEL_LIBRARY.a.formants);
    expect(from('oi').formants).toEqual(D.VOWEL_LIBRARY.o.formants);
  });
});

describe('r after a vowel', () => {
  const r = (text) => voice.phones(text).find((p) => p.symbol === 'r');
  it('glides in from the vowel towards a low third formant', () => {
    const p = r('mor');
    expect(p.formants).toEqual(D.VOWEL_LIBRARY.o.formants);
    expect(p.targetFormants[2]).toBeLessThan(2000);
  });
  it('holds a final r longer than a medial one', () => {
    expect(r('mor').duration).toBeGreaterThan(r('mora').duration);
  });
  it('leaves an r before a vowel alone', () => {
    expect(r('ra').targetFormants).toBeNull();
  });
});

describe('voice source and size', () => {
  it('lets harmonics fall faster with a bigger tilt', () => {
    const saw = glottalAmplitudes(10, 1), soft = glottalAmplitudes(10, 1.6);
    expect(saw[0]).toBe(0);
    expect(saw[1]).toBe(1);
    expect(soft[5] / soft[1]).toBeLessThan(saw[5] / saw[1]);
    expect(soft[10]).toBeLessThan(soft[5]);
  });
  it('scales formants with the tract and a deeper voice, and not at size 0', () => {
    expect(formantScale(1.12, 1, 1)).toBeGreaterThan(formantScale(1, 1, 1));
    expect(formantScale(1, 0.7, 1)).toBeLessThan(1);
    expect(formantScale(1, 1.4, 1)).toBeGreaterThan(1);
    expect(formantScale(1.12, 0.7, 0)).toBe(1);
    expect(formantScale(1, 0.01, 1)).toBeGreaterThanOrEqual(0.7);
  });
});

describe('voice profile', () => {
  it('gives the female voice higher pitch and formants', () => {
    const male = voice.profile('male', 'a'), female = voice.profile('female', 'a');
    expect(female.pitch).toBeGreaterThan(male.pitch);
    for (let i = 0; i < 3; i++) expect(female.formants[i]).toBeGreaterThan(male.formants[i]);
  });
});

describe('reverbMix', () => {
  it('stays tiny and grows with a deeper voice', () => {
    const sum = (m) => m[0] + m[1] + m[2];
    let previous = 0;
    for (let pitch = 240; pitch >= 90; pitch -= 10) {
      const wet = sum(reverbMix(pitch));
      expect(wet).toBeGreaterThanOrEqual(0.06 - 1e-9);
      expect(wet).toBeLessThanOrEqual(0.14 + 1e-9);
      expect(wet).toBeGreaterThanOrEqual(previous - 1e-9);
      previous = wet;
    }
  });
});

describe('say without audio', () => {
  it('returns false when no audio context exists', () => {
    expect(voice.say('ouch!', 'male', 1, 1)).toBe(false);
    expect(voice.impact(0.5, 'male', 1)).toBe(false);
  });
});

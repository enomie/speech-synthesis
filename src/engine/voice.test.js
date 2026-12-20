import { describe, it, expect } from 'vitest';
import { createVoice, reverbMix, declination, pitchTrack } from './voice.js';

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

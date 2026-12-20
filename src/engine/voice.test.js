import { describe, it, expect } from 'vitest';
import { createVoice, reverbMix, declination, formantScale } from './voice.js';
import { renderFrames, createFrames, glottalPulse, FRAME_SECONDS } from './synth-core.js';
import * as D from './voice-data.js';
import { LANGUAGES } from '../vocabulary.js';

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

describe('formant scale', () => {
  it('scales formants with the tract and a deeper voice, and not at size 0', () => {
    expect(formantScale(1.12, 1, 1)).toBeGreaterThan(formantScale(1, 1, 1));
    expect(formantScale(1, 0.7, 1)).toBeLessThan(1);
    expect(formantScale(1, 1.4, 1)).toBeGreaterThan(1);
    expect(formantScale(1.12, 0.7, 0)).toBe(1);
    expect(formantScale(1, 0.01, 1)).toBeGreaterThanOrEqual(0.7);
  });
});

describe('synth core', () => {
  const seeded = () => { let seed = 7; return () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; }; };
  const steady = (count) => { const f = createFrames(count); f.f0.fill(120); f.av.fill(1); f.f1.fill(800); f.f2.fill(1200); f.f3.fill(2500); return f; };
  it('closes the glottal pulse: its derivative has no net area', () => {
    let sum = 0;
    for (let i = 0; i < 4000; i++) sum += glottalPulse(i / 4000);
    expect(Math.abs(sum / 4000)).toBeLessThan(0.01);
  });
  it('is silent without voicing and noise', () => {
    const out = renderFrames(createFrames(40), 22050, { random: seeded() });
    expect(out.every((v) => v === 0)).toBe(true);
  });
  it('renders a steady voice with the length of its frames and repeats exactly with the same random', () => {
    const a = renderFrames(steady(40), 22050, { jitter: 0.004, random: seeded() }), b = renderFrames(steady(40), 22050, { jitter: 0.004, random: seeded() });
    expect(a.length).toBe(Math.floor(39 * FRAME_SECONDS * 22050));
    expect(a.every(isFinite)).toBe(true);
    expect(Math.max(...a)).toBeGreaterThan(0.01);
    expect(Array.from(a)).toEqual(Array.from(b));
  });
  it('puts one pitch period every 1/f0 seconds', () => {
    const out = renderFrames(steady(200), 22050, { random: seeded() });
    const top = Math.max(...out), period = 22050 / 120;
    let peaks = 0, last = -period;
    for (let i = 4000; i < 4000 + 22050 / 2; i++) if (out[i] > 0.6 * top && out[i] >= out[i - 1] && out[i] >= out[i + 1] && i - last > period * 0.6) { peaks++; last = i; }
    expect(peaks).toBeGreaterThan(50);
    expect(peaks).toBeLessThan(75);
  });
});

describe('voice render', () => {
  const seeded = () => { let seed = 3; return () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; }; };
  it('returns null for nothing to say and finite samples otherwise', () => {
    expect(voice.render('', 'male', 1, 1, 22050)).toBeNull();
    const r = voice.render('oo noo, help mii pliiz. autsh!', 'female', 1, 1, 22050, seeded());
    expect(r.samples.length).toBeGreaterThan(22050 / 2);
    expect(r.samples.every(isFinite)).toBe(true);
    expect(Math.max(...r.samples.map(Math.abs))).toBeLessThanOrEqual(0.95 + 1e-6);
  });
  it('keeps pitch and formants continuous across a vowel-to-vowel boundary', () => {
    const { frames } = voice.render('ai', 'male', 1, 1, 22050, seeded());
    for (let j = 1; j < frames.count; j++) {
      if (frames.av[j] > 0.1 && frames.av[j - 1] > 0.1) {
        expect(Math.abs(frames.f0[j] - frames.f0[j - 1])).toBeLessThan(frames.f0[j] * 0.1);
        expect(Math.abs(frames.f1[j] - frames.f1[j - 1])).toBeLessThan(150);
      }
    }
  });
  it('keeps the first formant low through a voiced fricative, so "iiz" does not quack', () => {
    const { frames } = voice.render('iiz', 'male', 1, 1, 22050, seeded());
    for (let j = 0; j < frames.count; j++) if (frames.av[j] > 0.01) expect(frames.f1[j]).toBeLessThan(400);
  });
  it('moves the first formant into and out of a nasal within a few frames, and mutes the nasal', () => {
    const { frames } = voice.render('mama', 'male', 1, 1, 22050, seeded());
    let steepest = 0, peak = 0;
    for (let j = 1; j < frames.count; j++) { steepest = Math.max(steepest, Math.abs(frames.f1[j] - frames.f1[j - 1])); peak = Math.max(peak, frames.av[j]); }
    expect(steepest).toBeGreaterThan(80);
    expect(frames.av[Math.round(0.05 / FRAME_SECONDS)]).toBeLessThan(peak * 0.7);
    expect(Math.max(...frames.damping)).toBeGreaterThan(1.5);
  });
  it('releases p t k with a short click and then breath, and never with a broad hiss', () => {
    for (const [text, low, high] of [['hap', 500, 1200], ['hat', 2000, 4000], ['hak', 1400, 2400]]) {
      const { frames } = voice.render(text, 'male', 1, 1, 22050, seeded());
      const click = frames.events[0];
      expect(click.freq).toBeGreaterThan(low);
      expect(click.freq).toBeLessThan(high);
      expect(click.q).toBeLessThan(1);
      expect(click.decay).toBeLessThan(0.01);
      expect(Math.max(...frames.ah)).toBeGreaterThan(0.1);
    }
  });
  it('shapes the mouth for the next vowel during a p t k', () => {
    const { frames } = voice.render('tai', 'male', 1, 1, 22050, seeded());
    const j = Math.round(frames.events[0].time / FRAME_SECONDS);
    expect(Math.abs(frames.f1[j] - frames.f1[j + 4])).toBeLessThan(100);
  });
  it('makes s and sh a broad plateau through two filter stages, not a narrow band', () => {
    for (const [text, low, high] of [['sa', 2800, 4500], ['sha', 1400, 2600]]) {
      const { frames } = voice.render(text, 'male', 1, 1, 22050, seeded());
      let j = 0;
      for (let k = 0; k < frames.count; k++) if (frames.af[k] > frames.af[j]) j = k;
      expect(frames.filterType[j]).toBe(1); // highpass
      expect(frames.filter2Type[j]).toBe(2); // lowpass
      expect(frames.filterFreq[j]).toBeGreaterThan(low);
      expect(frames.filterFreq[j]).toBeLessThan(high);
      expect(frames.filter2Freq[j]).toBeGreaterThan(frames.filterFreq[j] * 1.5);
      expect(frames.filterQ[j]).toBeLessThan(1);
    }
  });
  it('opens ts, tsh and pf with a closure and a click, then a hiss that starts at once', () => {
    for (const text of ['ats', 'atsh', 'apf']) {
      const { frames } = voice.render(text, 'male', 1, 1, 22050, seeded());
      expect(frames.events.length).toBe(1);
      const j = Math.round(frames.events[0].time / FRAME_SECONDS);
      expect(frames.af[j + 2]).toBeGreaterThan(frames.af[j - 2]);
    }
  });
  it('sinks the sibilant towards a rounded vowel', () => {
    const edge = (text) => { const { frames } = voice.render(text, 'male', 1, 1, 22050, seeded()); let j = 0; for (let k = 0; k < frames.count; k++) if (frames.af[k] > 0.05) j = k; return frames.filterFreq[j]; };
    expect(edge('su')).toBeLessThan(edge('sa') * 0.9);
  });
  it('turns the hiss knob: quieter and duller at 0', () => {
    const peak = () => { const { frames } = voice.render('sasa', 'male', 1, 1, 22050, seeded()); return [Math.max(...frames.af), Math.max(...frames.filterFreq)]; };
    const normal = peak();
    voice.tuning.hiss = 0;
    const off = peak();
    voice.tuning.hiss = 1;
    expect(off[0]).toBeLessThan(normal[0]);
    expect(off[1]).toBeLessThan(normal[1]);
  });
  it('lets the loudness of a hiss waver with turbulence', () => {
    const f = createFrames(80); f.af.fill(0.5); f.filterType.fill(1); f.filterFreq.fill(4000); f.filterQ.fill(0.8);
    const spread = (turbulence) => {
      const out = renderFrames(f, 22050, { turbulence, random: seeded() });
      const windows = [];
      for (let i = 0; i + 220 <= out.length; i += 220) { let e = 0; for (let k = i; k < i + 220; k++) e += out[k] * out[k]; windows.push(Math.sqrt(e / 220)); }
      const mean = windows.reduce((a, b) => a + b, 0) / windows.length;
      return Math.sqrt(windows.reduce((a, b) => a + (b - mean) ** 2, 0) / windows.length) / mean;
    };
    expect(spread(0.4)).toBeGreaterThan(spread(0) * 1.3);
  });
  it('starts and ends in silence', () => {
    const { frames } = voice.render('mama', 'male', 1, 1, 22050, seeded());
    expect(frames.av[0]).toBe(0);
    expect(frames.av[frames.count - 1]).toBe(0);
  });
  it('turns the burst knob: b and d open with a burst, at 0 they do not', () => {
    const base = voice.render('bad', 'male', 1, 1, 22050, seeded()).frames;
    voice.tuning.burst = 0;
    const noBurst = voice.render('bad', 'male', 1, 1, 22050, seeded()).frames;
    voice.tuning.burst = 1;
    expect(base.events.length).toBe(2);
    expect(noBurst.events.length).toBe(0);
  });
});

describe('languages', () => {
  const symbols = (text) => voice.phones(text).filter((p) => p.kind !== 'pause').map((p) => p.symbol);
  it('has five languages with unique keys and a phonetic spelling that follows the letter rules', () => {
    expect(LANGUAGES.map((l) => l.key)).toEqual(['en', 'de', 'es', 'fr', 'ar']);
    for (const language of LANGUAGES) {
      expect(language.phonetic).not.toMatch(/[cqxy]/);
      expect(voice.phones(language.phonetic).some((p) => p.kind !== 'pause')).toBe(true);
    }
  });
  it('renders every sample to finite samples', () => {
    let seed = 1;
    const random = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
    for (const language of LANGUAGES) {
      const r = voice.render(language.phonetic, 'male', 1, 1, 22050, random);
      expect(r.samples.every(isFinite)).toBe(true);
      expect(r.seconds).toBeGreaterThan(0.8);
    }
  });
  it('keeps s and t apart for Spanish', () => {
    expect(symbols('estaas')).toEqual(['e', 's', 't', 'a', 's']);
  });
  it('has nasal vowels that sound muffled and are not followed by an n', () => {
    expect(symbols('bõ')).toEqual(['b', 'õ']);
    for (const v of ['ã', 'õ', 'ẽ']) expect(voice.phones(v)[0].nasalized).toBe(true);
    const { frames } = voice.render('bã', 'male', 1, 1, 22050, () => 0.5);
    expect(Math.max(...frames.damping)).toBeGreaterThan(1.3);
  });
  it('has a pharyngeal h and a trilled r', () => {
    expect(symbols('ħaa')).toEqual(['ħ', 'a']);
    const { frames } = voice.render('arra', 'male', 1, 1, 22050, () => 0.5);
    let dips = 0;
    for (let j = 2; j < frames.count; j++) if (frames.av[j - 1] < frames.av[j - 2] && frames.av[j - 1] < frames.av[j] && frames.av[j - 1] > 0.05) dips++;
    expect(dips).toBeGreaterThanOrEqual(2);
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
    expect(voice.say('autsh!', 'male', 1, 1)).toBe(false);
    expect(voice.impact(0.5, 'male', 1)).toBe(false);
  });
});

describe('nasal side branch', () => {
  const seeded = () => { let seed = 5; return () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; }; };
  const render = (text, nasal) => { const v = createVoice({}); v.tuning.nasal = nasal; return v.render(text, 'male', 1, 1, 22050, seeded()); };
  it('is switched off by the knob and leaves other sounds untouched', () => {
    expect(render('autsh!', 1).samples).toEqual(render('autsh!', 0).samples);
    expect(render('mama', 1).samples).not.toEqual(render('mama', 0).samples);
  });
  it('plans the branch for nasals and nasal vowels only', () => {
    const mix = (text) => Math.max(...render(text, 1).frames.nasalMix);
    expect(mix('mama')).toBeGreaterThan(mix('bõ'));
    expect(mix('bõ')).toBeGreaterThan(0);
    expect(mix('baba')).toBe(0);
  });
  it('renders finite samples', () => {
    expect(render('nain nain, namen manen', 1).samples.every(Number.isFinite)).toBe(true);
  });
});

describe('one spelling per sound', () => {
  const symbols = (text) => createVoice({}).phones(text).map((p) => p.symbol).join(' ');
  it('rewrites the plain spellings to the one spelling of a sound', () => {
    expect(symbols('schule')).toBe(symbols('shule'));
    expect(symbols('autsch')).toBe(symbols('autsh'));
    expect(symbols('dschungel')).toBe(symbols('dzhungel'));
    expect(symbols('katze')).toBe(symbols('katse'));
    expect(symbols('canjon')).toBe(symbols('kanyon'));
  });
  it('keeps no second cluster for the same sound', () => {
    for (const key of ['sch', 'tsch', 'dsch', 'dj', 'tz', 'nj', 'ph', 'ck', 'shch']) expect(D.CLUSTER_LIBRARY[key]).toBeUndefined();
  });
});

describe('band limit', () => {
  const seeded = () => { let seed = 9; return () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; }; };
  const energyAbove = (x, sampleRate, hz) => { // crude: energy of the first difference twice (a highpass) as a stand-in for highs
    let high = 0, all = 0;
    for (let i = 2; i < x.length; i++) { const d = x[i] - 2 * x[i - 1] + x[i - 2]; high += d * d; all += x[i] * x[i]; }
    return high / all;
  };
  it('takes the highs out and leaves the length alone when on, and does nothing when off', () => {
    const render = (band) => { const v = createVoice({}); v.tuning.band = band; return v.render('aasaa aatsaa', 'male', 1, 1, 44100, seeded()); };
    const on = render(1), off = render(0);
    expect(on.samples.length).toBe(off.samples.length);
    expect(energyAbove(on.samples, 44100, 8000)).toBeLessThan(energyAbove(off.samples, 44100, 8000) * 0.7);
    expect(on.samples.every(Number.isFinite)).toBe(true);
  });
});

describe('m and n differ', () => {
  const seeded = () => { let seed = 2; return () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; }; };
  it('puts the second formant of m below that of n, in the murmur and as the vowel after it opens', () => {
    const f2At = (text, offset) => {
      const v = createVoice({}), r = v.render(text, 'male', 1, 1, 22050, seeded()), i = r.phones.findIndex((p) => p.kind === 'nasal');
      return r.frames.f2[Math.round((r.starts[i] + r.phones[i].duration + offset) / FRAME_SECONDS)];
    };
    expect(f2At('aamaa', -0.03)).toBeLessThan(f2At('aanaa', -0.03) - 300);
    expect(f2At('aamaa', 0.01)).toBeLessThan(f2At('aanaa', 0.01));
  });
});

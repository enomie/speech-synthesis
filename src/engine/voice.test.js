import { computeSpectrogram, summarizeSpan, summarizePhones } from '../analysis/spectrogram.js';
import { describe, it, expect } from 'vitest';
import { createVoice, reverbMix, declination, formantScale } from './voice.js';
import { renderFrames } from './synth/render-frames.js';
import { createFrames, FRAME_SECONDS } from './synth/frames.js';
import { glottalPulse } from './synth/source.js';
import * as D from './data/index.js';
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
      expect(language.phonetic).not.toMatch(/[cxy]/);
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

describe('typeable spellings of special sounds', () => {
  const symbols = (t) => voice.phones(t).filter((p) => p.kind !== 'pause').map((p) => p.symbol);
  it('reads q as the pharyngeal h and vowel plus q as a nasal vowel', () => {
    expect(symbols('qaa')).toEqual(['ħ', 'a']);
    expect(symbols('boq')).toEqual(['b', 'õ']);
    expect(symbols('maq')).toEqual(['m', 'ã']);
    expect(symbols('kwik')).toEqual(symbols('quik'));
  });
});

describe('presence and shout', () => {
  const RATE = 44100;
  const render = (text, tuning) => {
    const v = createVoice({});
    Object.assign(v.tuning, { clear: 0, presence: 1, breath: 1 }, tuning);
    let seed = 7;
    return v.render(text, 'male', 1, 1, RATE, () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; });
  };
  const highBand = (r) => {
    const s = summarizeSpan(computeSpectrogram(r.samples, RATE), 0, r.seconds);
    return s.bands.find((b) => b.from === 4000).db - s.level;
  };
  const topPitch = (r) => Math.max(...r.frames.f0);

  it('keeps energy above the formants, and none extra with presence 0', () => {
    expect(highBand(render('aaaa', {}))).toBeGreaterThan(highBand(render('aaaa', { presence: 0 })) + 20);
  });
  it('shouts a held vowel before "!", higher and strained', () => {
    const shouted = render('aaaa!', {}), plain = render('aaaa!', { shout: 0 });
    expect(topPitch(shouted)).toBeGreaterThan(topPitch(plain) * 1.4);
    expect(Math.max(...shouted.frames.rough)).toBeGreaterThan(0);
    expect(Math.max(...plain.frames.rough)).toBe(0);
  });
  it('does not let a shouted vowel croak in the clear voice', () => {
    const { frames } = render('nooo!', {});
    const run = () => { let seed = 1; return renderFrames(frames, 22050, { clear: 1, random: () => (seed = seed * 16807 % 2147483647) / 2147483647 }); };
    const strained = run();
    frames.rough.fill(0);
    expect(strained).toEqual(run());
  });
  it('does not shout a statement or a short vowel', () => {
    expect(Math.max(...render('aaaa.', {}).frames.rough)).toBe(0);
    expect(Math.max(...render('ak!', {}).frames.rough)).toBe(0);
  });
});

describe('clear voice', () => {
  const RATE = 44100;
  const render = (text, tuning) => {
    const v = createVoice({});
    Object.assign(v.tuning, tuning);
    let seed = 7;
    return v.render(text, 'female', 1, 1, RATE, () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; });
  };
  const lowBand = (r) => {
    const s = summarizeSpan(computeSpectrogram(r.samples, RATE), 0, r.seconds);
    return s.bands[0].db - s.level;
  };

  it('keeps more of the fundamental than the cascade and puts no breath noise on a vowel', () => {
    const clear = render('aaaa!', {}), old = render('aaaa!', { clear: 0 });
    expect(lowBand(clear)).toBeGreaterThan(lowBand(old) + 3);
    expect(Math.max(...clear.frames.ah)).toBe(0);
  });
  it('glides between the two rows of a diphthong', () => {
    const f2 = render('ai', {}).frames.clearFreq[1];
    expect(Math.max(...f2)).toBeGreaterThan(f2[0] + 300);
  });
  it('renders every source without blowing up', () => {
    for (const tuning of [{}, { saw: 1 }]) {
      const { samples } = render('halo mama, iii!', tuning);
      expect(samples.every((x) => Number.isFinite(x) && Math.abs(x) <= 1)).toBe(true);
    }
  });
});

describe('consonants of the clear voice', () => {
  const RATE = 44100;
  const render = (text) => {
    let seed = 11;
    return createVoice({}).render(text, 'male', 1, 1, RATE, () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; });
  };
  const consonant = (text) => {
    const r = render(text);
    return summarizePhones(computeSpectrogram(r.samples, RATE, { size: 1024, hop: 110 }), r.phones, r.starts)[1];
  };
  const bandAt = (summary, from) => summary.bands.find((b) => b.from === from).db - summary.level;

  it('keeps the highs out of a nasal', () => {
    for (const text of ['aamaa', 'aanaa']) expect(bandAt(consonant(text), 2000)).toBeLessThan(-22);
  });
  it('has no click at a nasal', () => {
    const { samples } = render('aamaa');
    let jump = 0;
    for (let i = 1; i < samples.length; i++) jump = Math.max(jump, Math.abs(samples[i] - samples[i - 1]));
    expect(jump).toBeLessThan(0.18);
  });
  it('keeps the first resonance of a voiced fricative low', () => {
    const { frames, starts, phones } = render('aazaa');
    const middle = Math.round((starts[1] + phones[1].duration / 2) / 0.005);
    expect(frames.clearFreq[0][middle]).toBeLessThan(450);
  });
});

describe('voice texture', () => {
  const render = (text, gender, tuning) => {
    const v = createVoice({});
    Object.assign(v.tuning, tuning);
    let seed = 11;
    return v.render(text, gender, 1, 1, 44100, () => (seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296);
  };
  it('puts grain on vowels only, not on consonants or nasals', () => {
    const { frames, phones, starts } = render('mama', 'male', {});
    const middle = (i) => Math.round((starts[i] + phones[i].duration / 2) / 0.005);
    expect(frames.grain[middle(0)]).toBe(0);
    expect(frames.grain[middle(1)]).toBeGreaterThan(0.5);
  });
  it('changes the sound, and only the male voice for lean', () => {
    expect(render('aaaa', 'male', { grain: 0 }).samples).not.toEqual(render('aaaa', 'male', {}).samples);
    expect(render('aaaa', 'male', { lean: 0 }).samples).not.toEqual(render('aaaa', 'male', {}).samples);
    expect(render('aaaa', 'female', { lean: 0 }).samples).toEqual(render('aaaa', 'female', {}).samples);
  });
});

describe('r of the clear voice', () => {
  const plan = (text) => {
    const r = createVoice({}).render(text, 'male', 1, 1, 44100, () => 0.5), i = r.phones.findIndex((p) => p.symbol === 'r');
    const from = Math.ceil(r.starts[i] / 0.005), to = Math.floor((r.starts[i] + r.phones[i].duration * 0.9) / 0.005);
    return Array.from(r.frames.clearFreq[0].subarray(from, to));
  };
  const vowelF1 = createVoice({}).render('aaa', 'male', 1, 1, 44100, () => 0.5).frames.clearFreq[0][20];
  it('does not sweep its first formant up and down after a vowel (that quacks)', () => {
    const f1 = plan('ara');
    expect(Math.max(...f1)).toBeLessThan(vowelF1 * 1.05);
    expect(Math.min(...f1)).toBeGreaterThan(vowelF1 * 0.7);
  });
  it('keeps the mouth half open before a vowel', () => {
    expect(Math.min(...plan('ra'))).toBeGreaterThan(vowelF1 * 0.7);
  });
});

describe('tz (affricate)', () => {
  it('has an audible stop before a hiss that swells and is long enough, not a click like a hi-hat', () => {
    const r = createVoice({}).render('atsa', 'male', 1, 1, 44100, () => 0.5), i = r.phones.findIndex((p) => p.symbol === 'ts');
    const from = Math.round(r.starts[i] / 0.005), af = Array.from(r.frames.af.subarray(from, from + 50));
    const onset = af.findIndex((v) => v > 0.01), top = Math.max(...af), full = af.findIndex((v) => v > top * 0.9), end = af.findIndex((v, k) => k > full && v < 0.01);
    expect(onset * 0.005).toBeGreaterThanOrEqual(0.04);
    expect((full - onset) * 0.005).toBeGreaterThanOrEqual(0.015);
    expect((end - onset) * 0.005).toBeGreaterThanOrEqual(0.09);
  });
});

describe('k between vowels', () => {
  it('is well below the vowel, not a loud noise hit like a snare drum, but still there', () => {
    for (const gender of ['male', 'female']) {
      let seed = 11;
      const r = createVoice({}).render('aakaa', gender, 1, 1, 44100, () => (seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296);
      const rms = (from, to) => Math.sqrt(r.samples.subarray(Math.round(from * 44100), Math.round(to * 44100)).reduce((s, v) => s + v * v, 0) / Math.round((to - from) * 44100));
      const release = r.frames.events[0].time, loudest = Math.max(...[0, 0.01, 0.02, 0.03].map((t) => rms(release + t, release + t + 0.01)));
      const below = 20 * Math.log10(loudest / rms(r.starts[0] + 0.1, r.starts[0] + 0.2));
      expect(below, gender).toBeLessThan(-14);
      expect(below, gender).toBeGreaterThan(-30);
    }
  });
});

const seeded = (seed = 7) => () => (seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296;
const renderWith = (tuning, text = 'aaaa') => {
  const v = createVoice({});
  Object.assign(v.tuning, tuning);
  return v.render(text, 'male', 1, 1, 16000, seeded());
};

describe('tempo', () => {
  it('shortens or lengthens the whole utterance', () => {
    const normal = renderWith({}, 'oo noo!'), fast = renderWith({ tempo: 2 }, 'oo noo!'), slow = renderWith({ tempo: 0.5 }, 'oo noo!');
    expect(fast.seconds).toBeCloseTo(normal.seconds / 2, 5);
    expect(slow.seconds).toBeCloseTo(normal.seconds * 2, 5);
    expect(fast.samples.length).toBeLessThan(normal.samples.length);
  });
});

describe('roughness', () => {
  it('changes the voice in both voice models', () => {
    for (const clear of [1, 0]) {
      const smooth = renderWith({ clear }), rough = renderWith({ clear, roughness: 1 });
      expect(rough.samples.some((s, i) => Math.abs(s - smooth.samples[i]) > 0.01), 'clear ' + clear).toBe(true);
    }
  });
});

describe('bodySize', () => {
  it('lowers the formants of a big body and raises those of a small one, in both voice models, without touching the pitch', () => {
    const normal = renderWith({}), big = renderWith({ bodySize: 1.4 }), small = renderWith({ bodySize: 0.7 });
    for (const name of ['f1', 'f2']) {
      expect(big.frames[name][20]).toBeLessThan(normal.frames[name][20]);
      expect(small.frames[name][20]).toBeGreaterThan(normal.frames[name][20]);
    }
    expect(big.frames.clearFreq[1][20]).toBeLessThan(normal.frames.clearFreq[1][20]);
    expect(big.pitch).toBe(normal.pitch);
  });
});

describe('whisper knob', () => {
  it('replaces the voice with breath', () => {
    const { frames } = renderWith({ whisper: 1 });
    expect(Math.max(...frames.av)).toBe(0);
    expect(Math.max(...frames.ah)).toBeGreaterThan(0.3);
  });
});

describe('wobble knob', () => {
  it('makes the pitch of every voiced sound wave', () => {
    expect(Math.max(...renderWith({ wobble: 1, vibrato: 0 }).frames.vibrato)).toBeGreaterThan(0.05);
    expect(Math.max(...renderWith({ vibrato: 0 }).frames.vibrato)).toBe(0);
  });
});

const voicedFrames = (frames) => [...frames.av.keys()].filter((j) => frames.av[j] > 0.001);
const sum = (array, list) => list.reduce((total, j) => total + array[j], 0);

describe('drift', () => {
  it('lets a held vowel waver, and is silent at 0', () => {
    const still = renderWith({ drift: 0 }), alive = renderWith({ drift: 1 });
    expect(still.samples.length).toBe(alive.samples.length);
    expect(alive.samples.some((s, i) => Math.abs(s - still.samples[i]) > 0.01)).toBe(true);
  });
});

describe('onset', () => {
  it('starts breathy and slow when soft, strong when hard', () => {
    const neutral = renderWith({ onset: 0 }), soft = renderWith({ onset: -1 }), hard = renderWith({ onset: 1 });
    const start = voicedFrames(neutral.frames).slice(0, 6);
    expect(sum(soft.frames.av, start)).toBeLessThan(sum(neutral.frames.av, start));
    expect(sum(soft.frames.ah, start)).toBeGreaterThan(sum(neutral.frames.ah, start));
    expect(sum(hard.frames.av, start)).toBeGreaterThan(sum(neutral.frames.av, start));
  });
});

describe('release', () => {
  it('lets the end of a phrase sink in pitch and run out into breath', () => {
    const neutral = renderWith({ release: 0 }), falling = renderWith({ release: 1 });
    const end = voicedFrames(neutral.frames).slice(-8), start = voicedFrames(neutral.frames).slice(0, 8);
    expect(sum(falling.frames.f0, end)).toBeLessThan(sum(neutral.frames.f0, end));
    expect(sum(falling.frames.ah, end)).toBeGreaterThan(sum(neutral.frames.ah, end));
    expect(sum(falling.frames.f0, start)).toBe(sum(neutral.frames.f0, start));
  });
});

describe('effort', () => {
  it('raises the pitch and brightens a pressed voice, lowers and softens a relaxed one', () => {
    const soft = renderWith({ effort: -1 }), neutral = renderWith({ effort: 0 }), pressed = renderWith({ effort: 1 });
    const j = voicedFrames(neutral.frames)[20];
    expect(pressed.frames.f0[j]).toBeGreaterThan(neutral.frames.f0[j]);
    expect(soft.frames.f0[j]).toBeLessThan(neutral.frames.f0[j]);
    expect(pressed.frames.clearGain[2][j]).toBeGreaterThan(neutral.frames.clearGain[2][j]);
    expect(soft.frames.clearGain[2][j]).toBeLessThan(neutral.frames.clearGain[2][j]);
  });
  it('follows the intensity: a louder call is also higher', () => {
    const at = (intensity) => createVoice({}).render('aaaa', 'male', intensity, 1, 16000, seeded()).frames.f0[30];
    expect(at(1.3)).toBeGreaterThan(at(1));
  });
});

describe('breath and presence in the clear voice', () => {
  it('both change the sound, and are off by default', () => {
    const plain = renderWith({});
    expect(createVoice({}).tuning).toMatchObject({ clear: 1, breath: 0, presence: 0 });
    for (const tuning of [{ breath: 2 }, { presence: 1 }]) {
      const changed = renderWith(tuning);
      expect(changed.samples.some((s, i) => Math.abs(s - plain.samples[i]) > 0.005), JSON.stringify(tuning)).toBe(true);
    }
  });
});

import { describe, it, expect } from 'vitest';
import { createVoice } from './voice.js';
import { createRenderCache } from './render-cache.js';

const voice = createVoice({});
const random = () => { let seed = 1; return () => (seed = seed * 16807 % 2147483647) / 2147483647; };
const render = (text) => voice.render(text, 'male', 1, 1, 16000, random());
const last = (text) => voice.phones(text).filter((p) => p.kind !== 'pause').pop();
const loudness = (s) => Math.sqrt(s.reduce((sum, x) => sum + x * x, 0) / s.length);
const pitch = (text) => Math.max(...render(text).frames.f0);

describe('marks', () => {
  it('change the sound before them, more when repeated', () => {
    expect(last('noo+').intensity).toBeGreaterThan(last('noo').intensity);
    expect(last('noo=').duration).toBeGreaterThan(last('noo').duration);
    expect(last('noo==').duration).toBeGreaterThan(last('noo=').duration);
    expect(pitch('noo>')).toBeGreaterThan(pitch('noo'));
    expect(pitch('oo<<')).toBeLessThan(pitch('oo<'));
  });
  it('wobble and croak', () => {
    expect(Math.max(...render('noo$').frames.vibrato)).toBeGreaterThan(Math.max(...render('noo').frames.vibrato));
    expect(render('noo#').samples).not.toEqual(render('noo').samples);
  });
  it('are ignored with nothing before them', () => {
    expect(voice.phones('+noo')).toEqual(voice.phones('noo'));
  });
});

describe('pairs', () => {
  it('whisper only what is inside: no voice, still audible', () => {
    const { frames, samples } = render('(haloo)');
    expect(Math.max(...frames.av)).toBe(0);
    expect(loudness(samples)).toBeGreaterThan(0.002);
    expect(voice.phones('(a) o').filter((p) => p.whisper).map((p) => p.symbol)).toEqual(['a']);
  });
  it('shout what is in quotes, and end at the end of the text when not closed', () => {
    expect(pitch('"noo"')).toBeGreaterThan(pitch('noo'));
    expect(voice.phones('"noo').some((p) => p.shout === 1)).toBe(true);
    expect(voice.phones('"a" o').filter((p) => p.shout).map((p) => p.symbol)).toEqual(['a']);
  });
});

describe('noises', () => {
  it('are sounds of their own', () => {
    for (const sign of ['*', '%', '&']) {
      expect(voice.phones(sign).map((p) => p.kind)).toEqual(['noise']);
      expect(loudness(render(sign).samples)).toBeGreaterThan(0.001);
    }
  });
  it('treats a sign without a meaning as a break, not an error', () => {
    expect(() => render('a § / ; _ ^ ~ 7 a')).not.toThrow();
  });
});

describe('loudness of noises and whisper', () => {
  const peak = (s) => s.reduce((max, x) => Math.max(max, Math.abs(x)), 0);
  it('is clearly audible next to a vowel, without drowning it', () => {
    const vowel = render('aa').samples;
    for (const sign of ['*', '%', '&']) {
      expect(peak(render(sign).samples)).toBeGreaterThan(peak(vowel) * 0.35);
      expect(peak(render(sign).samples)).toBeLessThan(peak(vowel));
    }
    expect(loudness(render('(aa)').samples)).toBeGreaterThan(loudness(vowel) * 0.3);
  });
});

describe('render cache', () => {
  it('creates once, replays, and drops the oldest', () => {
    const cache = createRenderCache(2);
    let made = 0;
    const get = (key) => cache.get(key, () => ++made);
    expect([get('a'), get('a'), get('b'), get('c'), get('a')]).toEqual([1, 1, 2, 3, 4]);
    expect(cache.size).toBe(2);
  });
  it('renders a text once per knob setting', () => {
    const first = voice.renderCached('hap!', 'male', 1, 1, 16000);
    expect(voice.renderCached('hap!', 'male', 1, 1, 16000)).toBe(first);
    voice.tuning.grain = 0;
    expect(voice.renderCached('hap!', 'male', 1, 1, 16000)).not.toBe(first);
    voice.tuning.grain = 1;
  });
});

describe('a sign before a sound written with two letters', () => {
  const symbols = (text) => createVoice({}).phones(text).map((p) => p.symbol);
  it('leaves gh, ng and kh whole', () => {
    for (const [signed, plain] of [['boqzhuu+gh', 'boqzhuugh'], ['aa>gh', 'aagh'], ['dii+ng', 'diing'], ['aa=kh', 'aakh']]) expect(symbols(signed), signed).toEqual(symbols(plain));
  });
});

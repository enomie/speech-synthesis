import { describe, it, expect } from 'vitest';
import { TERMS, TERMS_DE, ACTIONS } from './vocabulary.js';
import { createVoice } from './engine/voice.js';

describe('vocabulary', () => {
  it('translates every term to German', () => {
    expect(Object.keys(TERMS_DE).sort()).toEqual(Object.keys(TERMS).sort());
  });

  it('names voice API actions that exist on the voice', () => {
    const voice = createVoice({});
    for (const name of ['say', 'impact', 'jump', 'splat']) expect(typeof voice[ACTIONS[name]]).toBe('function');
  });
});

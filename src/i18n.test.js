import { describe, it, expect } from 'vitest';
import { LOCALES, translate } from './i18n.js';

describe('i18n', () => {
  it('has the same keys in English and German', () => {
    expect(Object.keys(LOCALES.de).sort()).toEqual(Object.keys(LOCALES.en).sort());
  });

  it('falls back to English, then to the key', () => {
    expect(translate('voice.say', 'fr')).toBe(LOCALES.en['voice.say']);
    expect(translate('no.such.key', 'de')).toBe('no.such.key');
  });
});

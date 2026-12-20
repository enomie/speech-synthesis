// Minimal i18n: English is the source language, German the translation. Keys are dot-separated by area.
import en from '../locales/en.json';
import de from '../locales/de.json';

export const LOCALES = { en, de };
export const DEFAULT_LOCALE = 'en';

/** Returns the text for `key` in `locale`; falls back to English, then to the key itself. */
export function translate(key, locale = DEFAULT_LOCALE) {
  const table = LOCALES[locale] || LOCALES[DEFAULT_LOCALE];
  return table[key] ?? LOCALES[DEFAULT_LOCALE][key] ?? key;
}

/** Fills every element with a `data-i18n` attribute. */
export function applyTranslations(root, locale) {
  root.querySelectorAll('[data-i18n]').forEach((el) => { el.textContent = translate(el.dataset.i18n, locale); });
  root.documentElement.lang = locale;
}

// Builders of phones: one phonetic unit with its timing and formants.
import * as D from '../data/index.js';
import { PAUSE_SIGNS } from './symbols.js';

export function mkPhone(symbol, c) {
  return {
    symbol, kind: c.kind || 'pause', duration: c.duration !== undefined ? c.duration : 0.08, intensity: c.intensity !== undefined ? c.intensity : 1,
    pitchOffset: c.pitchOffset || 0, pitchDrop: c.pitchDrop !== undefined ? c.pitchDrop : 0.08, formants: c.formants || [600, 1200, 2400],
    targetFormants: c.targetFormants || null, nasalized: !!c.nasalized, noise: c.noise !== undefined ? c.noise : 0.04, voiced: !!c.voiced,
    brightness: c.brightness !== undefined ? c.brightness : 0.5, targetBrightness: c.targetBrightness !== undefined ? c.targetBrightness : null,
  };
}
export const mkPause = (d) => mkPhone('pause', { duration: d, kind: 'pause', noise: 0, voiced: false, intensity: 0 });
export const vowelPhone = (l) => mkPhone(l, Object.assign({}, D.VOWEL_LIBRARY[l], { kind: 'vowel', voiced: true, noise: 0.002 }));
export function glidePhone(sym, from, to, duration, intensity) {
  const a = D.VOWEL_LIBRARY[from], b = D.VOWEL_LIBRARY[to];
  return mkPhone(sym, {
    kind: 'vowel', voiced: true, duration, intensity: intensity === undefined ? 1 : intensity, noise: 0.003, brightness: (a.brightness + b.brightness) * 0.5,
    formants: a.formants, targetFormants: b.formants, targetBrightness: b.brightness, pitchDrop: Math.max(a.pitchDrop, b.pitchDrop) + 0.02,
  });
}
export function vowelRun(l, n) {
  const p = vowelPhone(l);
  p.duration *= 1 + (n - 1) * 0.8; p.intensity *= 1 + (n - 1) * 0.04; p.pitchDrop += (n - 1) * 0.012;
  return p;
}
export function wordPause(s) {
  const sign = PAUSE_SIGNS[s], q = mkPause(sign.duration);
  if (sign.shapes) q.mark = s;
  return q;
}
export const cons = (sym, c, over) => mkPhone(sym, Object.assign({}, c, over || {}));

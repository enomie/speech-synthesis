// Resonators and biquad filters.
import { FILTER_TYPES } from './frames.js';

/** A biquad that takes out a band around `freq` and leaves the rest as it is. */
export function setNotch(f, freq, q, sampleRate) {
  const w = 2 * Math.PI * freq / sampleRate, alpha = Math.sin(w) / (2 * q), a0 = 1 + alpha;
  f.b0 = 1 / a0; f.b1 = -2 * Math.cos(w) / a0; f.b2 = f.b0; f.a1 = f.b1; f.a2 = (1 - alpha) / a0;
}

export function resonator(freq, bandwidth, T) {
  const c = -Math.exp(-2 * Math.PI * bandwidth * T), b = 2 * Math.exp(-Math.PI * bandwidth * T) * Math.cos(2 * Math.PI * freq * T);
  return { a: 1 - b - c, b, c, y1: 0, y2: 0, x1: 0, x2: 0, zeroA: 1, zeroB: 0, zeroC: 0 };
}
/** Anti-resonator (a notch, gain 1 at DC): the zero of a nasal. State: x1, x2. */
export function setAntiResonator(r, freq, bandwidth, T) {
  setResonator(r, freq, bandwidth, T);
  r.zeroA = 1 / r.a; r.zeroB = -r.b / r.a; r.zeroC = -r.c / r.a;
}
export function runAntiResonator(r, x) {
  const y = r.zeroA * x + r.zeroB * r.x1 + r.zeroC * r.x2;
  r.x2 = r.x1; r.x1 = x;
  return y;
}
export function setResonator(r, freq, bandwidth, T) {
  r.c = -Math.exp(-2 * Math.PI * bandwidth * T);
  r.b = 2 * Math.exp(-Math.PI * bandwidth * T) * Math.cos(2 * Math.PI * freq * T);
  r.a = 1 - r.b - r.c;
}
export function runResonator(r, x) {
  const y = r.a * x + r.b * r.y1 + r.c * r.y2;
  r.y2 = r.y1; r.y1 = y;
  return y;
}
export function newFilter() { return { b0: 0, b1: 0, b2: 0, a1: 0, a2: 0, x1: 0, x2: 0, y1: 0, y2: 0 }; }
/** One sample through a biquad filter (state kept in `f`). */
export function runFilter(f, x) {
  const y = f.b0 * x + f.b1 * f.x1 + f.b2 * f.x2 - f.a1 * f.y1 - f.a2 * f.y2;
  f.x2 = f.x1; f.x1 = x; f.y2 = f.y1; f.y1 = y;
  return y;
}
export function setFilter(f, type, freq, q, sampleRate) {
  const w = 2 * Math.PI * Math.min(freq, sampleRate * 0.45) / sampleRate, cosW = Math.cos(w), alpha = Math.sin(w) / (2 * Math.max(0.05, q));
  let b0 = 0, b1 = 0, b2 = 0;
  if (type === FILTER_TYPES.lowpass) { b0 = (1 - cosW) / 2; b1 = 1 - cosW; b2 = b0; }
  else if (type === FILTER_TYPES.highpass) { b0 = (1 + cosW) / 2; b1 = -(1 + cosW); b2 = b0; }
  else { b0 = alpha; b2 = -alpha; }
  const a0 = 1 + alpha;
  f.b0 = b0 / a0; f.b1 = b1 / a0; f.b2 = b2 / a0; f.a1 = -2 * cosW / a0; f.a2 = (1 - alpha) / a0;
}

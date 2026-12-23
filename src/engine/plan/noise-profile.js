// How the noise of a sound is shaped: filter, level, swell.
// Sibilant plateau: lower edge (highpass Hz, Q), upper edge (lowpass Hz, Q), level factor. The edge rises a little with a brighter voice.
const SIBILANT = { s: { low: 3000, lowQ: 0.5, high: 6200, highQ: 0.55, level: 1.6 }, sh: { low: 1500, lowQ: 0.55, high: 4300, highQ: 0.6, level: 1.3 } }; // a spectral centre far above these edges (10 kHz and more) sounds like a hi-hat
export const SIBILANT_ATTACK = 0.03, SIBILANT_TAIL = 0.015; // seconds a sibilant takes to swell, and how long it fades on into the next sound
export const AFFRICATES = { ts: 'tip', tsh: 'tip', pf: 'lips' }; // a stop's closure and burst come first, then the hiss
export const AFFRICATE = { closure: 0.055, closureShare: 0.33, burst: 0.3, attack: 0.022 }; // silence before the release (s, at most this share), burst level next to a p t k, seconds the hiss takes to swell: a click with a short hiss sounds like a hi-hat
const ROUNDED = ['o', 'u', 'ü', 'ö', 'õ']; // vowels with rounded lips: a sibilant next to them sounds lower
export const isRounded = (p) => !!p && p.kind === 'vowel' && ROUNDED.indexOf(p.symbol[0]) !== -1;
function sibilant(profile, shape, vs) {
  return { ...profile, type: 'highpass', frequency: shape.low + vs.brightness * 500, q: shape.lowQ, type2: 'lowpass', frequency2: shape.high + vs.brightness * 700, q2: shape.highQ, peakScale: profile.peakScale * shape.level, holdLevel: 0.9, sibilant: true };
}

/** Shape of the noise of a sound (what filter, how loud, how it swells): by kind and symbol. */
export function noiseProfile(p, vs, blend) {
  const sym = p.symbol, br = vs.breath;
  const mk = (type, frequency, q, peak, blendPeak, breath, a, h, t, dur) => ({ type, frequency, q, durationScale: dur || 1, peakScale: blend ? blendPeak : peak, breathWeight: breath, attackRatio: a, holdRatio: h, tailRatio: t });
  if (p.kind === 'aspirate' || sym === 'h') return mk('lowpass', 420 + p.brightness * 420 + vs.brightness * 120, 0.22, 0.34, 0.18, 0.42, 0.24, 0.62, 0.9);
  if (['kh', 'gh', 'ch'].indexOf(sym) !== -1) return mk('bandpass', 520 + p.brightness * 820 + vs.brightness * 160, 0.48, 0.62, 0.2, 0.56, 0.2, 0.68, 0.92);
  // Sibilants are a broad plateau, not a band: a steep highpass at the lower edge and a lowpass far above. A narrow band sounds like a hi-hat.
  if (['s', 'z', 'ts', 'ks'].indexOf(sym) !== -1) return sibilant(mk('highpass', 0, 0, 0.76, 0.32, 0.5, 0.18, 0.72, 0.94), SIBILANT.s, vs);
  if (['sh', 'tsh'].indexOf(sym) !== -1) return sibilant(mk('highpass', 0, 0, 0.72, 0.3, 0.56, 0.2, 0.74, 0.95), SIBILANT.sh, vs);
  if (['f', 'v', 'pf', 'th'].indexOf(sym) !== -1 || p.kind === 'fricative-soft') return mk('bandpass', 720 + p.brightness * 980 + vs.brightness * 180, 0.44, 0.52, 0.24, 0.46, 0.22, 0.68, 0.92);
  return mk('bandpass', 900 + p.brightness * 1400 + vs.brightness * 280 + br * 120, 0.5, 0.58, 0.26, 0.46, 0.2, 0.7, 0.92);
}

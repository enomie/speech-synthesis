// Every sign that means something, in one table: a new sign is added here (a new kind of noise also in plan/plan-noises.js).

/** Signs that end a word or clause. shapes: the sign also changes the word before it (prosody.js). */
export const PAUSE_SIGNS = {
  '!': { duration: 0.14, shapes: true }, '?': { duration: 0.16, shapes: true }, '.': { duration: 0.18, shapes: true },
  ',': { duration: 0.09 }, '-': { duration: 0.09 }, "'": { duration: 0.025 },
};

/** A mark changes the sound right before it. */
export const MARKS = {
  '>': { apply: (p) => { p.pitchOffset += 0.18; } }, // higher
  '<': { apply: (p) => { p.pitchOffset -= 0.14; } }, // lower
  '+': { apply: (p) => { p.intensity *= 1.3; } }, // louder
  '=': { apply: (p) => { p.duration *= 1.5; } }, // held longer
  '$': { apply: (p) => { p.wobble = (p.wobble || 0) + 1; } }, // whine, wail
  '#': { apply: (p) => { p.croak = (p.croak || 0) + 1; } }, // rough voice
};

/** A pair changes everything between its opening sign and `close`. */
export const PAIRS = {
  '(': { close: ')', apply: (p) => { p.whisper = true; } },
  '"': { close: '"', apply: (p) => { if (p.kind === 'vowel') p.shout = 1; p.intensity *= 1.15; } },
};
export const CLOSERS = { ')': '(' };

/** A noise is a sound of its own: the values of its phone. */
export const NOISES = {
  '*': { duration: 0.08 }, // lip smack, tongue click
  '%': { duration: 0.32 }, // lip flutter
  '&': { duration: 0.3 }, // audible breath in
};

/** All signs, escaped for use inside a regular expression class. */
export const SIGN_CHARACTERS = [PAUSE_SIGNS, MARKS, PAIRS, CLOSERS, NOISES].flatMap(Object.keys).map((c) => c.replace(/[-\\\]^$*+?.()|[{}]/g, '\\$&')).join('');

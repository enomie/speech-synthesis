// The singing tables, read per vowel.
import * as D from '../data/index.js';

/** [Hz, level, width] x5 of a vowel letter in a throat of the singing tables. */
export function throatRow(throat, letter, spread = 1) {
  const table = D.THROATS[throat], [a, b] = D.THROAT_MIXES[letter] || [letter, letter];
  return (table[a] || table.a).map(([hz, db, width], n) => {
    const [otherHz, otherDb, otherWidth] = (table[b] || table.a)[n];
    return [(hz + otherHz) / 2, (10 ** (db * spread / 20) + 10 ** (otherDb * spread / 20)) / 2, (width + otherWidth) / 2];
  });
}

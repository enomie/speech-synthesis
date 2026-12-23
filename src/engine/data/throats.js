// Resonance tables of sung voices, played by the clear voice. Pure data.
/** Five resonances of sung voices per vowel: [Hz, dB, width in Hz] (published singing tables, as used in the beat-studio singers). The clear voice plays them side by side. */
const throat = (hz, db, width) => Object.fromEntries(['a', 'e', 'i', 'o', 'u'].map((vowel, v) => [vowel, hz[v].map((f, n) => [f, db[v][n], width[v][n]])]));
export const THROATS = {
  tenor: throat(
    [[650, 1080, 2650, 2900, 3250], [400, 1700, 2600, 3200, 3580], [290, 1870, 2800, 3250, 3540], [400, 800, 2600, 2800, 3000], [350, 600, 2700, 2900, 3300]],
    [[0, -6, -7, -8, -22], [0, -14, -12, -14, -20], [0, -15, -18, -20, -30], [0, -10, -12, -12, -26], [0, -20, -17, -14, -26]],
    [[80, 90, 120, 130, 140], [70, 80, 100, 120, 120], [40, 90, 100, 120, 120], [40, 80, 100, 120, 120], [40, 60, 100, 120, 120]]),
  alto: throat(
    [[800, 1150, 2800, 3500, 4950], [400, 1600, 2700, 3300, 4950], [350, 1700, 2700, 3700, 4950], [450, 800, 2830, 3500, 4950], [325, 700, 2530, 3500, 4950]],
    [[0, -4, -20, -36, -60], [0, -24, -30, -35, -60], [0, -20, -30, -36, -60], [0, -9, -16, -28, -55], [0, -12, -30, -40, -64]],
    [[80, 90, 120, 130, 140], [60, 80, 120, 150, 200], [50, 100, 120, 150, 200], [70, 80, 100, 130, 135], [50, 60, 170, 180, 200]]),
};
/** Vowels without a table row of their own lie between two that have one. */
export const THROAT_MIXES = { ä: ['a', 'e'], ö: ['e', 'o'], ü: ['i', 'u'], ã: ['a', 'a'], õ: ['o', 'o'], ẽ: ['e', 'e'] };

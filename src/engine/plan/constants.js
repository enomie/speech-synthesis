// Levels and timings of the frame planning.
export const BREATH_LEVEL = 0.5; // breath noise in voiced sounds: this share of the voice's breath value, scaled by tuning.breath
export const DROP_SHARE = 0.6; // share of a phone's own pitch fall that is kept: the sentence melody carries the rest
export const R_EMPHASIS = { loudness: 0.15, thirdFormant: 0.35 }; // extra loudness and third formant of an r, scaled by tuning.liquid
export const VIBRATO = { depth: 0.011, minDuration: 0.14 }; // slow pitch wave on held vowels
export const STOP_CLOSURE = 0.5; // share of a stop that is closure (voice bar or silence) before the burst
export const FRICATIVE_VOICE = 0.35; // level of the voice in a voiced fricative (v z zh): a weak buzz under the noise
export const FRICATIVE_FIRST_FORMANT = 300; // its first formant stays low like a voice bar; a high one would make the buzz sound like a vowel (a quack)
export const NASAL = { level: 0.55, damping: 1.6, vowelLevel: 0.85, vowelDamping: 1.5 }; // a nasal murmur is quieter than a vowel and its resonances are wide (muffled)
export const NASAL_BRANCH = { pole: 270, zero: { m: 1000, n: 1500, default: 1800 }, mix: 1, vowelMix: 0.45 }; // nasal side branch: pole Hz, zero Hz by place (lips, tongue tip, others), share of it in a nasal and in a nasal vowel; scaled by tuning.nasal
export const CLEAR_CONSONANT = { // voiced consonants in the clear voice: levels of their own three formants (the two above stay silent) and the widths
  widths: [90, 110, 170, 250, 300],
  nasal: [0.6, 0.04, 0.012, 0, 0], // a hum: nearly all of it low
  stop: [1.5, 0.08, 0.02, 0, 0], // the voice bar behind closed lips or tongue
  fricative: [1, 0.15, 0.05, 0, 0], // the buzz under the noise
  other: [1.3, 0.4, 0.15, 0, 0], // l r w j
};
export const SHOUT = { pitch: 0.8, onset: 0.85, crest: 1.1, fall: 0.85, crestAt: 0.3, firstFormant: 0.08, rough: 0.7, loudness: 0.15 }; // a shouted vowel: how much higher, its pitch arch (start, top, end), wider mouth, strain; scaled by the phone's shout and tuning.shout
export const NASAL_RELEASE = 0.03; // seconds a vowel after a nasal takes to reach its formants: this glide is what tells m from n (the second formant starts at the place of the nasal)
export const R_OPENING = 0.5; // clear voice: how far the first formant of an r follows the vowel next to it; a closed r between open vowels sweeps like a quack
export const TRILL_PERIOD = 0.045; // seconds per tap of a trilled rr
export const QUICK_ONSET = 0.01; // seconds a sound after a consonant takes to reach its formants: slow glides would sound like a quack
export const FINAL_STOP = { burst: 1.2, puff: 1.5, length: 1.2 }; // a stop before a pause (hap!) is released audibly: stronger burst, bigger puff, longer
// Where the burst of a stop sits (centre Hz, width as Q, how fast it dies away in s, how long the breath lasts in s): lips p b, back of the tongue k g, tongue tip t d.
// Never a narrow high hiss: that sounds like a hi-hat.
export const STOP_PLACE = { lips: { freq: 800, q: 0.6, decay: 0.005, breath: 0.025 }, back: { freq: 1900, q: 0.7, decay: 0.006, breath: 0.04 }, tip: { freq: 2800, q: 0.5, decay: 0.004, breath: 0.03 } };
export const stopPlace = (symbol) => (['t', 'd'].indexOf(symbol) !== -1 ? STOP_PLACE.tip : ['k', 'g', 'q'].indexOf(symbol) !== -1 ? STOP_PLACE.back : STOP_PLACE.lips);
export const VOICE_BAR = 0.18; // voicing level during the closure of b d g
export const BURST_LEVEL = 0.11; // level of the burst of p t k; a voiced stop (b d g) opens with this share of it, scaled by tuning.burst
export const VOICED_BURST = 0.6;
export const ASPIRATION = 1; // breath after the burst of p t k, relative to the voice's intensity (it runs through the formants of the next vowel)
export const EFFORT = { pitch: 0.08, highs: 0.6, softBreath: 0.25, strain: 0.3, perIntensity: 1.2 }; // effort 1: higher, stronger upper formants, strain; effort -1: lower, softer, breathy; perIntensity: how much a louder call adds by itself
export const ONSET = { softSeconds: 0.09, hardSeconds: 0.035, breath: 0.45, punch: 0.45, pitch: 0.05 }; // start of a phrase: length of a breathy and of a hard attack, breath of the one, extra loudness and pitch of the other
export const RELEASE = { seconds: 0.14, pitch: 0.18, voice: 0.6, breath: 0.3 }; // end of a phrase: how long, how far the pitch sinks and the voice fades, breath that takes over

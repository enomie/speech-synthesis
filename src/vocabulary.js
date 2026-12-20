// Project vocabulary: ONE canonical name per concept.
// Rule: check here before naming anything new; add the term here BEFORE using it in code.
// Code imports from this file, so names cannot drift.

/** Domain terms. Key = canonical code name, value = meaning (short, no concrete values). */
export const TERMS = {
  voice: 'The speaking synthesizer instance (text in, sound out). Not: speaker, talker.',
  host: 'The audio environment a voice plays in (context, buses, noise buffer, reverb). Not: engine, player.',
  gender: 'Voice type, male or female. Not: sex, voiceType.',
  grunt: 'A short spoken utterance (word or exclamation) made by the voice. Not: sound, shout.',
  phrase: 'A grunt text from a fixed list, tagged with the impact range it fits. Not: line, sentence.',
  phone: 'One phonetic unit (vowel, consonant or pause) with its timing and formants. Not: phoneme, sound unit.',
  formant: 'A resonance frequency band of a vowel. Not: resonance, band.',
  impact: 'A hit of a given strength (0..1) that triggers a fitting phrase. Not: hit, collision.',
  intensity: 'Loudness scale of a grunt. Not: volume, loudness.',
  pitchScale: 'Factor that shifts the voice pitch (heavier = lower). Not: pitchFactor, tone.',
  melody: 'The pitch course over a clause (slow fall, declination), on top of each phone\'s own pitch. Not: intonation curve, contour.',
  tuning: 'Live knobs (0 = off, 1 = default) for melody, vibrato and jitter, set from the playground. Not: settings, config.',
  vibrato: 'Slow regular pitch wave on a held vowel. Not: tremolo, wobble.',
  jitter: 'Tiny random pitch wobble that keeps the voice from sounding machine-made. Not: noise, shake.',
  playground: 'The browser page to try, tweak and listen to the voice. Not: demo, sandbox.',
};

/** Canonical parameter / field names. Same concept = same name everywhere. */
export const PARAMS = {
  text: 'text',
  gender: 'gender',
  intensity: 'intensity',
  pitchScale: 'pitchScale',
  force: 'force', // cut in over a running grunt
  strength: 'strength', // impact strength 0..1
};

/** Canonical action verbs of the voice API. One verb per operation. */
export const ACTIONS = {
  say: 'say',
  impact: 'impact',
  jump: 'jump',
  splat: 'splat',
  init: 'init',
  setMuted: 'setMuted',
};

/** Grunts and test sentences are written phonetically, the way the voice reads letters: "hau" not "how", "autsch" not "ouch". Vowels a e i o u y, doubled = held; ai au ei ey ou glide; sh tsch zh kh ng th are single sounds. */

/** The 12 ready-made grunts shown as buttons in the playground. */
export const GRUNT_BUTTONS = ['autsch!', 'uuf', 'hey!', 'ukh', 'aarg!', 'help!', 'wii!', 'hap!', 'nooo!', 'bleg', 'mama!', 'aaarg!'];

/** Test sentences for the melody section of the playground: statement, question, stress, a long clause chain. */
export const TEST_SENTENCES = ['oo noo, help mii pliiz.', 'riili?', 'aaarg! autsch! thet hert.', 'helo mai frend, hau ar yu tudey?', 'nooo, pliiz noo mor.'];

/** Allowed values of gender. */
export const GENDERS = ['male', 'female'];

/** EN -> DE translations of domain terms (UI language switcher). */
export const TERMS_DE = {
  voice: 'Stimme',
  host: 'Audio-Umgebung',
  gender: 'Geschlecht',
  grunt: 'Grunzer',
  phrase: 'Phrase',
  phone: 'Laut',
  formant: 'Formant',
  impact: 'Aufprall',
  intensity: 'Intensität',
  pitchScale: 'Tonhöhen-Faktor',
  melody: 'Satzmelodie',
  tuning: 'Regler',
  vibrato: 'Vibrato',
  jitter: 'Jitter',
  playground: 'Spielwiese',
};

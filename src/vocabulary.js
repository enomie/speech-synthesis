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

/** The 12 ready-made grunts shown as buttons in the playground. */
export const GRUNT_BUTTONS = ['ouch!', 'oof', 'hey!', 'ugh', 'argh!', 'help!', 'whee!', 'hup!', 'nooo!', 'blegh', 'mama!', 'aaargh!'];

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
  playground: 'Spielwiese',
};

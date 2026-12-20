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
  umlaut: 'The vowel written ä, ö or ü: a vowel of its own with its own formants, not a glide of two letters. Not: diaeresis vowel, mutated vowel.',
  tuning: 'Live knobs (0 = off, 1 = default) for melody, vibrato and jitter, set from the playground. Not: settings, config.',
  glottal: 'The shape of the voice source: a soft pulse like real vocal folds instead of a raw saw wave. Not: waveform, oscillator.',
  breathiness: 'Breath noise mixed into voiced sounds. Not: hiss, air.',
  tractSize: 'Length of the vocal tract: longer = lower formants; follows gender and a deeper pitchScale. Not: head size, formantShift.',
  liquid: 'The r and l sounds. Not: semivowel, approximant.',
  burst: 'The short noise puff when a stop sound (b d g, p t k) opens. Not: click, pop.',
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

/** Grunts and test sentences are written phonetically, the way the voice reads letters: "hau" not "how", "autsch" not "ouch". One letter = one sound: c, q, x and y are not used (write k, s, ks, j or i). Vowels a e i o u ä ö ü, doubled = held; two vowels glide (ai, ei, oi, au, ou ...), so "ei" is /ei/ and German "ei" is written ai, German "eu" oi. j is the y-sound of "ja". sh tsch zh kh ng th are single sounds. */

/** The 12 ready-made grunts shown as buttons in the playground. */
export const GRUNT_BUTTONS = ['autsch!', 'uuf', 'hei!', 'ukh', 'aarg!', 'help!', 'wii!', 'hap!', 'nooo!', 'bleg', 'mama!', 'aaarg!'];

/** Test sentences for the melody section of the playground: statement, question, stress, a long clause chain. */
export const TEST_SENTENCES = ['oo noo, help mii pliiz.', 'riili?', 'aaarg! autsch! thet hert.', 'helo mai frend, hau ar ju tudei?', 'nooo, pliiz noo mor.'];

/** Test words for the umlaut section: each umlaut next to its plain neighbour vowel, then words. */
/** Test words for the spelling section: the glides and the letters that changed their meaning. */
export const TEST_SPELLING = ['ai ei oi', 'au ou eu', 'ja je jo ju', 'taksi', 'hoizer', 'kat sat'];

/** Test words for the consonant section: the g of a growl, the r after a vowel. */
export const TEST_CONSONANTS = ['aarg!', 'aaarg!', 'ag ig ug', 'mor.', 'pliiz noo mor.', 'rai rau rei', 'bad dag gab'];

/** Test texts for the voice quality section: held vowels, nasals, breathy sounds, a sentence. Also try the gender and pitch scale above. */
export const TEST_QUALITY = ['aa ee ii oo uu', 'mama mimi mumu', 'hoo hoo hoo!', 'haa, sshh, hooo', 'oo noo, hau ar ju?'];

export const TEST_UMLAUTS = ['ii üü uu', 'ee ää aa', 'oo öö uu', 'müde', 'shöön', 'bääre', 'hüüte', 'häuzer'];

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
  umlaut: 'Umlaut',
  tuning: 'Regler',
  glottal: 'Stimmlippen-Quelle',
  breathiness: 'Hauchigkeit',
  tractSize: 'Vokaltrakt-Größe',
  liquid: 'Fließlaut',
  burst: 'Knall',
  vibrato: 'Vibrato',
  jitter: 'Jitter',
  playground: 'Spielwiese',
};

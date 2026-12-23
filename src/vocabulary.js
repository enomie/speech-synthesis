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
  frame: 'One time step (a few milliseconds) of all voice parameters; the synth core renders a list of frames to samples. Not: tick, slice.',
  languageSample: 'A short sentence in one language: shown with its native text, spoken from its phonetic spelling. Not: translation, example.',
  glottal: 'The shape of the voice source: a soft pulse like real vocal folds instead of a raw saw wave. Not: waveform, oscillator.',
  breathiness: 'Breath noise mixed into voiced sounds. Not: hiss, air.',
  tractSize: 'Length of the vocal tract: longer = lower formants; follows gender and a deeper pitchScale. Not: head size, formantShift.',
  hiss: 'Loudness and brightness of the sibilants (s, sh, z). Not: noise, sibilance.',
  nasal: 'The nose branch of the voice: a notch and an extra low resonance that make m, n, ng and nasal vowels sound nasal. Not: nasalization, murmur.',
  spectrogram: 'Picture and table of how loud each frequency is over time, for the last analysed text; a listening aid in the playground. Not: sonogram, analyser.',
  bandLimit: 'Steep lowpass on the whole output: nothing above the speech band reaches the ear. Not: cutoff, filter.',
  presence: 'The energy of a voice above its main formants: without it the voice sounds muffled. Not: brilliance, treble.',
  shout: 'A held vowel before "!": higher, with a pitch arch, sharper and strained. Not: scream, yell.',
  referenceSample: 'A free recording of a real voice, only used to compare measures with the synth; never shipped. Not: sample, asset.',
  voiceSource: 'What the vocal folds deliver before the vowel shapes it, as measured: harmonicTilt (H1 - H2), harmonicsToNoise, jitter, shimmer. Not: excitation, timbre.',
  timbre: 'The colour of a sound independent of its loudness; timbreDistance says how far two are apart. Not: tone, color.',
  vowelSpan: 'A stretch of a recording where one vowel is held steadily. Not: segment, slice.',
  grain: 'A little breath noise on vowels, as real voices have it. Not: roughness, dirt.',
  lean: 'How far the extra fundamental of the clear male voice is taken back, so it sounds less soft. Not: body, thinness.',
  tempo: 'How fast an utterance is spoken (factor on all times, 1 = normal). Not: speed, rate.',
  roughness: 'A growl on the voice: uneven periods, noise and flutter. Not: croak (the # mark), rough (strain of a shout).',
  knobSwitch: 'A playground control that is only on or off, not a slider. Not: toggle, checkbox.',
  bodySize: 'How big the speaker sounds (factor on the vocal tract, 1 = normal), independent of gender and pitch. Not: tractSize (follows gender and pitchScale).',
  whisper: 'Breath in place of the voice.',
  wobble: 'A wide, quick pitch wave on every voiced sound (the $ mark or the knob). Not: vibrato (slight, on held vowels).',
  drift: 'Slow random wandering of pitch, loudness and formants. Not: jitter (fast, per period).',
  onset: 'How a phrase starts: soft and breathy or hard.',
  release: 'How a phrase ends: the voice sinks and runs out into breath.',
  effort: 'How hard the speaker works: relaxed (soft, breathy) or pressed (higher, brighter). Follows intensity too.',
  knobGroup: 'Sliders of the playground that act on the same part of the sound, shown under one heading. Not: category, section (that is a sound section).',
  clearVoice: 'The voice with its formants side by side and no frication noise on the vowels, instead of the cascade. Not: opera voice, singer.',
  throat: 'The formant table of a singing voice type (tenor, alto) used by the clear voice. Not: timbre, preset.',
  saw: 'A saw wave as the source of the clear voice instead of the glottal pulse, to compare. Not: oscillator.',
  sign: 'A keyboard character that is not a letter but changes or adds sound. Not: symbol (that names a phone), command.',
  mark: 'A sign that changes the sound right before it. Not: modifier.',
  pair: 'Two signs that change everything between them. Not: bracket, block.',
  noise: 'A sound a mouth makes without speaking: click, lip flutter, breath in. Not: effect.',
  pauseSign: 'A sign that ends a word or clause and can shape what came before. Not: punctuation.',
  renderCache: 'Keeps rendered samples so each is computed once. Not: pool, buffer.',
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
  preload: 'preload',
};

/** Grunts and test sentences are written phonetically, the way the voice reads letters: "hau" not "how", "autsh" not "ouch". One letter = one sound: c, q, x and y are not used (write k, s, ks, j or i). Vowels a e i o u ä ö ü, doubled = held; two vowels glide (ai, ei, oi, au, ou ...), so "ei" is /ei/ and German "ei" is written ai, German "eu" oi. j is the y-sound of "ja". sh tsh zh dzh ts kh gh ng ny th are single sounds, each with exactly one spelling (sch, tsch, dsch, dj, tz and nj are only accepted as plain spelling and rewritten to those) (gh is the voiced back fricative, also the French r). a, e or o followed by q (before a consonant or the end) is a nasal vowel, any other q is the pharyngeal h of Arabic (the voice itself uses the symbols ã õ ẽ ħ; only these typeable spellings are written), rr is a trilled r. */

/**
 * One sentence in five languages for the languages panel: `text` is what a reader sees (native writing), `phonetic` is what the voice is given,
 * written in the voice's own letters so it sounds right in that language (see the spelling rules above).
 */
export const LANGUAGES = [
  { key: 'en', name: 'English', text: 'Hello, how are you?', phonetic: 'helo+u, hau aa+r juu?', direction: 'ltr' },
  { key: 'de', name: 'Deutsch', text: "Hallo, wie geht's dir?", phonetic: 'ha+lo, vii gee+ts diia?', direction: 'ltr' },
  { key: 'es', name: 'Español', text: 'Hola, ¿cómo estás?', phonetic: 'o+la, ko+mo estaa+s?', direction: 'ltr' },
  { key: 'fr', name: 'Français', text: 'Bonjour, comment ça va ?', phonetic: 'boqzhuu+gh, komaq= sa va+?', direction: 'ltr' },
  { key: 'ar', name: 'العربية', text: 'مرحبا، كيف حالك؟', phonetic: 'ma+rrqaba, kii+f qaa+lak?', direction: 'rtl' },
];

/**
 * The sliders of the playground, in knob groups that follow the sound from the speaker to the output.
 * `tuning` knobs set voice.tuning[key] (off value: `off`, else 0; start value: `value`); the others are arguments of say. label = i18n key.
 * `isSwitch`: on/off only (value 1 or 0), shown as a switch instead of a slider.
 */
export const KNOB_GROUPS = [
  { key: 'speaker', label: 'knobGroups.speaker', knobs: [
    { key: 'pitchScale', label: 'voice.pitchScale', min: 0.7, max: 1.4, step: 0.01, value: 1, tuning: false },
    { key: 'size', label: 'knobs.size', min: 0, max: 1.5, step: 0.1, value: 1, tuning: true },
    { key: 'bodySize', label: 'knobs.bodySize', min: 0.6, max: 1.6, step: 0.05, value: 1, off: 1, tuning: true },
    { key: 'intensity', label: 'voice.intensity', min: 0.5, max: 1.3, step: 0.05, value: 1, tuning: false },
  ] },
  { key: 'expression', label: 'knobGroups.expression', knobs: [
    { key: 'tempo', label: 'knobs.tempo', min: 0.5, max: 2, step: 0.05, value: 1, off: 1, tuning: true },
    { key: 'melody', label: 'knobs.melody', min: 0, max: 2, step: 0.1, value: 1, tuning: true },
    { key: 'shout', label: 'knobs.shout', min: 0, max: 1.5, step: 0.1, value: 1, tuning: true },
    { key: 'wobble', label: 'knobs.wobble', min: 0, max: 2, step: 0.1, value: 0, tuning: true },
    { key: 'onset', label: 'knobs.onset', min: -1, max: 1, step: 0.1, value: 0, tuning: true },
    { key: 'release', label: 'knobs.release', min: 0, max: 1.5, step: 0.1, value: 0, tuning: true },
    { key: 'effort', label: 'knobs.effort', min: -1, max: 1, step: 0.1, value: 0, tuning: true },
    { key: 'vibrato', label: 'knobs.vibrato', min: 0, max: 3, step: 0.1, value: 1, tuning: true },
  ] },
  { key: 'source', label: 'knobGroups.source', knobs: [
    { key: 'roughness', label: 'knobs.roughness', min: 0, max: 2, step: 0.1, value: 0, tuning: true },
    { key: 'glottal', label: 'knobs.glottal', min: 0, max: 2, step: 0.1, value: 1, tuning: true },
    { key: 'breath', label: 'knobs.breath', min: 0, max: 4, step: 0.1, value: 0, tuning: true },
    { key: 'grain', label: 'knobs.grain', min: 0, max: 2, step: 0.1, value: 1, tuning: true },
    { key: 'whisper', label: 'knobs.whisper', min: 0, max: 1, step: 0.05, value: 0, tuning: true },
    { key: 'drift', label: 'knobs.drift', min: 0, max: 3, step: 0.1, value: 1, tuning: true },
    { key: 'jitter', label: 'knobs.jitter', min: 0, max: 4, step: 0.1, value: 1, tuning: true },
  ] },
  { key: 'consonants', label: 'knobGroups.consonants', knobs: [
    { key: 'burst', label: 'knobs.burst', min: 0, max: 3, step: 0.1, value: 1, tuning: true },
    { key: 'hiss', label: 'knobs.hiss', min: 0, max: 2, step: 0.1, value: 1, tuning: true },
    { key: 'liquid', label: 'knobs.liquid', min: 0, max: 3, step: 0.1, value: 1, tuning: true },
    { key: 'nasal', label: 'knobs.nasal', min: 0, max: 2, step: 0.1, value: 1, tuning: true },
  ] },
  { key: 'color', label: 'knobGroups.color', knobs: [
    { key: 'presence', label: 'knobs.presence', min: 0, max: 2, step: 0.1, value: 0, tuning: true },
    { key: 'lean', label: 'knobs.lean', min: 0, max: 1.5, step: 0.1, value: 1, tuning: true },
    { key: 'band', label: 'knobs.band', isSwitch: true, value: 1, tuning: true },
  ] },
];

/** All sliders in page order. */
export const KNOBS = KNOB_GROUPS.flatMap((group) => group.knobs);

/** The 12 ready-made grunts shown as buttons in the playground. */
export const GRUNT_BUTTONS = ['autsh!', 'uuf', 'hei!', 'ukh', 'aarg!', 'help!', 'wii!', 'hap!', 'nooo!', 'bleg', 'mama!', 'aaarg!'];

/** Test sentences for the melody section of the playground: statement, question, stress, a long clause chain. */
export const TEST_SENTENCES = ['paarti! paarti? paarti.', 'hap! hap? hap.', 'oo noo, help mii pliiz.', 'riili?', 'aaarg! autsh! thet hert.', 'helo mai frend, hau ar ju tudei?', 'nooo, pliiz noo mor.'];

/** Test words for the umlaut section: each umlaut next to its plain neighbour vowel, then words. */
/** Test words for the spelling section: the glides and the letters that changed their meaning. */
export const TEST_SPELLING = ['ai ei oi', 'au ou eu', 'ja je jo ju', 'taksi', 'hoizer', 'kat sat'];

/** Test words for the consonant section: the g of a growl, the r after a vowel. */
export const TEST_CONSONANTS = ['aarg!', 'aaarg!', 'ag ig ug', 'mor.', 'pliiz noo mor.', 'rai rau rei', 'bad dag gab'];

/** Test texts for the voice quality section: held vowels, nasals, breathy sounds, a sentence. Also try the gender and pitch scale above. */
export const TEST_QUALITY = ['aa ee ii oo uu', 'mama mimi mumu', 'hoo hoo hoo!', 'haa, sshh, hooo', 'oo noo, hau ar ju?'];

/** Test texts for the nasal section: m n ng between vowels, nasal vowels, words with several nasals. */
export const TEST_NASALS = ['mamama nanana', 'maa naa ngaa', 'mim nin num', 'boq maq', 'mama mimi mumu', 'nain nain, namen manen'];

/** Texts for the spectrogram section: one consonant between two long vowels, so its spectrum can be read on its own. */
export const TEST_SPECTROGRAM = ['aasaa', 'aashaa', 'aaraa', 'aamaa', 'aanaa', 'aafaa', 'aatsaa', 'aakaa'];

/** Texts for the band limit section: sounds with energy high up, to hear what the lowpass takes away (switch it off and on). */
export const TEST_BAND = ['aasaa', 'aashaa', 'aafaa', 'aatsaa', 'sss shh ff', 'hap! hap? hap.'];

export const TEST_UMLAUTS = ['ii üü uu', 'ee ää aa', 'oo öö uu', 'müde', 'shöön', 'bääre', 'hüüte', 'häuzer'];

/** Texts for the tempo section: short grunts and a longer sentence. */
export const TEST_TEMPO = ['autsh!', 'oo noo!', 'hap! hap? hap.', 'helo mai frend, hau ar ju tudei?'];

/** Texts for the roughness section: held vowels and growly grunts. */
export const TEST_ROUGHNESS = ['aaaa!', 'oooo', 'aarg!', 'ghaaa', 'nooo!', 'mm'];

/** Texts for the body size, whisper and wobble sections. */
export const TEST_BODY_SIZE = ['hoo hoo!', 'helo mai frend', 'aarg!', 'wii!'];
export const TEST_WHISPER = ['helo, hau ar ju?', 'pst! kom hiir', 'oo noo', 'haha'];
export const TEST_WOBBLE = ['aaaa', 'oooo', 'uuuu!', 'mama!', 'nooo!'];

/** Texts for the drift, onset, release and effort sections. */
export const TEST_DRIFT = ['aaaaaaaa', 'oooooooo', 'mmmmmm', 'helooo'];
export const TEST_ONSET = ['aa!', 'oo', 'hei!', 'au!', 'uuf'];
export const TEST_RELEASE = ['aaaa', 'oooo', 'mama', 'oo noo', 'ha ha ha'];
export const TEST_EFFORT = ['au!', 'hei!', 'aaaa', 'oo noo!', 'helo mai frend'];

/** Texts for the shout section: held vowels as a shout, next to the same as a statement; game words. */
export const TEST_SHOUT = ['aaaa!', 'aaaa.', 'jaaaa!', 'nooooo!', 'huraaa!', 'wiiiii!', 'maama!', 'goo!'];

/** Texts for the clear voice section: held vowels, glides, words. */
export const TEST_CLEAR = ['aaaa', 'eeee', 'iiii', 'oooo', 'uuuu', 'aaeeiioouu', 'aaaa!', 'mamaa', 'halooo', 'mama nana', 'lala rara', 'wawa jaja', 'aazaa aavaa', 'baba dada gaga'];

/** Texts for the texture section: held vowels and words, to compare with the grain and lean controls on and off. */
export const TEST_TEXTURE = ['aaaa', 'oooo', 'uuuu', 'aaaa!', 'mama', 'halooo', 'hoo hoo hoo!'];

/** Everyday test words for the playground, in phonetic spelling. */
export const TEST_WORDS = ['rats fats', 'kuul!', 'paarti! paarti? paarti.', 'ha! ha! ha! ha! ha!', 'sori', 'salaami', 'minimum', 'mom',
  'juhuu!', 'ups!', 'okei', 'tshüs', 'dangke', 'banaane', 'shokolaade', 'krokodail', 'pitsa', 'wau wau!'];

/** Texts for the signs section: marks, pairs and noises (table: src/engine/text/symbols.js). */
export const TEST_SIGNS = ['nooo>$!', 'noo', 'noo>>', 'noo<<', 'hei+!', 'ha=a ha', 'uuuh$', 'aaa#', '(hei du) helo', '"nain" nain', 'mm* mm*', '%', '& huu!', 'aaa#< (hilfe) %'];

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
  frame: 'Zeitschritt',
  languageSample: 'Sprachprobe',
  glottal: 'Stimmlippen-Quelle',
  breathiness: 'Hauchigkeit',
  tractSize: 'Vokaltrakt-Größe',
  hiss: 'Zischen',
  grain: 'Körnung',
  lean: 'Schlankheit',
  nasal: 'Nasenklang',
  spectrogram: 'Spektrogramm',
  bandLimit: 'Bandbegrenzung',
  presence: 'Präsenz',
  shout: 'Schrei',
  referenceSample: 'Vergleichsaufnahme',
  voiceSource: 'What the vocal folds deliver before the vowel shapes it, as measured: harmonicTilt (H1 - H2), harmonicsToNoise, jitter, shimmer. Not: excitation, timbre.',
  timbre: 'The colour of a sound independent of its loudness; timbreDistance says how far two are apart. Not: tone, color.',
  vowelSpan: 'A stretch of a recording where one vowel is held steadily. Not: segment, slice.',
  tempo: 'Tempo',
  roughness: 'Rauheit',
  knobSwitch: 'Schalter',
  bodySize: 'Körpergröße',
  whisper: 'Flüstern',
  wobble: 'Wackeln',
  drift: 'Schwankung',
  onset: 'Einsatz',
  release: 'Ausklang',
  effort: 'Anstrengung',
  knobGroup: 'Reglergruppe',
  clearVoice: 'Klare Stimme',
  throat: 'Kehle',
  saw: 'Sägezahn',
  sign: 'Zeichen',
  mark: 'Markierung',
  pair: 'Klammerpaar',
  noise: 'Geräusch',
  pauseSign: 'Pausenzeichen',
  renderCache: 'Zwischenspeicher',
  liquid: 'Fließlaut',
  burst: 'Knall',
  vibrato: 'Vibrato',
  jitter: 'Jitter',
  playground: 'Spielwiese',
};

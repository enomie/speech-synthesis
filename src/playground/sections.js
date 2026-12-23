// The sound sections of the playground, one per feature, in page order. A new section is added here (texts in vocabulary.js, title and hint in locales/).
import * as V from '../vocabulary.js';

export const SECTIONS = [
  { key: 'grunts', texts: V.GRUNT_BUTTONS, hasHint: false },
  { key: 'words', texts: V.TEST_WORDS, hasHint: false },
  { key: 'signs', texts: V.TEST_SIGNS },
  { key: 'clear', texts: V.TEST_CLEAR },
  { key: 'texture', texts: V.TEST_TEXTURE },
  { key: 'quality', texts: V.TEST_QUALITY },
  { key: 'melody', texts: V.TEST_SENTENCES },
  { key: 'tempo', texts: V.TEST_TEMPO },
  { key: 'roughness', texts: V.TEST_ROUGHNESS },
  { key: 'bodySize', texts: V.TEST_BODY_SIZE },
  { key: 'whisper', texts: V.TEST_WHISPER },
  { key: 'wobble', texts: V.TEST_WOBBLE },
  { key: 'drift', texts: V.TEST_DRIFT },
  { key: 'onset', texts: V.TEST_ONSET },
  { key: 'release', texts: V.TEST_RELEASE },
  { key: 'effort', texts: V.TEST_EFFORT },
  { key: 'shout', texts: V.TEST_SHOUT },
  { key: 'consonants', texts: V.TEST_CONSONANTS },
  { key: 'nasals', texts: V.TEST_NASALS },
  { key: 'umlauts', texts: V.TEST_UMLAUTS },
  { key: 'spelling', texts: V.TEST_SPELLING },
  { key: 'band', texts: V.TEST_BAND },
  { key: 'spectrogram', texts: V.TEST_SPECTROGRAM, hasHint: false },
];

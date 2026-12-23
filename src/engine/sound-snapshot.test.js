// Safety net of the rebuild: every test text must keep sounding exactly as before. Removed when the rebuild is done.
import { it, expect } from 'vitest';
import { createHash } from 'node:crypto';
import { createVoice } from './voice.js';
import * as V from '../vocabulary.js';

const texts = [...new Set([V.GRUNT_BUTTONS, V.TEST_SENTENCES, V.TEST_WORDS, V.TEST_SPELLING, V.TEST_CONSONANTS, V.TEST_QUALITY, V.TEST_NASALS, V.TEST_SPECTROGRAM, V.TEST_BAND, V.TEST_UMLAUTS, V.TEST_SHOUT, V.TEST_CLEAR, V.TEST_TEXTURE, V.LANGUAGES.map((l) => l.phonetic),
  ['how are you', 'Schade, Junge! tschüss', 'hmpf brrt', 'Autsch! Ouch? wow.']].flat())];

it('sounds like before the rebuild', () => {
  const voice = createVoice({}), hashes = {};
  for (const [name, tuning] of [['clear', {}], ['old', { clear: 0 }]]) {
    Object.assign(voice.tuning, { clear: 1 }, tuning);
    for (const gender of ['male', 'female']) for (const text of texts) {
      let seed = 1;
      const { samples } = voice.render(text, gender, 1, 1, 16000, () => (seed = seed * 16807 % 2147483647) / 2147483647);
      hashes[`${name} ${gender} ${text}`] = createHash('sha1').update(new Uint8Array(samples.buffer)).digest('hex').slice(0, 12);
    }
  }
  expect(hashes).toMatchSnapshot();
}, 60000);

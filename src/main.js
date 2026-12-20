// Playground bootstrap: wires the page to the voice. Audio starts on the first click (browser autoplay rule).
import { createAudioHost } from './engine/audio-host.js';
import { createVoice } from './engine/voice.js';
import { applyTranslations } from './i18n.js';
import { GRUNT_BUTTONS, TEST_SENTENCES, TEST_CONSONANTS, TEST_QUALITY, TEST_SPELLING, TEST_UMLAUTS } from './vocabulary.js';

const host = createAudioHost();
const voice = createVoice(host);
const $ = (id) => document.getElementById(id);
const num = (id) => Number($(id).value);

function startAudio() { host.init(); }

function sayText() {
  startAudio();
  const text = $('text').value;
  $('phones').textContent = voice.phones(text).map((p) => p.symbol).join(' ');
  voice.say(text, $('gender').value, num('intensity'), num('pitchScale'), true);
}

$('start').addEventListener('click', startAudio);
$('say').addEventListener('click', sayText);
for (const text of GRUNT_BUTTONS) {
  const button = document.createElement('button');
  button.textContent = text;
  button.addEventListener('click', () => { $('text').value = text; sayText(); });
  $('grunts').append(button);
}
for (const [list, container] of [[TEST_SENTENCES, 'sentences'], [TEST_QUALITY, 'quality'], [TEST_CONSONANTS, 'consonants'], [TEST_SPELLING, 'spelling'], [TEST_UMLAUTS, 'umlauts']]) {
  for (const text of list) {
    const button = document.createElement('button');
    button.textContent = text;
    button.addEventListener('click', () => { $('text').value = text; sayText(); });
    $(container).append(button);
  }
}
for (const knob of ['melody', 'vibrato', 'jitter', 'burst', 'liquid', 'glottal', 'breath', 'size']) {
  $('tune-' + knob).addEventListener('input', (e) => { voice.tuning[knob] = Number(e.target.value); });
}
$('tune-off').addEventListener('click', () => { // A/B: the plain voice without melody, vibrato and jitter
  for (const knob of ['melody', 'vibrato', 'jitter']) { $('tune-' + knob).value = 0; voice.tuning[knob] = 0; }
  sayText();
});
$('language').addEventListener('change', (e) => applyTranslations(document, e.target.value));
applyTranslations(document, 'en');

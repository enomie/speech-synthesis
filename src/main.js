// Playground bootstrap: wires the page to the voice. Audio starts on the first click (browser autoplay rule).
import { createAudioHost } from './engine/audio-host.js';
import { createVoice } from './engine/voice.js';
import { createSpectrogramPanel } from './analysis/spectrogram-panel.js';
import { applyTranslations } from './i18n.js';
import { KNOBS, LANGUAGES, GRUNT_BUTTONS, TEST_SENTENCES, TEST_CONSONANTS, TEST_QUALITY, TEST_SPELLING, TEST_UMLAUTS, TEST_NASALS, TEST_SPECTROGRAM, TEST_BAND, TEST_SHOUT, TEST_CLEAR, TEST_TEXTURE, TEST_WORDS } from './vocabulary.js';

const host = createAudioHost();
const voice = createVoice(host);
const $ = (id) => document.getElementById(id);
const num = (id) => Number($(id).value);

const spectrogramPanel = createSpectrogramPanel({ render: (text, sampleRate, random) => voice.render(text, $('gender').value, num('knob-intensity'), num('knob-pitchScale'), sampleRate, random) });

function startAudio() { host.init(); }

function sayText() {
  startAudio();
  const text = $('text').value;
  $('phones').textContent = voice.phones(text).map((p) => p.symbol).join(' ');
  voice.say(text, $('gender').value, num('knob-intensity'), num('knob-pitchScale'), true);
  spectrogramPanel.analyze(text); // every sound button shows its spectrogram as it plays
}

$('start').addEventListener('click', startAudio);
$('say').addEventListener('click', sayText);
for (const text of GRUNT_BUTTONS) {
  const button = document.createElement('button');
  button.textContent = text;
  button.addEventListener('click', () => { $('text').value = text; sayText(); });
  $('grunts').append(button);
}
for (const [list, container] of [[TEST_SENTENCES, 'sentences'], [TEST_QUALITY, 'quality'], [TEST_CONSONANTS, 'consonants'], [TEST_SPELLING, 'spelling'], [TEST_UMLAUTS, 'umlauts'], [TEST_NASALS, 'nasals'], [TEST_SPECTROGRAM, 'spectrogram-tests'], [TEST_BAND, 'band'], [TEST_SHOUT, 'shout'], [TEST_CLEAR, 'clear'], [TEST_TEXTURE, 'texture'], [TEST_WORDS, 'words']]) {
  for (const text of list) {
    const button = document.createElement('button');
    button.textContent = text;
    button.addEventListener('click', () => { $('text').value = text; sayText(); });
    $(container).append(button);
  }
}
function setKnob(knob, value) {
  $('knob-' + knob.key).value = value;
  $('knob-' + knob.key + '-value').textContent = value;
  if (knob.tuning) voice.tuning[knob.key] = Number(value);
}
for (const knob of KNOBS) {
  const label = document.createElement('label'), name = document.createElement('span'), input = document.createElement('input'), shown = document.createElement('output');
  name.dataset.i18n = knob.label;
  Object.assign(input, { id: 'knob-' + knob.key, type: 'range', min: knob.min, max: knob.max, step: knob.step, value: knob.value });
  shown.id = 'knob-' + knob.key + '-value'; shown.textContent = knob.value;
  input.addEventListener('input', () => setKnob(knob, input.value));
  label.append(name, input, shown);
  $('knobs').append(label);
}
$('knobs-plain').addEventListener('click', () => { // A/B: the plain voice without any of the tuning effects
  for (const knob of KNOBS) if (knob.tuning) setKnob(knob, 0);
  sayText();
});
$('knobs-reset').addEventListener('click', () => { for (const knob of KNOBS) setKnob(knob, knob.value); });
for (const language of LANGUAGES) {
  const row = document.createElement('div'), name = document.createElement('strong'), text = document.createElement('span'), phonetic = document.createElement('code'), button = document.createElement('button');
  row.className = 'language';
  name.textContent = language.name; name.lang = language.key;
  text.textContent = language.text; text.lang = language.key; text.dir = language.direction; text.className = 'native';
  phonetic.textContent = language.phonetic;
  button.dataset.i18n = 'languages.say';
  button.addEventListener('click', () => { $('text').value = language.phonetic; sayText(); });
  row.append(name, text, phonetic, button);
  $('languages').append(row);
}
$('language').addEventListener('change', (e) => applyTranslations(document, e.target.value));
applyTranslations(document, 'en');

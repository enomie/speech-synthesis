// Playground bootstrap: wires the page to the voice. Audio starts on the first click (browser autoplay rule).
import { createAudioHost } from './engine/audio-host.js';
import { createVoice } from './engine/voice.js';
import { applyTranslations } from './i18n.js';
import { GRUNT_BUTTONS } from './vocabulary.js';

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
$('language').addEventListener('change', (e) => applyTranslations(document, e.target.value));
applyTranslations(document, 'en');

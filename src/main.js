// Playground bootstrap: wires the page to the voice. Audio starts on the first click (browser autoplay rule).
import { createAudioHost } from './engine/audio-host.js';
import { createVoice } from './engine/voice.js';
import { applyTranslations } from './i18n.js';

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
$('impact').addEventListener('click', () => { startAudio(); voice.impact(num('strength'), $('gender').value, num('pitchScale')); });
$('jump').addEventListener('click', () => { startAudio(); voice.jump($('gender').value, num('pitchScale')); });
$('splat').addEventListener('click', () => { startAudio(); voice.splat($('gender').value, num('pitchScale')); });
$('language').addEventListener('change', (e) => applyTranslations(document, e.target.value));
applyTranslations(document, 'en');

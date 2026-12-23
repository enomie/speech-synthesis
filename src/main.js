// Playground bootstrap: wires the page to the voice. Audio starts on the first click (browser autoplay rule).
import { createAudioHost } from './engine/audio-host.js';
import { createVoice } from './engine/voice.js';
import { createSpectrogramPanel } from './analysis/spectrogram-panel.js';
import { applyTranslations } from './i18n.js';
import { KNOBS, KNOB_GROUPS, GRUNT_BUTTONS } from './vocabulary.js';
import { buildSections } from './playground/build-sections.js';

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

function preloadGrunts() { voice.preload(GRUNT_BUTTONS, $('gender').value, num('knob-intensity'), num('knob-pitchScale')); }

$('start').addEventListener('click', () => { startAudio(); preloadGrunts(); });
$('say').addEventListener('click', sayText);
buildSections($('sounds'), (text) => { $('text').value = text; sayText(); });
function setKnob(knob, value) {
  if (knob.isSwitch) $('knob-' + knob.key).checked = Number(value) > 0;
  else {
    $('knob-' + knob.key).value = value;
    $('knob-' + knob.key + '-value').textContent = value;
  }
  if (knob.tuning) voice.tuning[knob.key] = Number(value);
  if (knob.key === 'clear') showModelKnobs();
}
/** Greys out the sliders that have no effect in the current voice model. */
function showModelKnobs() {
  const model = voice.tuning.clear > 0 ? 'clear' : 'cascade';
  for (const knob of KNOBS) if (knob.model) $('knob-' + knob.key).disabled = knob.model !== model;
}
for (const group of KNOB_GROUPS) {
  const heading = document.createElement('h3');
  heading.dataset.i18n = group.label;
  $('knobs').append(heading);
  for (const knob of group.knobs) {
    const label = document.createElement('label'), name = document.createElement('span'), input = document.createElement('input');
    name.dataset.i18n = knob.label;
    input.id = 'knob-' + knob.key;
    label.append(name, input);
    if (knob.isSwitch) {
      Object.assign(input, { type: 'checkbox', role: 'switch', checked: knob.value > 0 });
      input.addEventListener('change', () => setKnob(knob, input.checked ? 1 : 0));
    } else {
      const shown = document.createElement('output');
      Object.assign(input, { type: 'range', min: knob.min, max: knob.max, step: knob.step, value: knob.value });
      shown.id = input.id + '-value'; shown.textContent = knob.value;
      input.addEventListener('input', () => setKnob(knob, input.value));
      label.append(shown);
    }
    $('knobs').append(label);
  }
}
showModelKnobs();
$('knobs-plain').addEventListener('click', () => { // A/B: the plain voice without any of the tuning effects
  for (const knob of KNOBS) if (knob.tuning) setKnob(knob, knob.off ?? 0);
  sayText();
});
$('knobs-reset').addEventListener('click', () => { for (const knob of KNOBS) setKnob(knob, knob.value); });
$('language').addEventListener('change', (e) => applyTranslations(document, e.target.value));
applyTranslations(document, 'en');

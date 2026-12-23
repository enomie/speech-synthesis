// Builds the sound panel from the section list; the language samples come last.
import { LANGUAGES } from '../vocabulary.js';
import { SECTIONS } from './sections.js';

function element(tag, properties = {}, i18n) {
  const node = Object.assign(document.createElement(tag), properties);
  if (i18n) node.dataset.i18n = i18n;
  return node;
}

function section(panel, key, hasHint) {
  const node = element('section');
  node.append(element('h3', {}, key + '.title'));
  if (hasHint) node.append(element('p', { className: 'hint' }, key + '.hint'));
  panel.append(node);
  return node;
}

/** say(text) is called for every click. */
export function buildSections(panel, say) {
  const button = (text, properties = {}, i18n) => {
    const node = element('button', properties, i18n);
    node.addEventListener('click', () => say(text));
    return node;
  };
  for (const { key, texts, hasHint = true } of SECTIONS) {
    const grid = element('div', { className: 'grid' });
    for (const text of texts) grid.append(button(text, { textContent: text }));
    section(panel, key, hasHint).append(grid);
  }
  const list = element('div', { className: 'languages' });
  for (const language of LANGUAGES) {
    const row = element('div', { className: 'language' });
    row.append(
      element('strong', { textContent: language.name, lang: language.key }),
      element('span', { textContent: language.text, lang: language.key, dir: language.direction, className: 'native' }),
      element('code', { textContent: language.phonetic }),
      button(language.phonetic, {}, 'languages.say'),
    );
    list.append(row);
  }
  section(panel, 'languages', true).append(list);
}

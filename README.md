# speech-synthesis

Standalone workbench for the phonetic grunt voice: text is turned into phones and sung through Web Audio (oscillators, formant filters, noise bursts). No sample files. Developed here independently of the game it came from, so it can be improved and tested on its own.

Development-only project: docs are English; the playground UI has EN + DE.

## Run

- `npm install`, then `npm run dev` (port: see `vite.config.js`).
- `npm test` runs the unit tests, `npm run build` runs them first and then writes `dist/`.
- `npm run tree` refreshes `src/src-tree.txt`, `npm run backup` snapshots into `.backups/`.

## Layout

- `index.html` – playground page.
- `src/main.js` – wires the page to the voice.
- `src/engine/voice-data.js` – phoneme data (vowels, consonants, clusters, word rewrites).
- `src/engine/voice.js` – text to phones, scheduling of the sound, phrase lists, voice API.
- `src/engine/audio-host.js` – audio context, master chain, voice bus and reverb, noise buffer.
- `src/vocabulary.js` – canonical names. Read it before writing code.
- `src/i18n.js`, `locales/` – UI texts (EN source, DE translation).
- `scripts/` – tree and backup helpers.

## Rules

- Grunts, phrases and test sentences are written phonetically, see `src/vocabulary.js` for the rules.
- Every voice feature gets its own playground section with test sentences and live knobs (`voice.tuning`).
- Names come from `src/vocabulary.js`; extend it before introducing a new term.
- Docs describe, they do not store values: the code and config are the source of truth.
- Tests sit next to the code (`*.test.js`).
- The build is relative (`dist/` works from any folder).

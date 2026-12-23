# speech-synthesis

Standalone workbench for the phonetic grunt voice: text is turned into phones and rendered to samples by a small formant synth (glottal source, formant resonators, noise), then played through Web Audio. No sample files. Developed here independently of the game it came from, so it can be improved and tested on its own.

The goal is sounds and grunts for children's games: quick to synthesise, buffered, modular and extensible.

Development-only project: docs are English; the playground UI has EN + DE.

## Run

- `npm install`, then `npm run dev` (port: see `vite.config.js`).
- `npm test` runs the unit tests, `npm run build` runs them first and then writes `dist/`.
- `npm run tree` refreshes `src/src-tree.txt`, `npm run backup` snapshots into `.backups/`.

## Layout

- `index.html` – playground page.
- `src/main.js` – wires the page to the voice.
- `src/playground/` – the sound sections of the page, built from one list.
- `src/engine/data/` – sounds, letters, word rewrites, singing tables, voices and phrase lists.
- `src/engine/voice.js` – the public voice API and playback.
- `src/engine/text/` – text to phones: spelling, parser, and the table of all signs (`symbols.js`).
- `src/engine/prosody.js` – timing, stress and sentence melody.
- `src/engine/plan/` – phones to parameter frames (pitch, formants, voicing, noise as tracks that glide across sounds).
- `src/engine/synth/` – frames to samples: voice source, filters, frication. Pure code.
- `src/engine/render-cache.js` – render once, replay.
- `src/engine/audio-host.js` – audio context, master chain, voice bus and reverb, noise buffer.
- `src/analysis/` – spectrogram, voice measures (pitch, formants, voice source) and timbre comparison, for the playground and the comparison scripts.
- `src/vocabulary.js` – canonical names. Read it before writing code.
- `src/i18n.js`, `locales/` – UI texts (EN source, DE translation).
- `scripts/` – tree, backup and WAV render helpers (`npm run wav -- "text" out.wav` renders a grunt without a browser).
- `scripts/fetch-samples.mjs` – downloads free reference recordings into `samples/` (git-ignored); sources and licenses are listed in the script.
- `scripts/compare-spectrogram.mjs` – measures and stacked spectrograms of recordings and synth texts; usage at the top of the file.
- `scripts/compare-vowels.mjs` – finds steady vowels in a recording and measures how far the synth's timbre is from them; usage at the top of the file.

## Further docs

- `docs/signs.md` – how the signs beyond letters work.
- `docs/sound-gaps.md` – what the voice still lacks.

## Rules

- Grunts, phrases and test sentences are written phonetically, see `src/vocabulary.js` for the rules.
- Every voice feature gets its own playground section with test sentences and live knobs (`voice.tuning`).
- Names come from `src/vocabulary.js`; extend it before introducing a new term.
- Docs describe, they do not store values: the code and config are the source of truth.
- Tests sit next to the code (`*.test.js`).
- The build is relative (`dist/` works from any folder).

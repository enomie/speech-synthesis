# Project rules for AI assistants

Full guidelines: https://github.com/enomie/General-Project-Guidelines (README.md). Short version below.

## Before every task
- **Reuse before building.** Read `src/src-tree.txt` and `src/vocabulary.js`, search the code, and say what already exists. Use it, extend it, and only then create something new. No parallel systems; replace old code when superseding it.
- **Vocabulary first.** One name per concept. Add new terms to the vocabulary before using them in code.

## Language
- Code, comments, docs, commit messages: **English**. German only in translation files (`locales/de.json`, `README.de.md`).
- No hard-coded UI strings; use i18n (EN source, DE translation) unless the project is dev-only.

## Docs
- Short descriptions of what files are for. **No concrete values** in docs (colors, sizes, limits, ports, texts); point to the file that defines them.

## Structure and tooling
- `src/` frontend, `server/` everything server-side (PHP, stats, db), `scripts/` tooling, `.backups/` hidden and git-ignored.
- After adding/removing files: `node scripts/src-tree.mjs`. Before bigger changes: `node scripts/backup.mjs`.

## Naming
- `camelCase` vars/functions (verb first, booleans as `isX`/`hasX`), `PascalCase` types/components, `UPPER_SNAKE_CASE` constants, `kebab-case` files/folders. No abbreviations, no German names in code.

## Testing
- Unit tests with Vitest next to the code (`foo.test.js`). Bugfix = failing test first. `npm run build` runs tests first.

## Deployment
- Target: Apache + PHP only. `dist/` must work when copied into any folder: relative paths (`base: './'`), hash routing, no server dependencies, no secrets. Runtime data (db, stats, logs) stays on the server and is never overwritten.

## Dev server port
- Never use default ports. Ask me which port, or pick a random free 5-digit one (10000-49151), set it in the dev config with `strictPort`.

## Git
- `main` always works; branches `feat/`, `fix/`, `chore/`. Small English commits with prefix (`feat:`, `fix:`, `docs:`, `refactor:`, `chore:`). Never commit secrets, `.env`, `node_modules/`, `.backups/`, build output.

## Project-specific (fill in)
- Purpose: standalone workbench for the phonetic grunt voice (Web Audio, no samples).
- **Goal: sounds and grunts for children's games.** Priorities: a characterful, clear grunt over perfect speech.
- **Requirements:** fast to synthesise (no audible delay, weak devices count), buffered (render once, replay from a cache; preload a game's set), modular and extensible (a new sound or effect is added in one place, the synth core stays pure and usable without the playground).
- Judge changes against real voices: `scripts/fetch-samples.mjs` (free recordings, git-ignored) and `scripts/compare-spectrogram.mjs`.
- Entry points: `index.html`, `src/main.js`, `src/engine/voice.js`
- Dev port: see dev config
- **Phonetic spelling.** Grunts, phrases and test sentences are written the way the voice reads letters, not in English or German spelling ("how" is written as it sounds). Rules and examples: the comment above `GRUNT_BUTTONS` in `src/vocabulary.js`. Plain spelling still works as input, but is only a convenience: it goes through the word rewrites in `src/engine/data/rewrites.js`.
- **One playground section per feature.** Every new voice feature gets its own section on the playground page: test sentences (in `src/vocabulary.js`), live knobs (`voice.tuning`, 0 = off for A/B listening), EN + DE texts, and an entry under special features. The result is judged by ear, so the page must let the user try it.

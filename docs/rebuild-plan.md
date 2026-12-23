# Rebuild plan

Status: planned, not started. Goal and requirements: see `CLAUDE.md`. Signs: [symbols.md](symbols.md). Missing sound features: [sound-gaps.md](sound-gaps.md).

## Ground rules
- Rebuild on a branch; `main` keeps working.
- One module after the other, each with tests next to it. The old module is deleted as soon as its successor takes over: no parallel systems.
- Tuned data (formants, levels, timing) is carried over, not reinvented.
- Text without new signs must sound as before. Intended changes are listed and judged by ear.

## Target modules
| Module | Job | Replaces |
|---|---|---|
| `src/engine/text/symbols.js` | one table: every sign, its kind and effect | punctuation handling spread over `voice.js` |
| `src/engine/text/spelling.js` | plain spelling and typed stand-ins to phonetic letters | the rewrite part of `voice.js` |
| `src/engine/text/parse-text.js` | text to phones with their signs applied | the parser in `voice.js` |
| `src/engine/data/` | voices, vowels, consonants, rewrites, phrase lists | `voice-data.js`, tables inside `voice.js` |
| `src/engine/prosody.js` | timing, stress, sentence melody, shout | parts of `voice.js` |
| `src/engine/plan/` | phones to frames, split by vowel, consonant, noise | `voice-plan.js` |
| `src/engine/synth/` | frames to samples, split by source, filters, output | `synth-core.js` |
| `src/engine/render-cache.js` | render once, replay, preload a set | new |
| `src/engine/voice.js` | the public API only | `voice.js` |
| `src/engine/audio-host.js` | audio context, buses, reverb | stays |
| `src/playground/` | page built from one list of sections | wiring in `main.js`, markup in `index.html` |

The text, data, prosody, plan and synth modules stay pure: no Web Audio, no DOM.

## Questions to settle per step
- Which tuning knobs survive? Old and clear voice both exist today; keeping only the clear one removes a lot of code.
- Are the plain-spelling word rewrites still wanted, or is phonetic spelling enough?
- Which exports are used outside the engine (playground, `scripts/`) and must keep their shape?

## Steps
1. Backup and commit of the current state.
2. Safety net: seeded renders of all test texts from the old code, plus a comparison test.
3. Vocabulary: add the new terms (mark, pair, noise, pause sign, render cache).
4. Data and synth: move and split without changing the sound.
5. Text: symbol table and parser, then prosody and planning. Current behaviour first, matching the safety net.
6. New signs, one kind at a time (marks, pairs, noises), each with tests.
7. Render cache and preload.
8. Playground: sections from one list, a new section for the signs, EN and DE texts.
9. Cleanup: remove the safety net and dead code, update `README.md` and `src/src-tree.txt`.

## Done when
- Tests and build pass, `dist/` works from any folder.
- A new sign or sound is added in one place.
- A preloaded set plays without audible delay on a weak device.
- The user has approved the sound by ear.

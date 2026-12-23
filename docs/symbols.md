# Symbols: the keyboard as a sound instrument

Status: proposal, not built. Once built, the symbol table in the code is the source of truth and this file only explains the idea.

## Idea
Letters say *what* is spoken (spelling rules: `src/vocabulary.js`). Other keys say *how* it is spoken, or add a noise a mouth can make.

## Rules
- A **mark** changes the sound right before it. Repeating a mark makes it stronger. Marks can be combined in any order.
- A **pair** changes everything between its two signs. Pairs can be nested. A missing closing sign ends at the end of the text.
- A **noise** is a sound of its own.
- A **pause sign** ends a word or clause and can shape what came before it.
- A sign without a meaning is a short break, never an error.

## Table
| Sign | Kind | Meaning |
|---|---|---|
| `!` `?` `.` `,` `-` `'` | pause sign | as today |
| `>` / `<` | mark | higher / lower |
| `+` / `=` | mark | louder / held longer |
| `$` | mark | wobble (whine, wail) |
| `#` | mark | croak, rough voice |
| `( )` | pair | whisper |
| `" "` | pair | shout |
| `*` | noise | lip smack or tongue click |
| `%` | noise | lip flutter |
| `&` | noise | audible breath in |
| `§` `/` `\` `:` `;` `_` `^` `~` `[ ]` `{ }` digits | — | free |

`^` and `~` are left free on purpose: on German keyboards they are dead keys or need a modifier.

Example: `nooo>$!` is a high, wailing "no".

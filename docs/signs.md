# Signs: the keyboard as a sound instrument

Letters say *what* is spoken (spelling rules: `src/vocabulary.js`). Other keys say *how* it is spoken, or add a noise a mouth can make.
Which sign does what is defined in `src/engine/text/symbols.js`.

- A **mark** changes the sound right before it. Repeating it makes it stronger. Marks can be combined.
- A **pair** changes everything between its two signs. A missing closing sign ends at the end of the text.
- A **noise** is a sound of its own.
- A **pause sign** ends a word or clause and can shape what came before it.
- A sign without a meaning is a short break, never an error.

Keys that are dead keys or need a modifier on German keyboards are left without a meaning.

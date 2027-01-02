# Picking someone from the @ list

Typing `@` in a comment box opens the list of people who can be mentioned (each product's
`docs/specs/012-collaboration/comment-mentions.md` "Writing a mention" says who, and what a handle is). This page is what
picking one of them does to the words in the box. It is the same in every app with mentions (livediagram, liveplanner,
livedocuments, livedesign, liveknowledge and livesites): one hook in `@liveworkspace/workbench`, no product keeps a copy.

## The words after a pick

The `@` and what was typed after it become the person's `@handle`, and the caret goes where the sentence carries on:

| What follows the caret                        | After the pick                         | The caret                 |
| --------------------------------------------- | -------------------------------------- | ------------------------- |
| Nothing, a word or a new line                 | `@handle` and one space                | After that space          |
| A space                                       | `@handle`, and the space already there | After that space          |
| Punctuation: a comma, a full stop, a bracket… | `@handle`, no space                    | Between the handle and it |

There is never a second space, at the end of the words or in the middle of a sentence.

## Typing straight after

- The caret is there **before the next key is read**, picked with Enter, Tab, a click or a tap. What is typed next
  carries on from it, however fast. Nothing moves the caret later: it once moved on the next frame, and letters typed before
  that frame landed at the end of the words, or had the next ones put in front of them (Work Tracker 2227).
- The box keeps the focus, so a phone's keyboard stays open.
- **Undo** takes the pick back in one step, leaving the `@` and the letters typed, as the browser undoes any typing.
- **An input method** (Japanese, Chinese) may start composing at once after a pick, and its words land at the caret. A row
  clicked while one composes ends the composition first, keeping its letters, and then picks. Enter and Escape are the input
  method's while it composes, never the list's.

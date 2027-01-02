# Picking someone from the @ list: blueprint

Derived from [mention-picking.md](../mention-picking.md). Paths are relative to the repository root.

| File                                                           | Role                                                                                |
| -------------------------------------------------------------- | ----------------------------------------------------------------------------------- |
| `packages/workbench/src/lib/mention-pick.ts`                   | Pure: `mentionQueryAt`, `matchCandidates`, `pickedMention` (what a pick puts where) |
| `packages/workbench/src/hooks/ui/useMentionAutocomplete.ts`    | The hook every comment box binds; `MentionCandidate`, `MentionScope`; writes a pick |
| `packages/editor-suites/src/mention-autocomplete-suite.tsx`    | The suite each of the six editors runs over its own comment box                     |
| `<editor>/components/canvas/collab/comment/MentionContext.tsx` | The product's `MENTION_UNAVAILABLE_HINT`, and its scope for the boxes under it      |

## Behaviour and state

- `pickedMention(text, query, caret, handle)` answers `{ from, to, insert }`. `insert` is `@handle ` and `to` the caret;
  a space after the caret is taken into the replaced range (`to` is one more), so the one inserted stands for both; before
  punctuation (`[.,;:!?)\]}'"…]` and their CJK forms) `insert` has no space. A line break is not a space: one is added before it.
- `pick` reads the words and the caret from the **field**, not from the render, so a key that landed since is kept.
- `writeInto(field, pick)` focuses the field, selects the range and runs `document.execCommand('insertText')`: the browser's
  own edit, with its own caret, its own undo step and one `input` event, which the box's `onChange` hears as typing. Where the
  command is missing or refused, or the field's `maxLength` cut the words, the value is set through `setValue` inside
  `flushSync` and the caret placed in the same task.
- `bind` carries `onCompositionStart` and `onCompositionEnd`. A pick while composing blurs the field first, which ends the
  composition with its letters kept, then picks from what the field then holds.
- No `requestAnimationFrame`, timer or effect takes part.

## Performance and limits

A key costs what it did: one caret read and, in an open list, one filter of the candidates. A pick makes no request.

## Testing

| Rule                                                                                       | Test                                                              |
| ------------------------------------------------------------------------------------------ | ----------------------------------------------------------------- |
| what a pick puts where: the end, a word, a space, punctuation, a line break                | `packages/workbench/src/lib/mention-pick.test.ts`                 |
| the caret right before any frame, one input event, undo's command, the fallback, composing | `packages/workbench/src/hooks/ui/useMentionAutocomplete.test.tsx` |
| each app's own box: one space, typing straight after by Enter and by click                 | `mention-autocomplete-suite`, run by each editor                  |

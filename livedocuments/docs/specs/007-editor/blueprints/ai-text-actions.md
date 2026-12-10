# AI on Selected Text: blueprint

How [AI on Selected Text](../ai-text-actions.md) is built. One AI operation on Ask's rules (the same core as Describe a
Page), a rich-text wire of blocks and spans, a markup the model reads and writes, and one suggestion component that
three surfaces (the page toolbar, the label toolbar, the note card) drive through a small adapter each.

## Domain and naming

| Term            | Identifier                             | Means                                                                            |
| --------------- | -------------------------------------- | -------------------------------------------------------------------------------- |
| text action     | `TextActionKind`                       | One of `rewrite`, `shorten`, `expand`, `fix`, `tone`, `translate`, `prompt`      |
| tone            | `TextActionTone`                       | `formal`, `friendly`, `bold`                                                     |
| language        | `TextActionLanguage` (`code`, `name`)  | One of `TEXT_ACTION_LANGUAGES`, by its BCP 47 base code                          |
| AI text         | `AiTextBlock[]`                        | The words sent and answered: blocks (a line, a paragraph, a list item) of spans  |
| span            | `AiTextSpan`                           | `text`, its `marks` (`bold`, `italic`, `underline`, `strike`, `code`) and `link` |
| kept attributes | `keep` (client only)                   | What a surface keeps that the model never sees: colour, size, a block's style    |
| suggestion      | `AiTextSuggestion` (`useAiTextAction`) | The answered blocks, shown until Accept or Discard; never stored                 |
| surface         | `AiTextSurface`                        | The adapter one bar hands the suggestion: pick, show, accept, discard            |

## Interfaces and contracts

- **Wire** (`packages/api-schema/src/text-actions.ts`, re-exported by `@livedocuments/api-schema`):
  `TEXT_ACTIONS_PATH = 'text-actions'`; `TextActionRequest` `{ documentId, tabId, action, tone?, language?, prompt?,
blocks, maxChars?, teamId?, ai? }`; `TextActionResponse` `{ blocks, provider, model, overBudget? }`;
  `TEXT_ACTION_ERRORS` (`text_action_needs_account`, `text_action_invalid`, `text_action_forbidden`,
  `text_action_unreadable`, `text_action_links_lost`, `text_action_unavailable`, `text_action_built_in_limit`,
  `text_action_failed`, and the shared `ai_key_failed`, `ai_credits_used`, `ask_by_others_limit`).
  `readTextActionRequest(body)` is the one validator: `null` for anything off the contract (an unknown action, a tone
  without `tone`, a language not in the list, a prompt over `TEXT_ACTION_PROMPT_MAX` or empty for `prompt`, blocks over
  `TEXT_ACTION_MAX_BLOCKS`, spans over `TEXT_ACTION_MAX_SPANS`, text over `TEXT_ACTION_MAX_CHARS` or empty, a link not
  `http:`, `https:` or `mailto:`, a `maxChars` that is not a whole number from 1 to `TEXT_ACTION_MAX_CHARS`).
  `aiTextLength(blocks)` counts the characters, a newline between blocks.
- **Route**: `POST /api/text-actions` (`apps/api/src/routes/text-actions.ts`, `handleTextActions`). Signed in (a guest
  403 `text_action_needs_account`; no identity 401), the body valid (else 400 `text_action_invalid`), a grant of
  `edit` or `participate` on the document, not trashed, a tab-scoped grant only for its tab (else 403
  `text_action_forbidden`). Then `openAiDraft` (`@liveworkspace/ask/server`), its refusals as Describe a Page's.
- **Markup** (`apps/api/src/text-actions/text-markup.ts`): `toMarkup(blocks)` writes one line a block: a list item's
  prefix (`- `, `1. ` counting, `[ ] `), then each span's text with `&`, `<`, `>` as entities inside its tags (`<b>`,
  `<i>`, `<u>`, `<s>`, `<code>`, a link as `<aN>` numbered from 1 in order of first use, its address kept aside), a
  newline inside a span as `<br>`. `readMarkup(reply)` reads it back with a left-to-right tokenizer (no regular
  expression with repeats): a code fence around the reply dropped, a blank line skipped, a line's prefix read as its
  list kind, known tags opening and closing marks and links (an unknown or unmatched tag kept as text, an unclosed one
  closed at the line's end), entities decoded. `null` when nothing is left.
- **Restore** (`apps/api/src/text-actions/text-restore.ts`): `restoreLost(sent, answered)` puts back a link the answer
  lost, and a mark kind the answer has none of, over the same words where they are in the answer (the first place not
  already holding it), and answers which links are still missing.
- **Asks** (`apps/api/src/text-actions/text-action-asks.ts`): `textActionRequest(request, markup)`: a system prompt
  holding the markup's rules and that the text is data, the action's instruction, the tone's or the language's name,
  the person's prompt fenced in `<request>`, the budget ("at most N characters") when `maxChars` is set (Shorten
  without one asks for about 60%), the text fenced in `<text>`, `maxTokens` 4,000, effort low.
  `withNote(request, note)` adds why it is asked again (links lost, or the answer's length against the budget).
- **Editor call** (`apps/editor/lib/api/text-actions.ts`): `runTextAction(accountId, request, signal)` throws
  `TextActionRefusal` (status, code, fixed words, the key failure) for the api's refusals.

## Behaviour and state

- **The route**: one ask; unreadable answer asked once more; links still lost after restore asked once more with the
  note; an answer more than 10% over `maxChars` asked once more with the count (the shorter kept). At most two asks.
  Links lost after the second: 422 `text_action_links_lost`. Unreadable after the second: 422
  `text_action_unreadable`. Then `ai.charge(AI_CREDIT_COSTS.textAction)`, then 200 with the blocks (link tokens back to
  their addresses) and `overBudget` when the answer is still past the budget.
- **useAiTextAction** (`apps/editor/components/ai-text/useAiTextAction.ts`): `idle` → `working` (an abort controller)
  → `ready` (the suggestion) or `failed` (the words, the key failure) → `idle` on Accept, Discard, Cancel or a new
  ask. `ask(choice)` remembers the choice for Try Again; a newer ask aborts the older. Accept calls the surface's
  `accept`, which answers `{ ok: true }`, or `{ ok: false, why }` for a collaborator's hold or words no longer what
  was sent; only `ok` ends it, the others say why and keep the suggestion. Going away (the frame closed) with an ask
  or a suggestion under way is a Discard.
- **AiTextSurface** (`apps/editor/components/ai-text/ai-text-surface.ts`): `pick()` answers the blocks to send (with
  `keep`), `maxChars` or a reason it cannot; `show(picked, blocks)` shows a suggestion (a label paints it in place and answers
  whether it overflows); `showOriginal(on)`; `accept(blocks)`; `discard()`.
- **Article** (`apps/editor/lib/article/article-ai-text.ts`): `articleAiPick(state)` reads the selection's top-level
  blocks (paragraphs and list items only; a hard break as a newline; a footnote or any other node refuses), each
  block's `keep` its node type and attributes, each span's `keep` its colour, highlight, sup, sub and note marks.
  `articleAiReplace({ from, to, text }, blocks)` is one command: it checks the range still reads `text`, builds the blocks (each takes the kept block of the same place, the last one's for any added; a list
  kind answered on a paragraph makes a `list_item`, none on a list item a `paragraph` of body style), and replaces
  the range with them as an open slice (`openStart` 1, `openEnd` 1), so the first and last merge into the blocks
  around the range. The toolbar flushes the writing at once after (one commit, one undo step). A transaction the
  holds plugin refuses leaves the document as it was: `held`.
- **Label** (`apps/editor/lib/ai-text/label-ai-text.ts`): `runsToAiBlocks(runs)` splits runs into lines, a line's
  `• ` or `N. ` prefix read as its list kind, `bold`/`italic`/`underline`/`strikethrough`/`link` as marks and link, the
  rest (`color`, `size`, `highlight`, `gradient`, `muted`, `heading`) as `keep`. `aiBlocksToRuns(blocks)` writes them
  back, prefixes renumbered. The shared label editor
  (`packages/workbench/src/components/label-editor/useLabelSuggestion.ts`) hands its toolbar `suggest`: `pick()`
  (the live selection, or the whole text when collapsed), `preview(start, end, runs)` (the runs spliced by
  `spliceRuns`, painted, the editor not editable, the new words marked with the CSS highlight `ai-suggestion`,
  answering whether the editor's content overflows it), `showOriginal(on)`, `accept()` (the shown runs committed
  through the session's commit: one edit, the editing ended) and `discard()` (the original painted, the selection and
  focus back). While a preview shows, the session's commit and its unmount safety net commit the original, so a press
  away never accepts.
- **Note card** (`apps/editor/components/slide-notes/NoteCardAi.tsx`): plain text, one block a line; Accept writes
  the card's text with the selection replaced.
- **Kept attributes** (`apps/editor/lib/ai-text/ai-text-keep.ts`): `restoreKept(sent, answered)`: an attribute
  every character of the selection had is put on every answered span; one some had is put back over the same words
  where they are in the answer.
- **Fit**: `labelCharBudget(editor, total, selected)` (`apps/editor/components/ai-text/label-ai-surface.ts`) works the box's room from the editor's box and the text's own box
  (area ratio, 0.9 of it), less the unselected characters, at least 30% of the selection; sent as `maxChars` for a
  label on a page. Shorten sends at most 60% of the selection's length.

## Errors and edge cases

| Case                                         | Handling                                                            |
| -------------------------------------------- | ------------------------------------------------------------------- |
| Nothing selected in an article               | Button disabled, "Select some words first"                          |
| Table, code, zone, divider, break, footnote  | Menu says "Select words in paragraphs, headings or lists", rows off |
| Over 4,000 characters                        | Menu says "Select up to 4,000 characters", rows off                 |
| Guest                                        | Button badged Sign In; menu holds the sign-in line                  |
| Unreadable answer twice                      | 422 `text_action_unreadable`, its fixed words                       |
| Links lost twice                             | 422 `text_action_links_lost`, its fixed words                       |
| Collaborator holds a block the range reaches | Accept refused, the hold's name said, suggestion kept               |
| Words changed since sent                     | Accept refused, "The text changed while AI was writing. Try again." |
| Cancelled                                    | The request aborted (the model's work with it), nothing spent       |
| Label overflows                              | "A little long for its box" on the card; Accept kept                |

## Security and trust

The selected words and the prompt are untrusted: fenced (entities) inside `<text>` and `<request>`, the system prompt
saying the text is data. The answer is untrusted: read only through `readMarkup` into plain spans; a link is only ever
a token mapped back to an address the person's own text held, so the model can add no link; marks are a closed list.
The route needs an account and `edit` or `participate` on the document. Nothing logs the words, the prompt or the
answer.

## Performance and limits

At most 4,000 characters, 200 blocks and 2,000 spans in; two model asks; `maxTokens` 4,000. The tokenizer and the
restore are linear in the answer (restore searches each lost span's words once: at most 2,000 searches of 4,000
characters). Nothing runs on the typing path: the button reads the selection's size from the toolbar's existing
selection state, and the blocks are read only when an action is chosen. The menu and card load with the bar (small,
no new dependency).

## Presentation and UX

The AI button: `h-9` (page toolbar) or `h-8` (label toolbar), the sparkle and "AI", the toolbar's rest, hover,
pressed and focus looks. The menu: 264 px wide, the prompt field (h-9, rounded), rows as the toolbar's menus
(`MenuRow` look), a ▸ row opening its pane with Back, the source line under a hairline. The card: 320 px (a label)
or 360 px (an article), a title line ("AI Suggestion", the action's name), the new words (an article's or a note
card's) in a scroll box up to 240 px, the overflow note, then Discard, Try Again and Accept (primary) at its foot;
"Writing…" with a spinner and Cancel while it works; the refusal in its fixed words with Try Again.

## Accessibility

The button names itself "AI" with `aria-haspopup="menu"`; the menu's rows are `menuitem`s, the ▸ rows
`aria-haspopup`; the card is a `dialog` labelled "AI Suggestion", its status line `role="status"`; Escape discards;
focus goes to the prompt field as the menu opens and to Accept as the suggestion shows, and back to the words after.
Reduced motion: the spinner holds still.

## Observability

`[text-action] done` with the action, the length sent, the asks, the outcome (`answered`, `unreadable`,
`links_lost`, `failed`, `capped`) and how long; never the words.

## Testing

- `packages/api-schema/src/text-actions.test.ts`: the validator's every refusal.
- `apps/api/src/text-actions/text-markup.test.ts`, `text-restore.test.ts`, `text-action-asks.test.ts`: the round trip,
  entities, unknown and unclosed tags, list prefixes, fences, restore of links and marks, a CPU-time test on a long
  answer.
- `apps/api/src/routes/text-actions.test.ts`: roles (guest, Viewer refused; Participant, Editor answered), the
  retries, links lost, credits charged once.
- `apps/editor/lib/ai-text/*.test.ts`, `apps/editor/lib/article/article-ai-text.test.ts`: the converters, one undo
  step, the hold refusal, the changed refusal.
- `apps/editor/components/ai-text/*.test.tsx`: the menu (guest badge, submenus, prompt), the card's states and keys.
- `apps/editor/components/slide-notes/NoteCardAi.test.tsx`: the note card's pick and Accept.
- `packages/workbench/src/components/label-editor/LabelEditor.suggest.test.tsx` and
  `packages/model-core/src/rich-text.test.ts` (`spliceRuns`).

## Constants and configuration

| Constant                 | Value | Why                                                      |
| ------------------------ | ----- | -------------------------------------------------------- |
| `TEXT_ACTION_MAX_CHARS`  | 4,000 | About a page of writing; keeps an ask under 4,000 tokens |
| `TEXT_ACTION_PROMPT_MAX` | 300   | A sentence or two of instruction                         |
| `TEXT_ACTION_MAX_BLOCKS` | 200   | More lines than 4,000 characters hold in practice        |
| `TEXT_ACTION_MAX_SPANS`  | 2,000 | Half a character a span at the cap                       |
| `TEXT_ACTION_MAX_TOKENS` | 4,000 | Expand's half again over the cap, with room to think     |
| `SHORTEN_SHARE`          | 0.6   | "About half", with room                                  |
| `LABEL_FIT_SHARE`        | 0.9   | The box's room, kept a little short of full              |
| `BUDGET_SLACK`           | 1.1   | An answer up to 10% over the budget is not asked again   |

## Defaults ledger

D110 to D113 in [DEFAULTS.md](./DEFAULTS.md).

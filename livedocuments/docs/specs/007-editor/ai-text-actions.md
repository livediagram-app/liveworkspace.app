# AI on Selected Text

With words selected, the formatting bar offers **AI**: a menu that rewrites, shortens, expands, corrects, changes the
tone of or translates them, or does what the person asks in their own words. The result shows as a suggestion to
Accept or Discard, keeping the words' bold, italics, links and lists. Work Tracker 1648 (Notion AI, Gemini in Google
Docs and Canva's Magic Write do this; Describe a Page makes pages and Ask AI answers questions, neither changes words
already written). Its blueprint is [blueprints/ai-text-actions.md](./blueprints/ai-text-actions.md).

It is not the retired suggest mode ([suggestions.md](./suggestions.md)): an AI suggestion is never stored, never
reaches the room and never waits for anyone but the person who asked.

## Where it shows

One **AI** button, the sparkle and the word, on the bar that formats the selected words, in every page kind:

| Where the words are                                | The bar                                                                                         |
| -------------------------------------------------- | ----------------------------------------------------------------------------------------------- |
| An article (and a flashcard, written the same way) | The page toolbar, after its formats ([article-pages.md](./article-pages.md) "The page toolbar") |
| Text on a slide or an infographic page             | The Selected Text bar over the text being edited                                                |
| A slide's speaker note card                        | The open card's own bar, beside Done (a note card has no formats)                               |

- **What it acts on**: the selected words; with no selection, in a label or a note card, the whole text (a label is
  one short string, as its other commands treat it); in an article, nothing, so the button is disabled with "Select
  some words first".
- **Text only.** For an article selection reaching a table, a code block, a zone (an object or a drawing), a divider,
  a page break or a footnote, the menu says "Select words in paragraphs, headings or lists" at its top, its rows off.
  (The words are read as the menu opens, never as the selection moves, so typing never pays for it.)
- **At most 4,000 characters** (`TEXT_ACTION_MAX_CHARS`): past it the menu says "Select up to 4,000 characters", its
  rows off.

## The menu

A menu hung under the button, as the bar's other menus are (kept inside the screen on a phone); on a slide's or a page's
label it hangs on the side of the bar away from the words, so the card never covers the suggestion (the menu, taller,
drops under the bar when it would run under the editor's top bar); on a note card it opens inside the card, under its
header:

1. **A free prompt** at its top: a field, "Tell AI what to do…", up to 300 characters, Enter sends it.
2. **Rewrite**: the same meaning, said better.
3. **Shorten**: the same points in fewer words, about half.
4. **Expand**: more detail and explanation, about half as long again, inventing no facts.
5. **Fix Spelling and Grammar**: spelling, grammar and punctuation, nothing else changed.
6. **Change Tone** ▸ **Formal**, **Friendly**, **Bold** (confident and direct).
7. **Translate** ▸ a list of languages, the browser's own first: English, Spanish, French, German, Italian,
   Portuguese, Dutch, Polish, Swedish, Turkish, Ukrainian, Arabic, Hindi, Japanese, Korean and Chinese (Simplified).

A choice with a ▸ opens its list in place of the menu, with Back at its top. **The keyboard** is a menu's
([menus.md](../004-interface-design/menus.md) "Keyboard"), the prompt being the stop above the first row: the focus
starts there, Down and Up walk on from it, a list opened in place focuses its first choice, and Left or Back returns to
the row that opened it. While AI writes, and when it fails, the focus stays in the card. No key pressed in the menu or
the card ever reaches the page behind.

Under the rows, the shared source line (`AiSource`,
[ai-keys.md](../../../../liveworkspace/docs/specs/003-accounts/ai-keys.md) "The source line") says which AI answers; on
built-in AI its second line says "Counts toward your 30 built-in AI questions a day.", or with Pro on "Uses 1 AI
credit".

## The suggestion

- **While it works**: the menu gives way to a small card under the bar, "Writing…" with Cancel. Escape cancels.
  Nothing has changed yet, and the words are marked in place (a soft highlight) so it is clear what will change.
- **In a label** (a slide's or a page's text) the new words show **in place**, in the text's own formatting and
  marked as a suggestion; the card holds **Show Original** (pressed, the old words show in place until it is let
  go of), **Accept**, **Discard** and **Try Again**.
- **In an article or a note card** the writing flows across pages, so the new words show in the card, in their
  formatting, under the marked words; **Show Original** shows the old words there instead.
- **Accept** puts the new words in place of the old: **one edit, one undo step**. In an article the writing is
  committed at once, so collaborators see it then, not before. In a label the editing ends with it, as a click away
  does, and the element stays selected.
- **Discard** (or **Escape**, or pressing anywhere away from the card) leaves the words as they were. Nothing reached
  anyone.
- **Try Again** asks the same once more (a new ask: it counts and costs as the first).
- **Collaborators see nothing until it is accepted.** The suggestion lives on this screen only.
- **Never over someone's writing.** In an article, if a collaborator now holds a paragraph the words reach
  ([article-pages.md](./article-pages.md) "Holding a paragraph"), Accept does nothing and the card says "Sam is
  writing here. Try again when they have finished." with the suggestion kept. A label is never edited by two people
  at once: an element being edited is selected, and another person's selection locks it
  ([editor-app.md](./editor-app.md) "Concurrent-selection lock").
- **The words changed meanwhile.** If the selected words are no longer what was sent (an undo, a remote change),
  Accept refuses with "The text changed while AI was writing. Try again." and the card stays until Discard.

## Formatting survives

The words go to the model as rich text, not plain text: each part's bold, italic, underline, strikethrough and code
(inline marks) and each link (as a numbered token, never its address) are written as tags the model keeps, and each
line says whether it is a bulleted, numbered or to-do item. The reply is read back the same way and checked:

- **Every link comes back.** A link the reply lost is put back over the same words where those words are still there;
  where they are not, the reply is asked for once more, told so; still lost, it is refused with "AI couldn't keep the
  links in this text. Try again, or select less." Links are never dropped.
- **Bold, italic and the other marks** lost by the reply are put back over the same words where those words are still
  there (a translation may lose them; nothing else is made up).
- **Lists stay lists**: each item stays an item of its kind (a bullet stays a bullet), and Shorten or Expand may make
  fewer or more items of the same kind. A heading stays a heading: each line keeps the style of the line it replaces
  (in order, the last line's for any added).
- **What the model never sees stays.** Colour, highlight, size, gradient and a margin note's mark are kept over the
  same words where those words are still there, and over the whole result when they covered the whole selection.

## Fitting its box

On a slide or an infographic page the text sits in a box. The ask says how many characters the box has room for
(worked out from how full the box is now) and the model is asked to stay within it; a reply past it is asked for once
more, told the count. **Shorten** always asks for at most 60% of the words' length. If the new words, shown in place,
still overflow the box, the card says "A little long for its box" under them; Accept stays (the person may make the
box bigger after).

## Who may use it

| Role        | What they see                                                                               |
| ----------- | ------------------------------------------------------------------------------------------- |
| Editor      | AI on every bar that formats words                                                          |
| Participant | AI wherever it may write the words (article writing, an element's text it may write, notes) |
| Viewer      | No bar, so no AI                                                                            |

The server takes the request from an Editor or a Participant of the document, on the tab a tab-scoped link opens, never
for a document in the Trash.

- **A guest** (no account) sees the AI button badged **Sign In**: the AI features are for signed-in people
  ([ai-keys.md](../../../../liveworkspace/docs/specs/003-accounts/ai-keys.md)). Pressed, the menu says "Sign in to use
  AI on your writing." with Sign In, which leaves for the sign-in page.

## Which AI writes it, and what it costs

Ask AI's rules ([ask.md](../../../../liveworkspace/docs/specs/020-ask/ask.md) "Which AI answers"): the key of the space the document is in when it has one and the person is in that space, else built-in AI. On built-in AI each ask is one of the day's built-in questions
(`ASK_BUILT_IN_PER_PERSON_PER_DAY`), however many times the model is asked for it (once, and once more for lost links
or a box overflowed), and with Pro on it costs **1 AI credit** (`AI_CREDIT_COSTS.textAction`), spent only once the new
words are in hand, so a failure, a refusal or a cancel costs nothing
([subscription.md](../../../../liveworkspace/docs/specs/019-subscription/subscription.md) "What an AI operation costs").
A key spends neither.

## When it cannot

The card says why in fixed words, never the model's, with Try Again: the model's reply could not be read ("AI's answer
couldn't be read. Try again."), links lost (above), today's built-in AI used, a key that failed (on the source line,
with Fix Key), the month's AI credits used (with Pro on), the server's AI not set up, or the connection ("That didn't
work. Check your connection and try again.").

## Privacy

Only the selected words (with their marks, links as numbers) and the person's own prompt go to the model, never the
rest of the document or a link's address. Nothing logs the words, the prompt or the reply; the log says the action, the
words' length, how many asks it took and how long.

## Telemetry

`UI · Opened · AiTextMenu` when the menu opens; `Element · Changed · AiText<Action>` when a suggestion is accepted
(`AiTextRewrite`, `AiTextShorten`, `AiTextExpand`, `AiTextFix`, `AiTextTone`, `AiTextTranslate`, `AiTextPrompt`).
Neither carries the words, the prompt, the tone or the language.

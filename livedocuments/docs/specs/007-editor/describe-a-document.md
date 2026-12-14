# Describe a Document

An Editor says what a whole document should be, or pastes what they already have, and AI makes every page of it: a
deck, an article or an infographic. It shows an outline first, which the person changes as they like, then builds
each page on the layout that suits it, in a look that suits the whole. Work Tracker 1647 (owner, 2026-12-09): "Gamma
is built around this... Results must look designed, not like bullet dumps." It is
[Describe a Page](./describe-a-page.md) for a whole tab: the same layouts, slots, refusals and AI, asked once a
page. Its blueprint is [blueprints/describe-a-document.md](./blueprints/describe-a-document.md).

## Kinds

| Tab of       | Named                   | Every page made                                                              |
| ------------ | ----------------------- | ---------------------------------------------------------------------------- |
| Slides       | Describe a Deck         | A slide on a slide layout, its text slots written, with speaker notes        |
| Infographics | Describe an Infographic | An infographic page on a page layout, its text slots written                 |
| Articles     | Describe an Article     | One article: its title, then a section for each outline row, flowed on pages |

Flashcards have no Describe a Document: a talk's cards are written one at a time with Describe a Card, and a whole
talk's points are what a deck's speaker notes hold.

## Where it starts

- **The start.** Start Making Pages ([start-diagramming.md](./start-diagramming.md) "Groups") has a **Describe It**
  group straight after Blank Pages, its glyph the AI sparkle. It holds three tiles: **Describe a Deck**, **Describe
  an Article** and **Describe an Infographic**, each its kind's blank picture with the sparkle over it and the line
  "Say what it is about, or paste your notes, and AI makes every page." Choosing one lands that kind's blank page (as
  its Blank Pages tile does, so the tab is never left without a choice) and opens the dialog. A page type narrows the
  group to its kind's tile (Flashcards leaves it out); the search finds the tiles by their names and "AI".
- **The tab.** Describe a Page's dialog ([describe-a-page.md](./describe-a-page.md) "The dialog") opens on a
  two-way switch under its title: **One Slide** (One Page, One Section) and **Whole Deck** (Whole Infographic, Whole
  Article). It opens on the whole document when the tab holds only its one blank page, else on one page. A
  flashcard tab has no switch.
- **Another app's Send To.** A canvas selection sent to a Slide Deck or an Infographic from another app
  ([send-to.md](../../../../liveworkspace/docs/specs/004-index/send-to.md)) arrives as a new document of the
  person's own on its one blank page, its address fragment (`#send=`) holding the selection's outline. The editor
  reads the fragment once, takes it out of the address, and opens this dialog on the whole document with the outline
  as its words; it then runs without a press: Make Outline, then Build as soon as the outline is in. The Build step
  is the progress, and its Cancel stops the build as always (back to the Outline, the pages made so far kept). A
  fragment that does not read (an old version, a kind this tab is not, no words), or one on a tab that holds more
  than its one blank page (a document already made), opens nothing. The same rules
  hold: an Editor signed in, so a guest who opens the link gets the sign-in gate.

## Who

As Describe a Page ([describe-a-page.md](./describe-a-page.md) "Who"): an Editor of the tab, on a tab that is not
locked, signed in. A Participant and a Viewer see neither the tiles nor the switch (they see no start and no Add
Page). A guest Editor sees both badged **Sign In**: pressing one explains it and offers sign-in, and coming back
opens it (describe-a-page.md "A guest"). Asked for the whole document (a start tile, or the switch's whole side), the
gate wears this dialog's title and says what it does: "AI makes every page from your words: say what it is about, or
paste your notes, and it writes an outline, then each page. You need to sign in to a liveworkspace account to use
Describe a Deck." (an Article, an Infographic). The api holds the same rule: a guest gets `page_draft_needs_account`, anyone
without edit on the tab `page_draft_forbidden`.

## The dialog

The Describe with AI family's dialog, the size of Describe a Page's, in three steps that keep its one height:
**Describe**, **Outline**, **Build**. Its header art is the person's words turning into a fan of three pages.

### Describe

- **The box**, up to 20,000 characters: a description ("A 10-slide pitch for our budgeting app to small-business
  owners") or pasted notes, an outline, Markdown or a Word document's text, its count under it as in every Describe
  dialog. Try an Example above it offers three of the kind's.
- **Length**: Auto, or a number of pages (slides, sections) from 2 to 20. Auto lets AI choose from the words: about
  one page a heading or main point of pasted text, else 6 slides, 3 infographic pages or 5 sections.
- **Audience**, a line of up to 120 characters ("Investors", "New starters"), and **Tone**: Auto, Formal, Neutral,
  Friendly or Bold, the style guide's tones ([style-guide.md](../011-theme/style-guide.md)).
- **Make Outline** (Ctrl or ⌘ Enter), with the sparkle; Cancel beside it. While it works: as Describe a Page's
  (read-only box, Making…, the slow line after eight seconds, Cancel stops the request).

### Outline

- **A title** for the document, then one row a page, numbered, each its **title** (up to 120 characters) and its
  **key points** (up to 6, one a line, up to 200 characters each), all editable in place. The title is what AI makes
  the deck's opening slide or the article's title from.
- **Each row** has **Regenerate** (the sparkle: AI writes that row again from the rest, the person's words kept
  elsewhere), Move Up, Move Down and Remove. **Add Slide** (Add Page, Add Section) after the last row adds an empty
  one, and a row left without a title is not built. At least one row, at most 20.
- **Look** (decks and infographics made from the start only: a tab with pages keeps its own look): the style AI
  chose for the words, a recipe of the style guide by its name ("Product Pitch"), changeable from a menu of every
  recipe.
- **What it costs**, said above the buttons in the source line's words: on built-in AI "Uses 10 of your 30 built-in
  AI questions a day" (one a page), with Pro on "Uses 10 AI credits"; nothing on a key.
- **Back** returns to Describe with the words kept; **Build 10 Slides** (Pages, Sections) starts the build.

### Build

- A list of the outline's rows, each marked as it goes (waiting, making, made), a bar for the whole, and "Making
  slide 3 of 10". Pages are asked two at a time.
- **Cancel** stops every request under way: nothing is added, nothing more is spent, and the dialog goes back to the
  Outline with the pages made so far kept, so building again asks only for the rest.
- **When a page cannot be made** (a refusal, today's built-in AI or the month's credits used, a failed key, the
  connection), the build stops, the dialog goes back to the Outline with the reason under the rows in Describe a
  Page's fixed words, and the pages made so far are kept for the next try.
- **When every page is made**, they are laid out, checked (below), and land on the tab as **one edit**: the dialog
  closes, the view goes to the first new page, and a toast says "Made 10 slides with AI".

## The pages

- **The opening.** A deck's first row is its title slide (the document's title and a line under it); its last a
  closing slide when the outline ends on one. An article's title and its subtitle are the outline's title and AI's
  one-line summary.
- **Every layout fits its row.** Each page is made as Describe a Page makes one, from its row's title and key points:
  AI picks a category for the row, then the layout from that category's layouts alone
  ([describe-a-page.md](./describe-a-page.md) "AI picks the layout, a category first"; only the categories still
  holding a layout the page is offered are named),
  then writes its slots, cards and figures, every rule there holding (never a placeholder, never an invented
  caption, charts and changes only for trends, figures never on numbered parts, a slot the words do not need taken
  off the page).
- **Varied.** A layout already used in the document is not offered again, so no two pages share one; with every
  fitting layout used (more pages than layouts), one is offered again only if the page before did not use it.
- **Designed, not bulleted.** Layouts holding a picture frame are not offered: an empty frame would be a placeholder
  on a page AI made. The model is told each page's place in the whole (the opening, a section, the close) and to
  prefer a layout that shows the content (figures, steps, a comparison, a quote) over a list of bullets; at most a
  third of a deck's pages may be bullet lists.
- **Speaker notes.** Each slide carries what to say over it, two to four sentences, written with its words and kept
  as the slide's note card ([speaker-note-cards.md](../012-collaboration/speaker-note-cards.md)).
- **The look.** A tab that held only its blank page takes the outline's Look as Tab Style does (its theme, typeface,
  finish and page design), so the pages are built in it. A tab with pages keeps its own look, and the new pages are
  made like its last.
- **Checked before they show.** The built pages are linted ([diagram-lint.md](../024-agents/diagram-lint.md)): a text
  whose words need more lines than its box holds is set a size smaller, down to the smallest body size, then cut at
  a word with an ellipsis; nothing lands with text over its box or over other text, with an empty text, or with a
  layout's sample words left on it.
- **In the brand kit.** On a tab wearing a brand kit the person can read, every page is drafted in it
  ([brand-kit.md](../011-theme/brand-kit.md) "AI page building", Work Tracker 1662): headings in the kit's heading
  face, other texts in its body face, an article in both and the kit's accent. A deck built on its blank tab has the
  kit applied over the Look in the same edit (the Look's finish and page designs, the kit's colours and faces), and its
  title slide carries the kit's logo as Apply Brand Kit places it. A blank slide holding only the kit's logo (a team
  deck started branded) is still blank. With no kit worn, or one the person can't read, the pages are drafted as on
  any tab.
- **Where they land.** On a tab holding only its blank page, the pages take its place. Otherwise they go right after
  the page here, in outline order. An article made on a tab of articles is a new article after the one here.

## One edit, live, and the AI's

- **One undo step.** The whole build is one tab edit: Undo takes every page away, and their slides and notes with
  them (as an import's, [office-import.md](../020-import-export/office-import.md) "One undo step").
- **Live.** It reaches everyone with the tab open as any edit does, the pages arriving together.
- **Attributed to the AI.** Before the build lands, the tab as it stood is kept as a **Before an AI edit** version
  naming the person ([version-history.md](../006-document/version-history.md) "When a version is kept", `agent`), so
  the version history marks what AI made and Restore takes the document back as it was, after the toast's Undo has
  gone. The toast says the pages were made with AI.
- **At the limits.** A build that would pass the tab's 100 pages is refused before it starts, the Outline saying how
  many rows fit; a lock or a peer's change of kind meanwhile refuses the edit, and the dialog says so with the pages
  kept.

## Which AI makes it, and what it costs

Describe a Page's ([describe-a-page.md](./describe-a-page.md) "Which AI makes it"): the team's or the person's key,
else built-in AI. Every ask is one **step**, enforced by the api on each request: the outline, one row regenerated,
one page made. On built-in AI each step is one of the day's built-in questions (Ask's count), and with Pro on each
costs **1 AI credit** (`AI_CREDIT_COSTS.pageDraft`), spent only once its words are in hand: a refused, failed or
cancelled step costs nothing, and a step refused for the day or the month stops the build. A key spends neither.

## Privacy

Only the person's words, the outline and the catalogue's names, descriptions and samples go to the model: nothing
else of the document. Nothing logs the words, the outline or a reply; the log says the step, the kind, the layout
picked, how many asks and how long.

## Quality: the eval set

Weak output costs more than no output, so the bar is held by an eval set checked into the repo
(`apps/api/src/document-drafts/eval/`): at least 20 described documents and 5 pasted ones (Markdown and Word text),
across the three kinds, each with the model's recorded replies. CI runs every case through the real reading, layout
choice, build and lint and fails on any page that overflows, holds an empty text or a sample, repeats a layout, lacks
its notes (a slide) or fails the lint. CI never calls a model (no paid key in CI); a person re-records the replies
against a real model with their own key (`corepack pnpm --filter @livedocuments/api eval:record`), and the recorded
replies also drive the api in local development when `DRAFTS_RECORDED=1` is set on it, so the feature can be tried
with no AI at all. A laid-out page's replies run in the order asked: its category, its layout, its words. The
recordings made before the category ask came in (Work Tracker 1767) had each page's category reply added: the
category of the layout that recording chose, so every case's pages land on the layouts they did before.

## Telemetry

`UI · Opened · DescribeDocument` when the dialog opens on the whole document (from the start, `UI · Opened ·
DescribeDocumentStart`); `Tab · Changed · DocumentDescribed` when a build lands. None carries the words, the
outline or a layout.

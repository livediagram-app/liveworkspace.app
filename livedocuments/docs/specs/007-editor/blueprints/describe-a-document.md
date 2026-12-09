# Describe a Document: blueprint

How [Describe a Document](../describe-a-document.md) is built. Three api steps on Describe a Page's AI door and asks,
one pure build in the agents' engine, the lint's fit, and the editor's dialog. Describe a Page's guest gate (Work
Tracker 1652) is here too, as both features share it.

## Wire (`packages/api-schema/src/document-drafts.ts`)

- `DOCUMENT_DRAFTS_PATH` = `document-drafts`; `DOCUMENT_DRAFT_KINDS` = slide, infographic, article.
- Limits: `DOCUMENT_DRAFT_SOURCE_MAX` 20,000 (the box), `DOCUMENT_DRAFT_PAGES_MIN` 2 and `_MAX` 20 (Length),
  `DOCUMENT_DRAFT_ROWS_MAX` 20 (rows), `DOCUMENT_DRAFT_POINTS_MAX` 6, `DOCUMENT_DRAFT_POINT_MAX` 200,
  `DOCUMENT_DRAFT_TITLE_MAX` 120, `DOCUMENT_DRAFT_AUDIENCE_MAX` 120, `DOCUMENT_DRAFT_NOTES_MAX` 600.
- `DocumentDraftTone`: auto, formal, neutral, friendly, bold.
- `DraftOutline` `{ title, summary, style, rows: { title, points[] }[] }` (`style` a `STYLE_RECIPES` id).
- `DocumentDraftRequest`: the shared `{ documentId, tabId, kind, teamId?, ai? }` and one of
  `{ step: 'outline', prompt, pages: number | null, audience?, tone? }`,
  `{ step: 'row', prompt, outline, index }` (Regenerate) and `{ step: 'page', outline, index, used: string[] }`
  (the layouts already on the document's pages, in order).
- Answers: `{ outline, provider, model }`, `{ row, provider, model }`, `{ page: DocumentPageDraft, provider, model }`,
  `DocumentPageDraft` = `{ draft: PageDraft, notes?: string }` (an article's section a `writing` draft of its
  `## title` and body). Refusals are Describe a Page's codes (`PAGE_DRAFT_ERRORS`), so one reader serves both.

## The api

- **Route** `POST /api/document-drafts` (`apps/api/src/routes/document-drafts.ts`, `handleDocumentDrafts`). Who,
  which AI and the refusals are Describe a Page's, shared from `apps/api/src/routes/draft-ai.ts` (`openDraftAi`:
  the signed-in check, the edit grant on the tab, `openAiDraft` with `PAGE_DRAFT_WORDS`). Each request is one step:
  one `openAiDraft`, its asks, then `ai.charge(AI_CREDIT_COSTS.pageDraft)` once the words are in hand.
- **The steps** (`apps/api/src/document-drafts/steps.ts`), each over an `Ask` (`(request) => Promise<{ text, model }
| { refused }>`), so the route, the eval and the recorded mode run the same code:
  - `draftOutline(ask, kind, input)`: one ask (`outlineRequest`, `outline-asks.ts`): the person's words fenced, the
    kind, the Length (or Auto's rule), audience and tone, and the style recipes (`STYLE_RECIPES`, id and occasion).
    `readOutline` keeps rows with a title, cuts every text to its cap, drops placeholder points (`isPlaceholder`),
    caps rows at the Length asked (else 20) and points at 6, and reads an unknown style as `pickStyleRecipe` of the
    words (else the first). `{ "title": null }` is off topic. A reply with no row is unreadable.
  - `draftRow(ask, kind, input, outline, index)`: one ask (`rowRequest`): the outline with the row marked, asked for
    a new `{ title, points }` unlike the one there; `readRow` as a row of `readOutline`.
  - `draftPage(ask, kind, outline, index, used)`: a slide or an infographic page is Describe a Page's two asks on a
    prompt built from the row (`rowPrompt`: the document's title, "Slide 3 of 10", the place (opening, body,
    closing), the row's title and points): `chooseLayoutRequest(kind, prompt, offer)` and `readLayoutChoice` over
    `offeredCatalogue(kind, prompt, offer)`, where `offer` is `{ exclude: used, pictures: false, lists }`: no layout
    already used (unless every one is, then only not the last), no layout with a picture frame (`pictures`, an
    `image` element as built), and no bullet layout (`list`: it holds `bullets[...]` slots and no figures or cards)
    once a third of the pages before were lists. Then `fillLayoutRequest(kind, layout, prompt, { notes })`, a slide's
    asking for `"notes"` beside the slots, read by `readLayoutFill` and `readNotes` (one paragraph, cut at
    `DOCUMENT_DRAFT_NOTES_MAX`, a placeholder read as none), with Describe a Page's one retry on placeholders or a
    repeated number. An article's section is one ask (`sectionRequest`): `{ "markdown" }` for the row, read by
    `readWriting`'s line rules, its heading the row's title.
- **Recorded replies** (`apps/api/src/document-drafts/recorded.ts`): with `DRAFTS_RECORDED` = `1` on the Worker
  (set only by a person on `wrangler dev`, never in `wrangler.toml`), both Describe routes skip `openAiDraft` and
  answer from the eval cases: the case whose prompt the request's matches, else the kind's first, its reply for the
  step and the ask (`outline`, `row`, `choose`, `fill`, `write`). Provider `recorded`, nothing spent.
- **Log**: `[document-draft] step` with the step, kind, index, layout, asks and time; never words or replies.
- **Before an AI edit** (`apps/api/src/routes/versions.ts`, door `before-ai`): `POST
/api/documents/:id/tabs/:tabId/versions/before-ai`, an Editor's (`gateEdit`) who is signed in, runs
  `agentVersionStatement` with the token id `describe-a-document` and the caller as author, answering
  `{ kept }`.

## The engine (`packages/edit-operations/src/pages`)

- `drafted-page.ts`: `withDraftedPage(tab, draft, opts)`, moved here from the editor whole (Describe a Page's
  edit), so the editor, the build and the eval make a page alike.
- `drafted-document.ts`: `withDraftedDocument(tab, build, opts)`, pure. `build` is `{ kind, outline, pages:
DocumentPageDraft[] }`. It refuses (null) past `MAX_PAGES`, for a tab of another kind, or a page that cannot land.
  On a blank tab (one page, no elements, of the kind or unchosen) it first chooses the kind, then applies the
  outline's style as `tab_style` (decks and infographics), then adds each laid page after the one before (the first
  after the blank) and finally removes the blank; elsewhere it adds after `opts.after`. An article joins the
  sections under the outline's title and summary as front matter into one `writing` draft. Answers `{ tab, pageIds,
flow, notes: PageSlideDetail[] }`.

## The fit (`packages/diagram-lint/src/fit-texts.ts`)

`fitDraftedTexts(tab, elementIds)`: lints the tab (`lintTab`, silent), and for each `text-overflow` on an element
of the new pages sets it one `textSize` smaller (down to `sm`), up to three rounds; a text still over then has its
words cut at a word with "…" to the lines it holds. Answers the tab and `findings`, the `error`s and
`text-overflow`s left on the new pages (none expected). `draftedPageFaults(tab, elementIds)` (the eval's score and
the editor's last check) counts overflows, empty texts and a layout's sample words left.

## The editor

- **Calls** (`apps/editor/lib/api/document-drafts.ts`): `outlineDocument`, `regenerateRow`, `draftDocumentPage` and
  `keepBeforeAiVersion`, refusals read as `PageDraftRefusal`.
- **The edit** (`hooks/editor/page-edits.ts` `addDraftedDocument(build, engine)`): `withDraftedDocument` then
  `fitDraftedTexts` on the newest tab inside `commitTab` (one undo), the view to the first new page, and the notes to
  the deck (`PageDeckControls.adoptNotes`, `adoptImportedSlides`), as an import's are.
- **UI** (`components/canvas/describe-page/`):
  - `DescribeHost` holds the scope (page or document) and draws `DescribePageHost` or `DescribeDocumentHost`, the
    switch (`DescribeScopeSwitch`, a radio group) handed to both dialogs' headers.
  - `DescribeDocumentDialog`: the three steps (`DescribeDocumentForm`, `DescribeOutline`, `DescribeBuildList`) in
    one fixed-height body; `useDocumentBuild` runs the pages two at a time with an `AbortController`, keeps the made
    ones by row (a changed row drops its page), and stops on the first refusal.
  - `DescribePageButton` draws for a guest Editor too, with `SignInBadge`; a guest's press opens
    `DescribeSignInGate` (`SyncGateDialog` with `SyncDocumentPrompt`, `describeSignInHref`).
  - `describe-request.ts`: the one ask to open the dialog from outside Contents (a start tile, the sign-in's return
    `?describe=page|document&describePage=<id>`), taken once; `DescribeRequestHost` (always mounted with the canvas
    chrome in Pages) draws `DescribeHost` for it.
- **The start** (`components/start/start-template-items.ts`, `StartFromTemplates.tsx`): a `describe-it` group after
  Blank Pages with `describe:slide`, `describe:article` and `describe:infographic` cards (`describe-card.tsx`), badged
  Sign In for a guest; choosing one lands the kind's blank (`chooseTemplate`) and asks for the dialog.

## Tests

- `apps/api/src/document-drafts/*.test.ts`, `routes/document-drafts.test.ts`: each step's asks and readers, the
  route's roles, refusals, recorded mode and charge.
- `apps/api/src/document-drafts/eval/document-eval.test.ts`: every case scored (`score.ts`).
- `packages/edit-operations/src/pages/drafted-document.test.ts`, `packages/diagram-lint/src/fit-texts.test.ts`.
- The editor's dialog steps, the build runner, the switch, the guest badge and gate, the request and the start tiles.

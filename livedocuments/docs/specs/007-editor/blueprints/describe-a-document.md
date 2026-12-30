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
  - `draftPage(ask, kind, outline, index, used)`: a slide or an infographic page is Describe a Page's three asks on a
    prompt built from the row (`rowPrompt`: the document's title, "Slide 3 of 10", the place (opening, body,
    closing), the row's title and points): `chooseCategoryRequest(kind, prompt, offer)` and `readCategoryChoice`, then
    `chooseLayoutRequest(kind, prompt, category, offer)` and `readLayoutChoice` over
    `offeredCatalogue(kind, prompt, offer)` in that category, where `offer` is `{ exclude: used, pictures: false, lists }`: no layout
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
  step and the ask (`outline`, `row`, `category`, `choose`, `fill`, `write`). Provider `recorded`, nothing spent.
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

## The fit (`../packages/diagram-lint/src/document/fit-texts.ts`)

`fitDraftedTexts(tab, elementIds)`: for each text of the new pages that `textFits` finds over its box (the
`text-overflow` check's own measure, `labelLinesOf`), steps its drawn size down in exact pixels (`textScale`, 90% a
step) while it stays at or over `FIT_MIN_PX` (16 px drawn, the smallest body size), then cuts its words at a word
with "…" to the lines it holds (a binary search over the words). Answers the tab and `findings`
(`draftedFindings`: the lint's `error`s and `text-overflow`s left on the new pages, none expected). The eval scores
the same faults itself (`apps/api/src/document-drafts/eval/score.ts`: overflows, empty texts and placeholders,
repeated layouts, lists over a third, missing notes, cut and shrunk texts).

## The editor

- **Calls**: `draftDocumentStep(accountId, request, signal)` (`apps/editor/lib/api/document-drafts.ts`), one step a
  request, refusals read as `PageDraftRefusal` (`refusalOf`, shared with `page-drafts.ts`); `apiBeforeAiEdit(who,
documentId, tabId)` (`lib/api/versions.ts`).
- **The edit** (`hooks/editor/page-draft-edits.ts` `addDraftedDocument(build, engine, after?)`, on the view's page
  edits): `withDraftedDocumentFitted` (`page-draft-edit.ts`: `withDraftedDocument`, then `fitDraftedTexts` on the
  elements it added) inside one `commitTab` (one undo), built again on a newer tab when a peer changed it meanwhile
  (its ids the ones that landed), the view to the first new page; the notes go to the deck
  (`PageDeckControls.adoptNotes`, `adoptImportedSlides`), as an import's do. `blankPageOf` is
  `@livedocuments/document`'s (`article-pages.ts`), read by the build and the dialog alike.
- **The brand kit**: `DescribeDocumentHost.land` asks `draftBrand({ tab, teamId, titleSlide, placeLogo })`
  (`lib/brand-kit/draft-brand.ts`), `titleSlide` on a deck's blank tab, where the kit's light-pages and dark-pages
  logos are placed (`placeBrandLogo`, once when they are the same picture) before the edit. `addDraftedDocument(build,
engine, after, brand)` runs `withDraftBranded` on the build and on its rebuild: a build that took a blank tab's
  place (`replaced`, of any kind) has the whole kit applied over the Look (`withBrandKitApplied`, the
  logo of the side `brandLogoSide` reads off the built title slide); any other has the kit's faces put on the elements
  and the article it made (`withBrandFacesOn`). `blankPageOf` (`@livedocuments/document`) counts a tab whose only
  elements are kit logos (`isBrandLogo`, the `brand-logo-` id) as blank, and `pageRemoved` takes the logo with the
  blank page.
- **UI** (`components/canvas/describe-page/`):
  - `describe-scope.ts`: `openingScope` (the whole document on a tab holding only its blank page), apart from the
    dialogs so the button and the request host read it unloaded.
  - `DescribeHost` holds the scope and draws `DescribePageHost` or `DescribeDocumentHost` (each its own chunk), the
    switch (`DescribeScopeSwitch`, the shared `SegmentedToggle`, filling) over both dialogs' bodies, which keep one
    height with it (`DESCRIBE_BODY_SWITCHED`).
  - `DescribeDocumentHost` asks each step as the editor is when it is sent, and lands the pages (Before an AI edit,
    `addDraftedDocument`, the notes, the toast). `DescribeDocumentDialog` draws the three steps in one fixed-height
    body: the Describe step (`DescribePrompt` with Length, Audience and Tone), `DescribeOutline`,
    `DescribeBuildList`; `useDocumentBuild` runs the pages two at a time with an `AbortController`, keeps the made
    ones by their row's words (a changed row asks again), asks a page again once when it took a layout made beside
    it, and stops on the first refusal.
  - `DescribePageButton` draws for a guest Editor too (once sign-in has answered), with `SignInBadge`
    (`@liveworkspace/ui`); a guest's press opens `DescribeSignInGate` (`SyncGateDialog` with `SyncDocumentPrompt`,
    `describeSignInHref`).
  - `describe-request.ts`: the one ask to open the dialog from outside Contents (a start tile, the sign-in's return
    `?describe=page|document&describePage=<id>`), taken once; `DescribeRequestHost` (always mounted with the canvas
    chrome in Pages) waits for sign-in to answer and for a page of the ask's kind, then draws `DescribeHost`, or the
    gate for a guest.
- **The start** (`components/start/describe-card.tsx`, `StartFromTemplates.tsx`): a `describe-it` group after Blank
  Pages with `describe:slide`, `describe:article` and `describe:infographic` cards, badged Sign In for a guest, shown
  where the start is handed `onDescribe` (the editor's, not the start before a document is made); choosing one lands
  the kind's blank (`chooseTemplate`) and asks for the dialog.

## Tests

- `apps/api/src/document-drafts/*.test.ts`, `routes/document-drafts.test.ts`: each step's asks and readers, the
  route's roles, refusals, recorded mode and charge.
- `apps/api/src/document-drafts/eval/document-eval.test.ts`: every case scored (`score.ts`).
- `packages/edit-operations/src/pages/drafted-document.test.ts`, `../packages/diagram-lint/src/document/fit-texts.test.ts`.
- The editor's dialog steps, the build runner, the switch, the guest badge and gate, the request and the start tiles.

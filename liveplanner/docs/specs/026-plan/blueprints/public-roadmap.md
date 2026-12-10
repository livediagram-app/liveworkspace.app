# Public roadmap blueprint

Derived from [public-roadmap.md](../public-roadmap.md) (Work Tracker 936): the roadmaps table, the managing routes,
the public read and vote, the idea view's read, ideas suggested on the page and Your Ideas, the vote field and its
sort, the editor's Publish Roadmap dialog and the public page.

## Domain and naming

| Spec term        | Identifier                                                                                   |
| ---------------- | -------------------------------------------------------------------------------------------- |
| public roadmap   | `PublishedRoadmap` (api-schema), row type `RoadmapRow`, table `roadmaps`                     |
| roadmap settings | `RoadmapSettings` `{ title, intro?, columns, types, fields, voting, formCode, ideas? }`      |
| Ideas column     | `RoadmapIdeas` `{ status }` (`settings.ideas`)                                               |
| idea             | `RoadmapIdeaRequest`, `RoadmapIdeaResponse`; row in `roadmap_ideas`; `sendIdea`              |
| idea view        | `PublicRoadmapCardView`, `publicCardViewOf(input)`                                           |
| Your Ideas       | `RoadmapMyIdea`, `RoadmapMyIdeasResponse`, `myIdeas`                                         |
| roadmap link     | `roadmapPath(planId, code)` → `/roadmap/<plan id>/<code>`                                    |
| roadmap code     | `code`, `ROADMAP_CODE_PATTERN` `^lpr_[A-Za-z0-9_-]{22}$`, made by `newRoadmapCode()`         |
| roadmap fields   | `RoadmapField`, the allowlist `ROADMAP_FIELDS`                                               |
| upvote           | `withPublicVote(item, voter, up)` (items), voter id `publicVoterId(planId, browser)` (`rv:`) |
| the public page  | `PublicRoadmap`, `PublicRoadmapColumn`, `PublicRoadmapCard` (api-schema)                     |
| suggestion form  | `RoadmapForm` `{ code, heading, tabName, statuses }`; `formStatusesOf(form)`                 |
| Unpublish        | `unpublishRoadmap(env, planId, boardId)`                                                     |
| who may publish  | `roadmapOwner(ctx, projectId)` (api), `roadmapScopeFor(input)` (editor)                      |

## Files

- `packages/api-schema/src/roadmap.ts`: the constants and wire types above, `ROADMAP_ERRORS`.
- `packages/items/src/public-votes.ts`: `PUBLIC_VOTER_PREFIX` (`rv:`), `withPublicVote`, `hasPublicVote`.
- `packages/items/src/board-sort.ts`: `votes` joins `BOARD_SORT_BUILT_INS`; custom `votes` fields join
  `BOARD_SORT_KINDS`; both read `itemVoteTotal`.
- `apps/api/src/roadmap/roadmap-store.ts`: `ROADMAPS_SCHEMA`, `publishRoadmap`, `setRoadmapSettings`,
  `unpublishRoadmap`, `roadmapsOf`, `roadmapByCode`, `takeRoadmapVote`.
- `apps/api/src/roadmap/roadmap-code.ts`: `newRoadmapCode()`, `publicVoterId(planId, browser)`.
- `apps/api/src/roadmap/roadmap-boards.ts`: `roadmapBoardsOf(env, planId)`, `roadmapFormsOf(env, planId)`,
  `formStatusesOf(form)`, `boardOnTab(tab, boardId)`.
- `packages/api-schema/src/roadmap-view.ts` (pure, exported from `@liveplanner/api-schema`): `onRoadmap(roadmap, setup,
item, types)`, `publicRoadmapOf(input)` (`RoadmapViewInput`),
  `publicCardOf(item, settings, types, voter, { whole })`, `publicCardViewOf(input)`, `summaryOf(text)`,
  `roadmapColumnColor(setup, status, palette)` (the column's colour, else the theme palette's in the board's order).
  Its inputs take `palette`, which `roadmap-public.ts` and `roadmap-ideas.ts` fill from `themePalette(tab)`
  (`packages/project/src/form-look.ts`: the light half's palette strokes, at most eight; empty without a palette).
  Shared: the public route builds the page with it and the dialog's preview builds the same page from the editor's
  cards (Work Tracker 1623).
- `apps/api/src/roadmap/roadmap-ideas.ts` (in the room): `sendIdea` (the POST), `myIdeas` (Your Ideas), `roadmapPerson`
  (the maker), `ideaText`, `ROADMAP_IDEAS_PER_BROWSER_HOUR` (5), `ROADMAP_IDEAS_PER_HOUR` (50).
- `apps/api/src/roadmap/roadmap-ideas-store.ts`: `ROADMAP_IDEAS_SCHEMA` (V47), `roadmapIdeasThisHour`,
  `recordRoadmapIdea`, `roadmapIdeasOf`, `dropRoadmapIdeas`.
- `apps/api/src/roadmap/roadmap-boards.ts` also `roadmapBoardNow(env, planId, roadmap)`: the board as its tab holds it
  now, or null.
- `apps/api/src/roadmap/roadmap-public.ts` (in the room): `answerRoadmap(ctx)`: the door (`doorOf`: read, vote, card,
  ideas) and its method, then the read, the vote, the idea view's read (`cardView`) or the ideas (roadmap-ideas.ts).
- `apps/api/src/roadmap/roadmap-memo.ts`: `RoadmapMemo` (the room's kept pages, `ROADMAP_MEMO_MAX`), `BuiltRoadmap`
  `{ page, shown }`, `pageFor(built, voter)`, `shownOf(page, items)`. The room makes one per instance as
  `PlanEnv.ROADMAP_MEMO`, stamped by `SELECT total_changes()` on its SQLite (`plan-room.ts`).
- `apps/api/src/routes/roadmap-routes.ts`: `handleRoadmapRoutes(ctx)`, dispatched from
  `project-subresource-routes.ts` after the calendar feed's.
- `apps/api/src/routes/roadmap-public-route.ts`: `handleRoadmaps(ctx)`, the worker's `roadmaps` case: the path's
  shape (plain `404 not_found`) and method (`405`), so the OpenAPI probe and a bad path never wake a room, then the room's `roadmap(planId, request)` RPC (`plan-room.ts` handing it to `roadmap/roadmap-room.ts`, `plan-client.ts`), which answers null-plan
  ids `404` without making a schema (`bindStoredPlan`).
- `apps/api/src/index.ts`: `/api/roadmaps` limited per network on `FORM_RATE_LIMITER` (`roadmap:` for votes,
  `roadmap-read:` for reads) and kept out of the per-owner write limit, as `/api/forms` is; its `429 rate_limited`
  carries `Retry-After: 60` (`roadmapRateLimited`), exposed to the page by `responses.ts`'s CORS list.
- `plan-schema.ts`: V32, `ROADMAPS_SCHEMA`; V47, `ROADMAP_IDEAS_SCHEMA`.
- Editor `components/roadmap/`: `roadmap-client.ts` (the three managing calls), `roadmap-gate.ts`
  (`roadmapScopeFor`), `roadmap-defaults.ts` (`defaultRoadmapSettings`, `defaultIdeasStatus`, `TRIAGE_NAMES`), `RoadmapContext.tsx`,
  `RoadmapHost.tsx` (the door; the dialog loads on first open), `RoadmapDialog.tsx`, `RoadmapSettingsForm.tsx`,
  `RoadmapSection.tsx` (a labelled section), `RoadmapSourcePicker.tsx` (the Board section: Tab and Board pills),
  `RoadmapStatus.tsx` (the status strip), `RoadmapPreview.tsx` (`RoadmapPreview`, `previewZoom`),
  `use-roadmap-preview.ts` (`useRoadmapPreview(board, settings)`, `ROADMAP_PREVIEW_CARDS` 4), `RoadmapSkeleton.tsx`,
  `roadmap-tools-item.tsx` (the Tools row, `useRoadmapToolsItem`: **Publish Roadmap…**, not `inPlace`, so Tools
  closes and the dialog opens as a modal). `RoadmapHost` takes the plan's `itemTypes`
  (`ItemTypesSlice`, from `ctx.plan.context`) and hands it to the dialog as `cardTypes`, which it changes to add Votes
  to a published roadmap's types (an effect, each type tried once per opening); `namesOf` joins type names.
- Editor, the board's Roadmap pill (spec "On the board"): `RoadmapContext.tsx` also holds `RoadmapBoardsContext`
  (`useRoadmapOnBoard(boardId)`: the board's `PublishedRoadmap` or null, and `manage()`), which `RoadmapHost` provides
  for someone who may publish (`roadmapScopeFor`), null otherwise. `use-roadmaps-on-boards.ts`
  (`useRoadmapsOnBoards(scope)`) reads `readRoadmaps` once, on the first `want()` (the first pill mounted), and keeps
  the roadmaps by board id; `RoadmapDialog`'s `onRoadmaps` hands it every change of its own list (a read, Publish, a
  settings save, Unpublish), and its `startBoardId` opens it on the pill's board (the board's tab picked from the
  first read only: a tier or focus re-read, `useTierReread`, keeps the tab picked since, Work Tracker 1661).
  `RoadmapBoardPill.tsx` draws the pill in `PlanBoardHeader`'s widget zone after `FormBoardStrip`, both through
  `components/plan/widgets/BoardStripPill.tsx` (`BoardStripPill`, `BoardStripButton`: the shell, glyph, name, dot and
  icon buttons the Form pill had). The pill shows the word Roadmap (the title is its `aria-label`); on a phone the
  shell is `phone:hidden` and a 28 px `data-roadmap-phone` button (megaphone, green dot) opens the dialog instead, and
  `FormBoardStrip` (given `boardId`) hides its Copy Form Link there (`phone:hidden`) while the board has a roadmap.
- `packages/items/src/card-display.ts`: `typeShowsVotes(type)` (the built-in Votes in its fields and its Detailed
  layout), `withVotesShown(type)` (the field added, then placed last in the Detailed Footer when the layout leaves it
  out). The built-in Project type carries `votes` (`item-types.ts`) and its Detailed default places it after
  Comments.
- Editor public page: `app/roadmap/[...slug]/page.tsx` (one placeholder; a catch-all, so `next dev` serves both parts),
  `lib/roadmap-path.ts` (`ROADMAP_PLACEHOLDER_PATH`, `isRoadmapPath`, `roadmapFromPath`), `lib/api/roadmaps-public.ts`,
  (`loadPublicRoadmap`, `sendRoadmapVote`, `loadRoadmapCard`, `sendRoadmapIdea`, `loadMyIdeas`),
  `lib/public-browser-id.ts` (shared with the form footer), and in `components/roadmap/public/`:
  - `RoadmapPage.tsx`: the states, the address (`?q`, `?sort`, `?type`, `?voted`, `?view`, `?idea`, kept in a
    `viewRef` and written once per change; opening an idea pushes, closing it goes Back), the votes, and the three
    dialogs loaded with `next/dynamic` on first open.
  - `roadmap-view-state.ts` (pure): `readViewState`, `viewSearch`, `cardMatches`, `shownColumns`, `cardTypesOf`,
    `similarCards`, `cardOrder`, `EMPTY_VIEW`.
  - `RoadmapHero.tsx` (header), `RoadmapToolbar.tsx` (search, filters, sort, view), `RoadmapBoardView.tsx` (columns,
    phone column pills), `RoadmapListView.tsx`, `RoadmapColumn.tsx`, `RoadmapCard.tsx` (`OpenTitle` stretched over
    the card), `VoteButton.tsx`, `roadmap-ui.tsx` (glyphs, `LookScope`, shared classes).
  - `RoadmapDialogShell.tsx` (the `Dialog` in the page's look), `IdeaDialog.tsx`, `SuggestIdeaDialog.tsx`,
    `YourIdeasDialog.tsx`, `roadmap-my-ideas.ts` (the browser's idea count in localStorage,
    `liveplanner:roadmap-ideas:<code>`, so Your Ideas is asked for only once there is one). `src/worker.ts` rewrites `/roadmap/*` onto the placeholder. `LIVE_ROUTE_SEGMENTS`
    gains `roadmap`.

## Data and persistence

```sql
CREATE TABLE IF NOT EXISTS roadmaps (
  plan_id     TEXT    NOT NULL REFERENCES plan (id) ON DELETE CASCADE,
  board_id    TEXT    NOT NULL,          -- the plan-board element id
  tab_id      TEXT    NOT NULL,          -- the tab the board was on when published
  code        TEXT    NOT NULL,          -- lpr_…, the link's code; kept plain (a public address)
  settings    TEXT    NOT NULL,          -- RoadmapSettings as JSON
  created_at  INTEGER NOT NULL,
  hour_start  INTEGER NOT NULL DEFAULT 0, -- the vote cap's window and count
  hour_count  INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY (plan_id, board_id)
);
CREATE UNIQUE INDEX IF NOT EXISTS roadmaps_code ON roadmaps (code);

-- V47: the ideas visitors suggested on the page.
CREATE TABLE IF NOT EXISTS roadmap_ideas (
  code        TEXT    NOT NULL,          -- the roadmap's code
  card_id     TEXT    NOT NULL,          -- the card the idea made
  voter       TEXT    NOT NULL,          -- rv:…, the browser's hashed voter id
  created_at  INTEGER NOT NULL,
  PRIMARY KEY (code, card_id)
);
CREATE INDEX IF NOT EXISTS roadmap_ideas_voter ON roadmap_ideas (code, voter, created_at);
CREATE INDEX IF NOT EXISTS roadmap_ideas_time ON roadmap_ideas (code, created_at);
```

- `roadmap_ideas`: no address, name or email, only the salted voter hash the votes already use. Unpublish deletes a
  roadmap's rows (`remove` in roadmap-routes.ts, before the roadmap row); the plan's purge drops them with its
  storage. Not copied with the plan.

- Classification: configuration only; no person is stored (votes live on the cards). Not copied with the plan, not
  in exports or the Drive file; purge drops it with the plan's storage. A plan schema step, append-only; a room
  migrates itself on first use (no D1 migration, nothing applied remotely).

## Behaviour and state

- `roadmapOwner`: `requireOwner` (401); the plan (`getProject`, 404); no `token`, no `workbench`; `grantOn` set with
  `shareCode === null`, `tabScope === null` and not `community`. Else 403 `roadmap_needs_owner`, logged
  `[roadmap] refused { reason }` (`not_in_person`, `no_owner_grant`).
- Settings check (`readSettings(raw, board, forms)`): `title` a string trimmed to 1..`ROADMAP_TITLE_MAX`; `columns`
  a non-empty list of distinct statuses of the board's columns; `types` a non-empty list of distinct ids among the
  types the board shows; `fields` distinct members of `ROADMAP_FIELDS`; `voting` a boolean; `formCode` null or a
  form `roadmapFormsOf` lists. Stored in the board's column order and the catalogue's type order. Else 400
  `roadmap_invalid`; a form landing in a chosen column: 400 `roadmap_suggestions_public`. The board must be
  publishable: found on a board tab, not `allCards`, not `archive`, with columns (else 400 `roadmap_invalid`).
- `PUT /roadmaps/:boardId`: no row: `publishRoadmap` (a fresh code), 201; a row: `setRoadmapSettings` (same code;
  `tab_id` refreshed), 200. Both answer `{ roadmap }`.
- `DELETE /roadmaps/:boardId`: the row deleted; 204 either way.
- `GET /roadmaps`: `{ roadmaps, boards, forms }`, roadmaps of boards that still exist only.
- Public read: the path `^/api/roadmaps/([A-Za-z0-9_-]{1,200})/(lpr_[A-Za-z0-9_-]{22})(/votes)?$` (else 404);
  `GET` for the read, `POST` for `/votes` (else 405); the room: `bindStoredPlan` (false: 404 `no_plan`), the plan row
  and not trashed (`getProject`; trashed or none: 404); `roadmapByCode` (404 `unknown_code`); the board on its tab
  (`boardOnTab`, publishable; else 404 `no_board`); then the view.
- The kept page (`read`): the browser's voter id first; `ROADMAP_MEMO.get(code)` answers while the stamp it was kept
  with equals `total_changes()` now; else the stamp is read, the page built for no voter (`build`: board, types,
  items, suggestion form, `publicRoadmapOf` with `voter: null`, `shownOf`), kept under the code with that stamp, and
  answered. `pageFor` marks `voted` from the kept cards for this browser. Every write in the room, through any path
  (items, tabs, the type catalogue, form links, the roadmaps row and its vote hour, the KV storage), moves
  `total_changes()`, so the next read builds again; a write landing during a build leaves the kept page's stamp
  behind it. Unpublish deletes the row, so `roadmapByCode` misses before the memo is asked; a board gone misses
  in `build` and nothing is kept. In memory only: a room woken again starts empty.
- `publicRoadmapOf`: for each chosen column in the board's order, the live cards (`!isArchived`, status not
  `trash`) with that status whose type is chosen and the board shows (`boardShowsType`), sorted by the board's
  `sortBy` (`sortCards`) else rank; `count` all of them, `cards` the first `ROADMAP_COLUMN_CARDS_MAX`. Each card is
  built field by field from the allowlist (`id`, `title` always; `votes` and `voted` with voting; each chosen field
  only when it has a value): never a spread of the item.
- Vote: body `{ card, browser, up, website }` (`card` 1..200, `browser` `ROADMAP_BROWSER_PATTERN`, `up` boolean; else
  400 `roadmap_vote_invalid`). Voting off: 404. `website` filled: 201 `{ votes: 0, voted: false }`, nothing written,
  logged `dropped`. The card must pass `onRoadmap` (else 404 `card_not_found`). `takeRoadmapVote` (500 an hour; else
  429 `roadmap_busy`). Then `writeVote`, a guarded write of the one card (read, `withPublicVote`, the plan fields
  budget, `updateItemsAtRev` at the rev read, retried up to `ITEM_WRITE_RETRIES` as every item write is) with no
  caller person, so no share grant is asked of an anonymous visitor: unchanged (already voted, or not voted and
  taking back): nothing written; full (500 voters, adding): 409 `roadmap_votes_full`, the hour's count given back. The
  write relays the card to every open editor (`relay`), keeps no history entry (as a tally keeps none), and the room
  notes the write (`noteWrite`) so the index hears of it. Answer 200 `{ votes, voted }`.
- `withPublicVote(item, voter, up)`: `up` and `voter` absent: votes `{ ...votes, [voter]: 1 }` unless
  `ITEM_VOTERS_MAX` voters already (`'full'`); `!up` and present: the voter removed; else `'same'`. A change raises
  `rev` by one and leaves `updatedAt`, `updatedBy` as they were (a vote is not an edit).
- `publicVoterId`: `rv:` + the first 24 hex of SHA-256(`<plan id>:<browser>`).
- Settings: `intro` a string trimmed to 0..`ROADMAP_INTRO_MAX`, stored only when not empty; `ideas` null or
  `{ status }`, a status among the board's columns (shown or hidden); `ideas` with a `formCode` is 400
  `roadmap_invalid`. A row saved before reads `intro` and `ideas` as absent: no ideas on the page.
- Page build: each column's `color` (the board column's, or null); a chosen description as `summary` (`summaryOf`:
  the first `ROADMAP_SUMMARY_MAX` characters, cut back to a space past 180) and `more`, never `description`; `typeColor`
  beside `type`; `intro`, `ideas` (`!!settings.ideas`), and `suggestPath` null while `ideas` is set.
- Idea view (`GET …/cards/:cardId`): `roadmapBoardNow`, then the catalogue, the one card (`readItems`) and the
  browser's voter id together; `publicCardViewOf` (null unless `onRoadmap`) answers `{ card, column }` with the
  description whole, else 404 `card_not_found`. Never kept.
- Idea (`POST …/ideas`): `settings.ideas` null: `roadmapMissed('ideas_off')`. Body: `title` and `details` through
  `ideaText` (tabs to spaces, CR to LF, other controls dropped; the title one line), title 3..120, details ..2,000,
  `browser` `ROADMAP_BROWSER_PATTERN`, else 400 `roadmap_idea_invalid`. `website` filled: 201, nothing written. The
  Ideas column must still be the board's, and the type the first of `settings.types` the board shows, else
  `ideas_off`. `roadmapIdeasThisHour` (one indexed count of the last hour, all and this voter's): 5 of this voter's,
  429 `roadmap_idea_limit`; 50 of everyone's, 429 `roadmap_ideas_busy`. Then `readItemCreate` (title, description,
  `place: { status }` at the column's end, `votes: { [voter]: 1 }`) and `createMany` by `roadmapPerson` (`roadmap:`
  and 8 characters of the code, "{title} roadmap", violet); a full or busy plan answers `ideas_off`. The row recorded,
  the card relayed, its history started (role system), `Plan·Sent·Idea`. 201 `{ id, title, shown }`.
- Your Ideas (`GET …/ideas`): no or a bad browser key answers `{ ideas: [] }`; else this voter's card ids (newest
  first, `ROADMAP_MY_IDEAS_MAX`), `readItems`, each: missing or trashed left out, archived `closed`, `onRoadmap`
  `shown` (its column's name and colour, votes with voting), else `review`.

## Interfaces and contracts

- `GET /api/roadmaps/:planId/:code[?browser=]` 200 `PublicRoadmap`:
  `{ title, intro, voting, ideas, suggestPath: '/form/<code>' | null, look: FormLook, columns: { name, color, count,
cards }[] }`, a card `{ id, title, votes?, voted?, summary?, more?, number?, ref?, type?, typeColor?, labels?,
start?, due? }` (`summary` the description's first `ROADMAP_SUMMARY_MAX` characters, `start`/`due` `YYYY-MM-DD`
  only, `labels` strings, `type` the type's name).
- `GET /api/roadmaps/:planId/:code/cards/:cardId[?browser=]` 200 `PublicRoadmapCardView` `{ card, column: { name,
color } }`, the card with `description` (up to `ROADMAP_DESCRIPTION_MAX`) in place of `summary`.
- `POST /api/roadmaps/:planId/:code/ideas` body `RoadmapIdeaRequest` 201 `RoadmapIdeaResponse` `{ id, title, shown }`.
- `GET /api/roadmaps/:planId/:code/ideas?browser=` 200 `RoadmapMyIdeasResponse` `{ ideas: { id, title, state,
column?, color?, votes? }[] }`.
- `POST /api/roadmaps/:planId/:code/votes` 200 `RoadmapVoteResponse` `{ votes, voted }`.
- Refusals: JSON `{ error }`, one of `ROADMAP_ERRORS`: `roadmap_not_found`, `card_not_found`, `roadmap_vote_invalid`,
  `roadmap_busy`, `roadmap_votes_full`, `roadmap_needs_owner`, `roadmap_invalid`, `roadmap_suggestions_public`,
  `roadmap_idea_invalid`, `roadmap_idea_limit`, `roadmap_ideas_busy`.
- Every public answer: `Cache-Control: no-store`, `X-Robots-Tag: noindex`, `Referrer-Policy: no-referrer`.
- Managing: `GET` 200 `RoadmapsResponse`; `PUT` body `RoadmapSettings` 201/200 `RoadmapResponse`; `DELETE` 204;
  another method 405; all `no-store`.

## Errors and edge cases

- An id nothing has written: the room answers 404 without making a schema.
- Board deleted, moved to another tab (a new element), or turned into All Cards or archive: 404 until published again.
- A chosen column renamed: its status is kept, so it still shows (by its new name); a column deleted: it is left out.
- A chosen type deleted: its cards' type no longer matches; nothing shows for it.
- A suggestion form deleted, suspended or now sending to a shown column: `suggestPath` null; the dialog lists the
  roadmap's form as gone.
- Two votes racing on one card: the write loop rereads and retries (`writeItemsWithRetry`), so neither is lost.

## Security and trust

- The allowlist is code, not configuration: `publicRoadmapOf` builds each card from named fields, and each field it
  may send has a test that it is absent when not chosen; people, comments, custom fields and the rest have a test
  that they are never in the body, however they are set on the card.
- The read never takes an Authorization header's identity into account (the room answers as no one), sets no cookie
  and logs no code or browser key.
- The browser key only marks this browser's own votes; the voter id is a salted hash, so a plan's votes do not link
  one browser across plans.
- Abuse: per-network limits (60 a minute each for reads and votes), 500 votes an hour a roadmap, the hidden field,
  500 voters a card. Guessing codes costs one indexed miss each and needs the plan id too.

## Performance and limits

- A read that builds: the room's plan row, one roadmap row (indexed), one tab, the catalogue and the plan's items
  (`listItems`, as the calendar feed and Inbox push read them, bounded by the plan's item cap), then linear work over
  the cards. Body at the caps: 200 cards a column × at most `PLAN_COLUMNS_MAX` columns × about 1.3 KB.
- A read from the kept page: the plan row, the roadmap row, one `total_changes()` and, with a browser, a copy of the
  page's cards with `voted` set. Measured on a 3,000-card plan (600 cards on the page, a 285 KB body): about 25 to
  40 ms CPU to build, about 1 to 1.5 ms from the kept page. `ROADMAP_MEMO_MAX` (8) pages a room, the shown items
  held by reference.
- A vote: one row update for the cap, one item read and one guarded write.
- The idea view: the tab, the catalogue and one item read; never `listItems`. Your Ideas: one indexed query and one
  `readItems` of at most 50. An idea: one indexed count, the create (`listItemPlaces`, as every create) and one insert.
- The page's body shrinks: each card carries at most a 240-character summary in place of up to 1,000 characters.
- The editor's dialog and the public page's code each load on their own (`next/dynamic`, its own route bundle).
- The dialog's preview builds the page once per change of the columns, types, fields, Voting, the cards or the board
  (`publicRoadmapOf`, linear in the plan's cards: the same work the public route does per build, measured 1.3 ms median,
  2.5 ms worst of 20, on a 3,000-card plan), never per keystroke: the title redraws the heading alone, and each column draws at most
  `ROADMAP_PREVIEW_CARDS` cards. Below `md` (`useMediaQuery('(max-width: 767.98px)')`) it is
  neither built nor drawn.
- The board's Roadmap pill costs one managing `GET` a plan opening, for someone who may publish, only once a board
  header is drawn (a plan open on a Sheet tab reads nothing), and nothing per header or render after it: the pills
  share one map in `RoadmapHost`, updated by the dialog's own writes. Share-link holders never read.

## Observability

- `[roadmap] idea { result }` (`made`, `invalid`, `dropped`, `limit`, `busy`, `full`), `[roadmap] idea.unmade`.
- `[roadmap] refused { reason }` (`not_in_person`, `no_owner_grant`, `invalid`, `suggestions_public`),
  `[roadmap] manage { action }` (`published`, `changed`, `unpublished`), `[roadmap] read.missed { reason }`
  (`malformed`, `no_plan`, `unknown_code`, `no_board`), `[roadmap] vote { result }` (`added`, `removed`, `same`,
  `full`, `busy`, `dropped`).

## Constants and configuration

| Constant                         | Value | Why                                                     |
| -------------------------------- | ----- | ------------------------------------------------------- |
| `ROADMAP_CODE_BYTES`             | 16    | 128 bits, 22 base64url characters                       |
| `ROADMAP_TITLE_MAX`              | 80    | A heading, as a form's                                  |
| `ROADMAP_COLUMN_CARDS_MAX`       | 200   | Bounds the body; a roadmap column is a curated list     |
| `ROADMAP_SUMMARY_MAX`            | 240   | A card's summary on the page (two lines)                |
| `ROADMAP_DESCRIPTION_MAX`        | 10000 | The idea view's description                             |
| `ROADMAP_INTRO_MAX`              | 280   | One line under the title                                |
| `ROADMAP_IDEA_TITLE_MIN/MAX`     | 3/120 | An idea's title                                         |
| `ROADMAP_IDEA_DETAILS_MAX`       | 2000  | An idea's details                                       |
| `ROADMAP_MY_IDEAS_MAX`           | 50    | Your Ideas                                              |
| `ROADMAP_IDEAS_PER_BROWSER_HOUR` | 5     | One browser's ideas an hour (safe range 1..20)          |
| `ROADMAP_IDEAS_PER_HOUR`         | 50    | One roadmap's ideas an hour (safe range 10..500)        |
| `ROADMAP_VOTES_PER_HOUR`         | 500   | As a form's responses an hour (safe range 100..2000)    |
| `FORM_RATE_LIMITER`              | 60/m  | The forms binding's own window, keyed `roadmap(-read):` |

## Presentation and UX

- Dialog (Work Tracker 1623): `Dialog` size `3xl`, `phoneSheet`, one height (`sm:h-[min(46rem,calc(100dvh-2rem))]`,
  `max-sm:h-[85dvh]`, `overflow-hidden`); `HeroDialogHeader` (`roadmapHeroArt`, subtitle "A public page of the cards
  you choose.", `underHandle`). Under it `RoadmapStatus` while a board can be published: `data-roadmap-status`
  `draft` ("Not published", "Only your team sees this board. Publish it to get a link.") or `published` (Live, the
  shared `CopyLinkField` labelled "Roadmap link" whose copy tracks `Plan·Copied·Roadmap`, Open Roadmap in a new tab;
  a grid: one row from `md`, the mark and Open Roadmap over the link below it). "Couldn't save. Try again." sits under
  the strip. Then two panes: the settings (`data-roadmap-settings`, `md:w-[24rem]`, its own scroll) and, from `md`,
  the preview pane (`aside` "Preview", `data-roadmap-preview-pane`). The settings: `RoadmapSourcePicker` (Board,
  only with a choice), the limit panel or guest note, `RoadmapSettingsForm` in `RoadmapSection`s (Page: Title
  and Intro `TextInput`s, each holding what is typed until blur or Enter and following a settings change from outside
  as it renders, never in an effect that could run after the first key and wipe it (Work Tracker 1661), Suggest an Idea `Select` (On This Page, None, the forms, Create) and, with On This Page,
  New Ideas Land In; What Shows: Columns, Card Types and Fields as accordion `ToggleList`s, one
  open at a time; Visitors: Voting `SettingsToggleRow` and the Votes line), then the warning `Callout`. The footer:
  Publish Roadmap, or Unpublish (`ConfirmPopover`) and Done; stacked full width on a phone, a row at the end from `md`
  (so its confirm opens beside Unpublish, inside the dialog). The hero's three columns sit at `right-16`, clear of
  the close button. Published: each change `PUT`s at once (optimistic,
  rolled back with "Couldn't save. Try again.").
- Preview: `useRoadmapPreview(board, settings)` finds the board's element on `ctx.tabs` (`normaliseBoardSetup` of its
  `planBoard`) and its tab's `formLook`, and runs `publicRoadmapOf` over `ctx.plan.context.items` and `.types` with
  the settings (title blank, voter null), slicing each column to `ROADMAP_PREVIEW_CARDS` (its `count` whole). Its
  memo keys on the columns, types and fields joined as strings, Voting, the board, the found set-up, the items and
  the types, never the title. Without the editor or the board's element: the chosen columns, empty, `look` null.
  `RoadmapPreview` draws a browser frame (dots, the address: the live link or "Your roadmap's link, once published")
  over the page's backdrop (`formLookProps`, `--bd-light`/`--bd-dark`), the content `inert` and `aria-hidden`, at
  `zoom` `previewZoom(paneWidth, columns)` (the page's width of 320px columns, 16px gaps and 48px padding fitted to the
  pane, clamped to 0.36..0.66, so four columns fit; the pane measured by a `ResizeObserver`). Its heading is the title as typed
  (`onTitleInput` from the form, `useDeferredValue`), its columns a memoised `PreviewColumns` of `RoadmapColumn`s, so a
  keystroke redraws the heading alone. "Vote for the ideas you want most." with Voting; Suggest an Idea with a form
  chosen or pending. Loading: `RoadmapPreviewSkeleton`; a board that cannot be published: "The preview shows here once
  a board can be published."
- Public page: the form page's look (`formLookProps`, `FormCanvasLayer`); a header card (a band through the column
  colours, title, Intro, count, Your Ideas and Suggest an Idea in the accent); a sticky toolbar; Board view: columns
  300 to 440 px in a grid that scrolls sideways (column pills on a phone); List view (the page's full width, the phone's default);
  each card a box with the vote button, number, title (the button that opens it), the summary in two lines, chips and
  dates. The idea view, Suggest an Idea and Your Ideas are `Dialog`s wrapped in `LookScope` (the portal sits outside
  the page's look). Skeleton, Not available, Error, Busy and empty column copy as the
  spec. Busy (`loadPublicRoadmap` answering `{ kind: 'busy', retryAfterMs }` from `retryAfterMs(Retry-After)`, 5 s to
  300 s, else `ROADMAP_RETRY_DEFAULT_S` 60): the Notice with Try Again, and a `setTimeout(load, retryAfterMs)` armed
  per busy answer and cleared when the state changes; `waitPhrase` words the wait.
- Add Votes: under the Voting toggle in `RoadmapSettingsForm` (`votes` prop, `RoadmapVotesNote`): a slate inset
  callout ("{names} cards don't show votes yet." and a secondary `xs` **Add Votes**), stacked on a phone; after it,
  a polite status "{names} cards now show their votes." with a check. The dialog computes the chosen types lacking
  `typeShowsVotes` from `cardTypes.types` and saves `withInheritance(types.map(withVotesShown))` through
  `saveCatalogue` (one change, one undo step).

## Accessibility

- The vote button names its card and count: "Vote for {title}, {n} votes" / "Remove your vote for {title}, …",
  `aria-pressed`. Columns are `section`s labelled by their names; cards are `article`s whose title is the button that
  opens the idea view (`aria-haspopup="dialog"`, the number and title as its name). The idea view takes ← and → for
  Previous and Next; icon-only buttons are named by `aria-label` and a `Tooltip`.
- Every control is a button or link, reachable by Tab, with the focus ring; the dialog's checkboxes are labelled.
- Text on the backdrop sits on white or dark boxes, so contrast holds in both appearances whatever the theme.

## Testing

- `packages/items` `public-votes.test.ts` (add, take back, same, full, rev, stamps kept) and `board-sort.test.ts`
  (Votes offered and sorted by total, custom Votes fields).
- `routes/roadmap-ideas-route.test.ts`: the idea view (whole description, column, voted; 404 off the roadmap; 405),
  an idea (the card, its column, type, maker and vote; shown at once in a shown column; plain text; invalid bodies;
  the hidden field; ideas off 404; the browser's and the roadmap's hourly limits; its own per-network key), Your Ideas
  (states, newest first, other browsers' left out, empty after Unpublish). `routes/roadmap-routes.test.ts`: intro and
  ideas kept or refused, ideas with a form refused.
- `packages/api-schema` `roadmap-view.test.ts`: the allowlist (summary on the page, the description only in the idea
  view, the type colour only with the type), `summaryOf`, `publicCardViewOf`, intro and ideas: each optional field absent unless chosen; people
  (assignee, Person fields, makers, voters), comments and threads, custom fields, priority, estimate, checklist,
  attachments, parent and links, status and stamps never present; unchosen columns and types, archived and trashed
  cards left out; order, count and the cap; voting off leaves no votes.
- `routes/roadmap-routes.test.ts`: owner and team member publish, change (code kept), unpublish; editor, participant,
  viewer and tab links, tokens, workbench and community refused on every route with nothing changed; invalid bodies;
  a suggestion form landing in a shown column refused; 405.
- `roadmap/roadmap-memo.test.ts` (the stamp, a stale stamp, `pageFor`, eviction) and
  `routes/roadmap-memo-route.test.ts`: a second read skips the build (`listItems` counted); a new card, a card
  changed straight in SQL, a vote, a settings change, a card type change, Unpublish and a deleted board each clear
  it; each browser's `voted` on a kept page.
- `routes/roadmap-public-route.test.ts`: the read (200, headers, `voted` by browser), unpublish revokes at once (the
  next read 404), republish makes a new code, unknown code and malformed paths 404, a trashed plan 404, a deleted
  board 404, the vote (add, take back, idempotent, card not on the roadmap 404, voting off 404, hidden field
  dropped, full 409, the hourly cap 429), 405, the per-network limit (index.ts) with `Retry-After: 60` on a
  roadmap's 429 and none on a form's.
- Editor: `roadmap-gate.test.ts` (the gate, the tab's boards, the defaults and rules), `roadmap-client.test.ts`,
  `RoadmapDialog.test.tsx` (with the host and the menu row; Add Votes: the types named, one catalogue change, the
  note gone, nothing offered with Voting off or without the card types; the layout: the status strip's two states,
  the sections, the preview following columns, Voting, Suggest an Idea and the typed title, its address, its
  placeholder and `previewZoom`; share-link roles reach no row, dialog or read; the row not `inPlace`),
  `use-roadmap-preview.test.tsx` (the allowlist over the editor's cards, the card cap and whole count, the memo kept
  across a title change, the empty fallback), `packages/ui` `CopyLinkField.test.tsx`, `roadmap-path.test.ts`,
  `RoadmapPage.test.tsx` (through `roadmaps-public.ts`; Busy: the words, the read after the window, again while
  busy, Try Again, `retryAfterMs` bounds; search and sort in the address; the idea view, Next, `?idea=` and a gone
  idea; Suggest an Idea sent, its refusals, Your Ideas asked for only after one), `roadmap-view-state.test.ts` (the
  address round trip, search, filters, sort, similar cards, a worst-case budget), `lib/api/roadmaps-public.test.ts`
  (each answer of the three new calls), `src/worker.test.ts` (the rewrite). `packages/project` `form-look.test.ts`
  (`themePalette`).
- `packages/items` `brought-types.test.ts` (the Roadmap preset brings a type with Votes on its face) and
  `card-display.test.ts` (`typeShowsVotes`, `withVotesShown`).

## Defaults ledger

D127 to D130 and D137 to D139 in [DEFAULTS.md](DEFAULTS.md).

## Tiers (Pro)

Spec "Tiers". The plan's tier is the room's `PlanTier` (blueprints/automations.md "Tiers (Pro)"); the count is the
subscription service's `publicRoadmaps` gauge, one key per roadmap: `<plan id>:<board id>`.

- `roadmap/roadmap-gauge.ts`: `claimRoadmap` (the gauge's `add`; an existing key is a success), `releaseRoadmap`,
  `syncRoadmapGauge` (adds every row whose board is there, removes every row's whose board has gone, each key told
  again at most once a minute: `PlanTier.told`), `syncPlanRoadmaps` (the upkeep's), `releaseTabRoadmaps`,
  `leaveRoadmapGauge` (the purge's) and `moveRoadmapGauge` (every row from the old owner to the new).
- `roadmap-routes.ts`: `put` claims before `publishRoadmap` for a board not yet published and refuses 409
  `roadmap_limit_reached` with the marker; a settings change claims nothing. `remove` releases. `list` syncs and
  answers `usage` (`used` is what the service last told this room, `PlanTier.gaugeUsed`; absent until it has asked)
  and `owner`. A sync's refused add is ignored: nothing is unpublished.
- The plan's purge (`plan-room-content.ts`) releases every row before the storage goes; the head's write
  (`plan-room-wiring.ts` `roomHead`) moves them when the owner or team changes; a deleted tab's rows are released
  where the tab is deleted (`project-subresource-routes.ts`); the daily upkeep (`maintain`) syncs, so a board deleted
  from the canvas gives its place back within a day.
- **The counted mark.** `roadmaps.counted` (plan schema step V42, `roadmap-store.ts`): 1 holds a place, 0 holds
  none, NULL was never counted. `syncRoadmapGauge(tier, planId, rows, there, mark)` takes the rows oldest first: a
  row whose board is there claims (a key already held is a success) and is marked by the answer (`markOfClaim`: the
  service's own answer only, never an out-of-reach or refused request, which leave the mark as it is); a row whose
  board has gone is marked 0 and released. `roadmapServes(tier, row)` is the public read's one check
  (`roadmap-public.ts` `answerRoadmap`, before anything else is read): with Pro on a row marked 0 is
  `roadmapMissed('uncounted')`, the same 404 as every miss. The list leaves such a row out, and `put` on one asks
  for its place first and keeps its code. `moveRoadmapGauge` runs the same claim at the new owner, in the room's
  own SQL. A guest's plan counts by the marks alone (`PlanTier.claim`'s `held`).
- With Pro off none of these make a call, and no mark is read: every row answers.
- Cost: the public read adds no query (the mark rides the row it already reads). A list or publish makes at most
  one gauge call per row a minute (`PlanTier.told`, whatever the answer was), and one D1 write per mark that
  changed.
- Tests: `routes/roadmap-tier.test.ts`.

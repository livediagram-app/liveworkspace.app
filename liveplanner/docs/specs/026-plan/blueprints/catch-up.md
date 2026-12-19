# Catch Up blueprint

Derived from [catch-up.md](../catch-up.md).

## C1. Pure model (`packages/items/src/catch-up.ts`)

- Constants (DEFAULTS D188 to D192): `CATCH_UP_DAYS_MAX = 30`, `CATCH_UP_FIRST_DAYS = 7` (a first visit's range and
  Last 7 Days), `CATCH_UP_ENTRIES_MAX = 5_000`, `CATCH_UP_SUMMARY_CARDS_MAX = 12`, `CATCH_UP_GROUPS = ['finished',
'new', 'back', 'overdue', 'discussed', 'other']` with `CATCH_UP_GROUP_LABELS` (Finished, New, Moved Back or Blocked,
  Now Overdue, Discussed, Other Changes).
- `CatchUpEntry`: `{ itemId, at, by: { name, color }, tag?, changes: ItemHistoryChange[] }` (the read's wire shape).
- `catchUpColumnOrder(boards)`: for each status, its phase rank (todo 0, doing 1, done 2, from `statusPhasesOf`) and,
  per board, its column index; `movedBack(order, from, to)`: the phase rank falls, or in one phase the first board
  naming both puts `to` left of `from`.
- `catchUpOf({ entries, comments, items, phases, order, since, now })` answers `{ groups: CatchUpGroup[], counts:
{ finished, new, back, overdue, comments }, cards }`:
  - Per card, walking its entries oldest first: `finished` when a `moved` into a done phase from outside it and the
    card's current status is done; `new` on `created`; `back` on `movedBack` or `flagged`; `other` on anything else.
  - `overdue`: every live card (not archived, not trashed) whose `due` day is in `[dayOf(since), today)` and whose
    status is not done.
  - `discussed`: the comments with `createdAt >= since`, not the reader's (filtered by the caller), counted per card.
  - A card takes the first group in `CATCH_UP_GROUPS` it qualifies for; cards not in `items` are dropped. Each row is
    `{ itemId, at, who: string[] (distinct names, newest first), note }`, `note` a `CatchUpNote` (`moved` from/to,
    `created` in, `flagged`, `due` day, `comments` n, `changed` the newest change). Rows newest first.
  - `counts` are the first four groups' sizes and the comment total; `cards` the number of rows.
- `catchUpSince(choice, lastVisit, now)`: `{ since, first: boolean, clamped: boolean }`: Last Visit is the last visit
  (none: `now - 7 days`, `first`), clamped to `now - 30 days`; Yesterday the local start of yesterday; Last 7 Days
  `now - 7 days`.
- `catchUpSummaryLine(counts, start)`: the words of "The summary line" (parts at 0 left out, singular at 1).

## C2. The read (`apps/api/src/db/catch-up-history.ts`, `apps/api/src/routes/catch-up-route.ts`)

- `GET /projects/:id/catch-up?since=<ms>`: `itemCaller(ctx, id, 'read')` (a Community link refused as every item read
  that does not opt in); `since` digits, not before `now - CATCH_UP_DAYS_MAX days` (else 400 `catch_up_range`). A
  `since` past the server's now (Mark All Seen's, from a device clock a little ahead) reads from now: nothing yet.
- `readHistorySince(env, projectId, since, limit)`: `SELECT item_id, at, by, tag, changes FROM item_history WHERE
plan_id = ? AND at >= ? ORDER BY id DESC LIMIT ?` with `limit = CATCH_UP_ENTRIES_MAX + 1`; rows read by
  `readStoredHistory`.
- Drops entries whose author id is the reader's `itemPersonId(owner)` (a reader with no identity drops none), and, for
  a tab-scoped caller, entries of cards outside `caller.scope`. Answers `CatchUpResponse { since, entries, truncated }`
  with each author as `{ name, color }`. Logs `[items] catch-up.read { projectId, entries, truncated }`.

## C3. The summary (`apps/api/src/routes/catch-up-summary-route.ts`)

- `POST /projects/:id/catch-up/summary`, body `{ counts, cards: [{ id, group }] (at most 12), teamId?, ai? }`
  (`readCatchUpSummaryRequest` in `@liveplanner/api-schema`, refusing anything else with 400 `catch_up_invalid`).
- Signed in (`ctx.verifiedUserId`, else 403 `catch_up_needs_account` or sign in), `itemCaller(..., 'read')`, the cards
  filtered to the caller's scope, their numbers and titles from `cardBriefsById`. The AI is `openAiDraft` (Ask's rule
  and day), charged `AI_CREDIT_COSTS.ask` once the words are in hand. The model is told to write two plain sentences
  from the counts and cards alone; the reply is cut to two sentences and 400 characters, Markdown stripped. Answers
  `{ summary, provider, model }`. Logs `[catch-up] summary { cards, provider, chars, tookMs }`; never the words.

## C4. Editor (`apps/editor/components/catch-up/`)

- `catch-up-visit.ts`: `readLastVisit(personId, planId)` from local storage (`liveplanner:catch-up:v1:<person>:<plan>`,
  a number; malformed reads as none); `openedVisit`, the visit this page load opened the plan on, read once and held
  for the page's life, so a close written while the plan is still open never empties the badge; `markAllSeen`, which
  stores now and moves the held visit; `useLastVisit` (the held visit, heard again after Mark All Seen); and
  `useLastVisitOnClose(personId, planId)`, which stores now on `pagehide` and a tick after the editor lets the plan go
  (a remount of the same plan within the tick, React's own check in development, takes it back), never on mount.
- `apps/editor/lib/api/catch-up.ts`: `fetchCatchUp(scope, since)` and `postCatchUpSummary`; an Offline plan answers
  `'offline'`.
- `catch-up-store.ts`: the reads, kept per plan and `since` for 60 s (`CATCH_UP_KEEP_MS`), shared by the badge and
  the view; a failure is not kept. `useCatchUpRead(scope, since)` answers `{ status: 'idle' | 'loading' | 'ready' |
'error' | 'offline', entries, truncated, retry }`.
- `useCatchUp.ts`: `catchUpOf` over the read, the threads' comments (`catchUpComments`: each comment once, on the
  first of this plan's cards its thread is on; the reader's own, `authorId === ownerId`, left out), `plan.items`, and
  the column order of every tab's boards (`boardSetupsOfTab`).
- `catch-up-tools-item.tsx`: `CatchUpToolsPublisher`, mounted in `CanvasChrome`, publishes `{ id: 'catch-up', group:
'collaborate', rank: -1, label: 'Catch Up', description: 'What changed since you last looked.', count, view }` while
  `usePlan()` holds a plan, `count = { value: cards, one: 'card changed', many: 'cards changed' }` from the Last
  Visit read (none on a first visit or Offline). It mounts `useLastVisitOnClose`.
- `CatchUpToolView.tsx`: the Since `SegmentedToggle`, the summary line (`role="status"`) with Mark All Seen (Last
  Visit, anything to see), the AI summary (`CatchUpAiSummary.tsx`, `summaryCards`: each group's first rows round by
  round, at most 12), then `CatchUpGroups.tsx`: a section per group headed by an `h3` and its count, Other Changes'
  heading a disclosure button; a row a button calling `plan.openItem(id)` (Tools closed first in a phone's drawer).
  `catch-up-words.ts` words the line, a row's note (a changed field through the Activity tab's `changeLine`), who, when
  and a row's accessible name. Telemetry `UI` · `Opened` · `CatchUp` once per open.

## C5. Tests

- `catch-up.test.ts`: every group rule and its order, moved back by phase and by column, flagged, finished only while
  done, overdue bounds, own comments left out by the caller, cards gone dropped, counts, the summary line's words, the
  ranges and their clamp, a CPU budget for 2,000 cards and 5,000 entries.
- `catch-up-route.test.ts`: the range check, the reader's own entries dropped, the tab scope, the cap and `truncated`.
- `catch-up-summary-route.test.ts`: needs an account, invalid bodies, scope filtering, the AI asked once and its reply
  cut.
- Editor: the last visit kept and set on close not open, the badge, the groups and rows, Mark All Seen, a first visit,
  Offline, No AI hides the summary, keyboard on rows and the disclosure.

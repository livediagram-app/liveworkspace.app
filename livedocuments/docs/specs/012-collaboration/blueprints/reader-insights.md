# Reader Insights blueprint

Derived from [reader-insights.md](../reader-insights.md). Numbered RI1 onward; tests cite the numbers.

## Domain and naming

| Spec term       | Identifier                                                                                            |
| --------------- | ----------------------------------------------------------------------------------------------------- |
| open            | `reader_views` row; `ReaderView`; client `ReaderOpen`                                                 |
| page counts     | `READER_PAGE_MIN_MS` (2,000)                                                                          |
| time on a page  | `reader_view_pages.ms`, capped by `READER_PAGE_CAP_MS` (300,000)                                      |
| reached the end | `reader_views.ended` (0 or 1)                                                                         |
| named reader    | `reader_views.person` (an account id), `kind = 'named'`                                               |
| anonymous       | `kind = 'anonymous'`, `reader_views.reader_key` (hex SHA-256, or null)                                |
| private reader  | `kind = 'private'`                                                                                    |
| recording       | `readerRecording(env, ctx)` true; the switch is `reader_insights.on`                                  |
| the tool        | `READER_INSIGHTS_TOOL_ID = 'reader-insights'`, group `collaborate`                                    |
| longer history  | `readerInsights` in `Limits` (`@liveworkspace/subscription` `tiers.ts`), a bool; `longer` on the read |
| recorded on Pro | `reader_views.pro` (1 kept 180 days, 0 kept 7)                                                        |

## Constants (`@livedocuments/api-schema` `reader-insights.ts`)

| Constant                 | Value              | Safe range      | Why                                                             |
| ------------------------ | ------------------ | --------------- | --------------------------------------------------------------- |
| `READER_PAGE_MIN_MS`     | 2,000              | 1,000..5,000    | Thomas's decision: 2 seconds on screen counts a page            |
| `READER_PAGE_CAP_MS`     | 300,000            | 60,000..900,000 | Thomas's decision: 5 minutes a page an open                     |
| `READER_FLUSH_MS`        | 30,000             | 10,000..120,000 | At most two writes a minute a reader                            |
| `READER_SETTLE_MS`       | 250                | 100..500        | The view-at-rest delay Pages mode uses                          |
| `READER_VIEWS_KEEP_DAYS` | 180                | 30..365         | Thomas's decision: Pro's keeping                                |
| `READER_FREE_DAYS`       | 7                  | fixed           | Thomas's decision (Work Tracker 1971): Free's range and keeping |
| `READER_VIEW_PAGES_MAX`  | 500                | 100..2,000      | A document's pages are far fewer; bounds one row set            |
| `READER_VIEWS_MAX`       | 20,000             | 1,000..100,000  | Bounds one document's store (about 2 MB of rows)                |
| `READER_PEOPLE_MAX`      | 100                | 20..500         | The panel's people list                                         |
| `READER_ID_MAX`          | 64                 | fixed           | Tab, page and open ids                                          |
| `READER_RANGES`          | `7d`, `30d`, `all` | fixed           | The spec's three ranges; `all` is 180 days                      |
| `READER_FREE_RANGES`     | `7d`               | fixed           | The ranges every plan reads                                     |

## Data and persistence (RI1 to RI4)

- **RI1** Step 27 of the document's SQLite (`document-schema.ts`, `READER_INSIGHTS_SCHEMA` in
  `apps/api/src/reader-insights/reader-schema.ts`), every statement `IF NOT EXISTS`:
  - `reader_views (id TEXT PRIMARY KEY, kind TEXT NOT NULL CHECK (kind IN ('named','anonymous','private')), person
TEXT NULL, reader_key TEXT NULL, opened_at INTEGER NOT NULL, seen_at INTEGER NOT NULL, ended INTEGER NOT NULL
DEFAULT 0)`, index `reader_views_by_opened (opened_at)`.
  - `reader_view_pages (view_id TEXT NOT NULL REFERENCES reader_views (id) ON DELETE CASCADE, tab_id TEXT NOT NULL,
page_id TEXT NOT NULL, ms INTEGER NOT NULL, PRIMARY KEY (view_id, tab_id, page_id))`, index
    `reader_view_pages_by_page (tab_id, page_id)`.
  - `reader_insights (id INTEGER PRIMARY KEY CHECK (id = 1), on_ INTEGER NOT NULL)`: no row is on.
- **RI2** Classification: `person` is personal data (an account id), kept only for `named`; `reader_key` is a one-way
  hash of `documentId + ':' + subject` (SHA-256, hex), kept only for `anonymous` with a subject; `private` rows hold
  no person, no key and no pages. Nothing else about a reader is stored.
- **RI3** A write is an upsert: the view's `seen_at` is the latest, `ended` is ORed, each page's `ms` is
  `MAX(stored, sent)` capped at `READER_PAGE_CAP_MS`. An open first seen past `READER_VIEWS_MAX` deletes the oldest.
  The view's `kind`, `person` and `reader_key` are set on insert and never changed by a later write.
- **RI4** Retention by the plan an open was recorded on: step 28 adds `reader_views.pro INTEGER NOT NULL DEFAULT 1`
  (a function step that asks `PRAGMA table_info` before the `ALTER`, so it is safe however far a room got; every open
  kept before it was recorded on Pro or with Pro off, so 1 is right for them). `recordReaderOpen` sets `pro` on insert
  only, from the owner's plan at that write (`longer`). `deleteOldReaderViews(env, now)` in the room's daily upkeep
  (`maintain`, `document-room-content.ts`) deletes `opened_at < now - 180 days OR (pro = 0 AND opened_at < now - 7
days)`. Every read and count goes through `readerWindow(now, rangeMs)` (`{ since, freeSince }`): `opened_at >= since
AND (pro = 1 OR opened_at >= freeSince)`, so an open recorded on Free is never read past its 7 days, before the
  upkeep or after an upgrade. Purge (`deleteAll`) takes them with the document.

## Interfaces and contracts (RI5 to RI9)

- **RI5** `GET /api/documents/{id}/reader-views` → `200 { recording: boolean }`: whether this caller's views are being
  kept now (RI8). Any grant; `false` for anyone not counted. Never refused but for no grant (403) or no document (404).
- **RI6** `POST /api/documents/{id}/reader-views`, body `ReaderViewWrite { view: string, pages: { tab, page, ms }[],
ended: boolean, private?: boolean }` → `204` whether kept or dropped (a reader is never told why), `400` for a body
  that fails `parseReaderViewWrite` (`view` not `rv_` and 16 to 32 hex, more than `READER_VIEW_PAGES_MAX` pages, an id
  over 64, an `ms` not a whole number from 0), `403` with no grant.
- **RI7** `GET /api/documents/{id}/reader-insights?range=7d|30d|all&tab=<tabId>` → `200 ReaderInsightsResponse
{ on, longer, owner?, range, totals: { opens, people, ended }, pages: { page, reached, avgMs }[], tabOpens,
readers: { id, name, color, picture, lastOpenedAt, opens, pages: string[], ms }[], others, kept }` (`kept`: every open of the last 180 days, whatever
  the range, so the panel tells "nobody yet" from "none in this range"). Editor at the document
  (no tab scope) only, else `403`; a range other than the three is `400`; `tab` is optional (no pages without it).
  `range` is optional: without it the api reads `30d` when `longer`, else `7d`, and answers the one it read. `longer`
  is whether the owner's plan has the longer history (RI11); without it `30d` or `all` is refused `403 { error:
'range_needs_pro', message, limit: 'readerInsights' }` before anything is read. `kept` counts the opens the plan
  can see (`all` when `longer`, else `7d`). `owner` is the owner's scope with Pro on, for the offer.
- **RI8** `PUT /api/documents/{id}/reader-insights` body `{ on: boolean }` → `200 { on }`. Editor at the document only,
  else `403`; a body without a boolean `on`, `400`.
- **RI9** Each route is in the OpenAPI manifest (`tag: 'Reader Insights'`, `tokenUsable: false`) and its schemas in
  `schemas.generated.ts` (`gen:openapi`).

## Behaviour and state (RI10 to RI15)

- **RI10** `readerCounted(ctx, document)`: a grant that is not a Community pass; not a workbench session or a token;
  level below `edit`; caller not the document's owner; document not trashed. Else the write is dropped.
- **RI11** `readerRecording(env, ctx, document)`: `readerCounted`, and `reader_insights` on, on every plan. The owner's
  plan (`ownerPlan(ctx)`) decides only `longer`: Pro off: yes; else the entitlement's `readerInsights` for
  `documentOwnerScope(ctx)`, confirmed or the client's last, else Free's `false`; a guest's document is Free, and a
  grant that names no owner is Free (never a guess past 7 days). The same for the owner and every Editor: it is the
  document owner's, never the caller's.
- **RI12** `readerKindOf(ctx, body)`: `private` when `body.private` or `Sec-GPC: 1` or `DNT: 1`; else `named` when
  `ctx.accountUserId` is set (a signed-in account, through the team or a pass); else `anonymous` (a guest, or a link
  visitor with no identity).
- **RI13** The client's clock (`ReaderClock`, pure, `reader-clock.ts`): `show(page, now)` starts a page's stretch (`null`
  stops it: a hidden tab, between pages, unmount), `tick(now)` folds the running stretch in, `untilCount(now)` says
  when the page on screen would count, `due(now, force)` whether a write is due, `take(view, now, private)` the write. A stretch counts its page once
  it reaches `READER_PAGE_MIN_MS`; only counted pages are sent; each page's total stops at `READER_PAGE_CAP_MS`. The
  first count makes the open (sent at once); later changes are looked at every 5 seconds and sent at most every
  `READER_FLUSH_MS`; hidden or
  closed flushes with `keepalive`. `ended` once the last page of the tab it is on counts.
- **RI14** The recorder (`useReaderInsightsRecorder`) runs only after the status read says `recording: true`, read
  once per document open in an idle callback after the document has opened; a failed read records nothing. The page on
  screen is the page under the canvas middle after `READER_SETTLE_MS` of rest (the viewport store), or the presented
  page slide's page while presenting. GPC or DNT in the browser sets `private: true` on every write. One recorder a page (a module claim), so side by
  side's second canvas makes no second open. The line's store (`useReaderLineShown`) is set while it records.
- **RI15** The tool row (`ReaderInsightsTools`, mounted beside `ItemToolsHost`) is published through the Tools door only for `can.level === 'edit'`,
  a document in the cloud, not an embed, a workbench frame or a Community visit, and no tab-scoped grant. Its panel
  loads lazily behind `ToolSkeleton`. It wears no Pro mark (every plan has the last 7 days).

## Presentation and UX (RI16 to RI19)

- **RI16** `ReaderLine`: one line, `text-xs text-slate-500 dark:text-slate-400` on a small frosted pill, an eye glyph, under the top centre
  chrome, `role="note"`, pointer-events none, inside the safe area on a phone, hidden in Zen and while presenting.
- **RI17** `ReaderInsightsPanel` inside Tools: range `SegmentedRadio` (7 Days, 30 Days, All Time; the first read
  sends none and the control follows the answer's `range`), the sentence (sr
  and visible), three tiles (Opens, People, Reached the End), Pages (numbered rows, reach bar in the brand, amber Biggest
  Drop chip, `14 of 23`, average time), People (avatar, name, relative time, progress, time), the others line, the
  switch at the foot. Empty is `ToolExplainer` with `readerInsightsArt`. Loading is a skeleton in the loaded shape;
  failure is a line with Try Again. Without `longer` (Pro on): 30 Days and All Time are `locked` options (a
  `ProBadge form="mark" size="sm" round` after the name, `aria-label` "30 Days, part of Pro"), skipped by the arrow
  keys; choosing one calls `onLocked`, which opens `openUpgrade({ owner, limit: 'readerInsights' })` for `action
'upgrade'`, `openAskAdmin` for `'ask_admin'`, and otherwise scrolls the note into view and focuses it. Under the
  numbers, `ProNote layout="box"` with `limitKey 'readerInsights'`, children "Free shows readers from the last 7
  days. Pro shows 30 days and all time, and keeps them for 180 days." and `others` "Readers from the last 7 days are
  shown for this document.".
- **RI18** Words (`reader-insights-words.ts`): `formatDuration(ms)` ("8s", "1m 12s", "12m"), the sentence ("1 open",
  "2 opens", "1 person", "61% reached the end", none with no opens), progress ("Slide 7 of 12", "Finished"),
  `biggestDropIndex(pages)` (the largest fall, at least two opens, else none).
- **RI19** Every state in light and dark, a phone's drawer at full width, tap targets 40 px, the switch a real
  `role="switch"` with `aria-checked`.

## Accessibility

Bars carry `aria-label` ("Slide 3: 14 of 23 opens, 1m 12s on average"); the tiles are a `dl`; the range is a
radiogroup; the people list a `ul`; the line is `role="note"`; contrast AA in both schemes (slate 500 on white, slate
400 on slate 900).

## Security and trust

- The insights read and the switch are an Editor's at the document, server side (RI7, RI8); a Participant, Viewer,
  link visitor and tab-scoped grant are refused 403. Role tests lock it.
- A reader can only add to its own open (its random id), only upward, and only within the caps; it can't name itself
  (kind comes from the grant), and the write is subject to the api's per-caller write limit.
- Names are read at read time from profiles (`getParticipants`), never stored with the open.

## Errors and edge cases

- A status read or write that fails is dropped silently (`console.info('[reader-insights] write dropped')`): recording
  never interrupts reading.
- A page deleted since: its rows stay and are left out of the panel's rows (the panel lists the tab's pages as now).
- A tab with no reads: rows at 0 reach. A document with no opens: the empty state.
- Clock skew: times are the client's elapsed time (`performance`-free: `Date.now()` deltas, bounded per stretch by the
  cap); `opened_at` and `seen_at` are the server's clock.

## Performance and limits

- Recording costs nothing on open: the status read waits for an idle callback after the document has opened; the
  page follow reuses the viewport store's notifications with one 250 ms timer; the clock is a few numbers.
- Writes: one at the first count, then at most one per 30 s per reader, each one upsert transaction in the room's
  SQLite (a view row and at most the pages changed). A busy public link with 1,000 readers at once is about 33 writes
  a second to one room, well inside a Durable Object's budget.
- Reads: three aggregate queries over `reader_views` by `opened_at` and `reader_view_pages` by `(tab_id, page_id)`,
  bounded by `READER_VIEWS_MAX`; the panel reads only when opened and when the range changes.

## Observability

`[reader-insights]` logs: `write dropped` (reason: `not-counted`, `off`), `pruned` (count), `read` (range, opens,
longer), `range refused` (range) at info.

## Testing

| Rule                                       | Test                                                                                                                  |
| ------------------------------------------ | --------------------------------------------------------------------------------------------------------------------- |
| RI1 to RI4, retention and purge            | `apps/api/src/reader-insights/reader-store.test.ts`                                                                   |
| RI5 to RI12, roles, GPC and DNT, switch    | `apps/api/src/routes/reader-insights.test.ts`                                                                         |
| RI9                                        | `route-parity.test.ts`, `manifest.test.ts`                                                                            |
| RI13 (fake timers)                         | `apps/editor/components/reader-insights/reader-clock.test.ts`                                                         |
| RI14 to RI16, roles (fake timers)          | `apps/editor/components/reader-insights/ReaderInsightsTools.test.tsx`                                                 |
| RI17 to RI19                               | `ReaderInsightsPanel.test.tsx`, `reader-insights-words.test.ts`                                                       |
| Tier key, `tierWords`                      | `packages/subscription/src/tiers.test.ts`, `rows.test.ts`                                                             |
| RI4, RI7, RI11 by plan (Work Tracker 1971) | `reader-store.test.ts` ("by plan"), `reader-insights.test.ts` ("by the owner's plan"), `ReaderInsightsPanel.test.tsx` |

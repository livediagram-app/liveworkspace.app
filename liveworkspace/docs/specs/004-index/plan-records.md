# Plan records

**Plan records** let an element in one app follow one row of a liveplanner Sheet or one card of a Board, value by
value, and keep in step with it (Work Tracker 1638). [Live data](live-data.md) reads a plan's numbers for a chart;
records read a row's or a card's own values (its words, its status, its owner), so a shape on a diagram can be
coloured and labelled by them. The first reader is livediagram's data-linked shapes
([data-links.md](../../../../livediagram/docs/specs/009-elements/data-links.md)); the contract is the platform's so another
reader app takes it as it is.

It stands on the same rules as [sheet sources](sheet-sources.md) and live data: each reader's own access, the source
app's narrow door, the index's change signal, and nothing of the source written where a reader without access could
read it.

## Names

- The **source** is the plan; the **reader item** is the document whose elements follow its records.
- A **record source** is what of the plan is read: a Sheet (`rows`, its rows under its first row) or a Board tab
  (`cards`, the cards it shows).
- A **record** is one row or one card: its stable id (the row's id, the card's id), its place (`n`: the row's number in
  the sheet, the card's reference such as "WI-12") and its **values**, one per **field**, as text.
- The **fields** of a Sheet are its first row's cells (a blank one reads "Column B"), of a Board the card's fields:
  **Title**, **Status** (the board column it stands in), **Priority**, **Assignee**, **Labels** and **Due**.
- A field's **choices** are the values it may take, with their colours where the plan gives them: a Sheet column's
  Dropdown options (`{v, c?}`, [data validation](../../../../liveplanner/docs/specs/029-sheets/data-validation.md)), a
  board's columns, and the four priorities in the plan's priority colours.

## Reading records: each reader's own access

- `POST /api/index/items/:id/plan-records` `{kind: 'rows', sheetId} | {kind: 'cards', boardId}`, with the person's
  token, optionally `watch: {itemId}` with that item's grant (`X-Index-Grant`): the read,
  `{itemId, itemName, kind, sourceName, tabId, fields, records, choices, readAt}`.
- The plan's Sheets come from `GET /items/:id/sheets` ([sheet-sources.md](sheet-sources.md)) and its Boards from
  `GET /items/:id/plan-data` ([live-data.md](live-data.md)): a picker needs nothing new.
- Access is checked exactly as for a range read (`ownSource`): the person's own access to the plan (owner, joined team
  member, or a live link they opened), any level. A share code sent with the request, a public (Community) link and an
  app acting for a person (an API token's, the Drive mirror, the data export) answer `404`, as an item the caller
  cannot reach does. A tab-scoped link reads only its own tab's Sheet or Board: any other is `404`, checked before a
  watch is asked for, so a refused read never leaves a watch behind. A Sheet's rows read for a tab-scoped link carry
  the link's tab as `scope`, as a sheet range's do ([Sheet sources](sheet-sources.md)): its card formulas read only the
  cards that tab shows.
- Answers are `Cache-Control: no-store` and never written to the index.

| Answer                   | When                                                                               |
| ------------------------ | ---------------------------------------------------------------------------------- |
| `200` the read           | the person can open the plan and the Sheet or Board is there                       |
| `400 invalid_source`     | the body is not a `rows` ask with a sheet id or a `cards` ask with a board id      |
| `404 not_found`          | no such plan, the person cannot reach it, or the Sheet or Board is gone or off tab |
| `503 source_unavailable` | the plan's app did not answer                                                      |

## The door

`POST /api/internal/items/:id/plan-records` `{kind, sheetId | boardId, watcher?}` on the plan app's own index key
alone (`INDEX_KEY`), as the sheet and plan-data doors: never the media, Drive, data export, migration or Community key,
and never reachable from a browser. It answers `{sourceName, tabId, fields, records, choices}`, or `404 not_found` for a
missing plan, Sheet or Board and `400 invalid_source` for a malformed ask. The platform's one client is
`@liveworkspace/app-doors` (`readPlanRecords`).

It reads **only the records' values**:

- **Rows**: every cell of the Sheet's rows below its first, as the Sheet shows it (a formula's worked-out value, a
  number in its format, a date as a date), never a formula's text, a comment, a format or a hidden row. Rows a filter
  hides or someone hid are left out; a row with nothing in it is skipped.
- **Cards**: the Board's cards in board order, each card once, never its description, comments, attachments, checklist
  or any field but the six named.

## Keeping in step

A read that names `watch` registers the reader item as `sheet-sources.md` sets it: a `rows` source watches its Sheet
(`sheetId`), a `cards` source the plan's cards (`cards`, as live data). A change is gathered for 1.5 s and the reader's
room sends `{kind: 'source-changed', itemId, sheetIds}` to every open session, ids only; each session that follows the
Sheet or Board reads it again with its own access, so a reader without access learns nothing new. A missed signal costs
freshness only: every open reads again.

## Bounds

| Limit                     | Value | What it bounds                                                          |
| ------------------------- | ----- | ----------------------------------------------------------------------- |
| `PLAN_RECORDS_MAX`        | 500   | Records one read answers (rows top to bottom, cards in board order)     |
| `PLAN_RECORD_FIELDS_MAX`  | 26    | Fields a Sheet read answers (its first 26 shown columns)                |
| `PLAN_RECORD_VALUE_MAX`   | 200   | Characters of one value, field name or choice (longer is cut)           |
| `PLAN_RECORD_CHOICES_MAX` | 50    | Choices one field answers                                               |
| One read and one watch    |       | per record source per open reader item, however many elements follow it |

## Security

- **No new pass.** Every read is the person's own access, checked by the index each time. Nothing a read answers is
  stored by the platform; what a reader app keeps on its element is its own spec's choice and holds no values
  (livediagram keeps colours only).
- **Narrow door.** One Sheet's or one Board's records, on the app's own key, its URL built by the index from the
  registry and the stored ids.
- **Signals carry nothing.** A change signal names ids, never values.

## Agents

Agents never read records through the index: an app acting for a person is refused there. An agent reads a plan's rows
and cards through liveplanner's own tools, on its own grant.

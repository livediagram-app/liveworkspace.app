# Plan records: blueprint

Derived from [plan-records.md](../plan-records.md). The spec decides; this file adds engineering precision. Access,
watches and the change signal are as [sheet-sources.md](sheet-sources.md); the door sits beside live data's
([live-data.md](live-data.md)).

## Files

| File                                                        | Role                                                                                          |
| ----------------------------------------------------------- | --------------------------------------------------------------------------------------------- |
| `packages/index-client/src/plan-records.ts`                 | The contract: `PlanRecordsAsk`, the door read and the index read, `readPlanRecordsAsk`, guard |
| `packages/index-client/src/client.ts`                       | `readPlanRecords(itemId, ask, {grant?, watch?, signal?})`                                     |
| `packages/app-doors/src/doors.ts`                           | `readPlanRecords(app, itemId, ask & {watcher?})`                                              |
| `packages/index-app/src/sheet-source-doors.ts`              | The `plan-records` door (POST) beside the sheet doors; handler `planRecords`                  |
| `liveworkspace/apps/index/src/plan-records.ts`              | `POST /items/:id/plan-records`, on `ownSource` and `watcherOf` from `sheet-sources.ts`        |
| `liveplanner/apps/api/src/plan-room/plan-records-source.ts` | The door handler: a Sheet's rows, a Board's cards, their fields and choices                   |

## Contract

```ts
export type PlanRecordsAsk = { kind: 'rows'; sheetId: string } | { kind: 'cards'; boardId: string };
export type PlanRecord = { id: string; n: string; values: string[] };
export type PlanRecordChoice = { v: string; c?: string };
export type PlanRecordsDoorRead = {
  sourceName: string;
  tabId: string;
  fields: string[];
  records: PlanRecord[];
  choices: Record<string, PlanRecordChoice[]>;
};
export type PlanRecordsRead = PlanRecordsDoorRead & {
  itemId: string;
  itemName: string;
  kind: 'rows' | 'cards';
  readAt: number;
};
```

- `readPlanRecordsAsk(raw)`: `kind` `rows` with `sheetId` an id (`isSheetId`), or `cards` with `boardId` an id; else
  null (`400 invalid_source`). Other fields are ignored.
- `isPlanRecordsDoorRead(v)`: names at most 200 characters, at most `PLAN_RECORD_FIELDS_MAX` fields, at most
  `PLAN_RECORDS_MAX` records each with a string `id`, a string `n` and exactly one string value per field, choices
  keyed by a field's name, each at most `PLAN_RECORD_CHOICES_MAX` `{v, c?}` strings. A malformed answer is the door's
  failure (`503`).
- `values[i]` is the record's value of `fields[i]`; a Board's `fields` are `CARD_RECORD_FIELDS`:
  `['Title', 'Status', 'Priority', 'Assignee', 'Labels', 'Due']`. Labels are joined with `, `; Due is as stored.

## Index

`handlePlanRecords(ctx, id)`: POST only (else `404`). The body parsed first (`400 invalid_source` before any read),
then `ownSource`, then `watcherOf(body.watch)`. A tab-scoped link with a watch lists the Sheets (rows) or the plan-data
boards (cards) first and answers `404` unless the source sits on its tab; after the read, `read.tabId !== tab` is
`404` too. Door refusals: `404` → `404 not_found`, `400` → `400 invalid_source`, anything else
`503 source_unavailable` (logged `[index] plan-records door failed`). The answer adds `itemId`, `itemName` (the
index's title), `kind` and `readAt: Date.now()`.

## liveplanner

- **Rows**: `sheetWorkbook(env, planId, sheetId)`; the shown columns (not hidden) from the first, at most
  `PLAN_RECORD_FIELDS_MAX`, named by row 0's display text (blank: `Column <letters>`; a repeated name gains ` (2)`);
  the rows below row 0 that are shown (not hidden, not filtered out) and hold at least one value, at most
  `PLAN_RECORDS_MAX`. Each value is `displayValue(value, format, EXPORT_LOCALE).text`, cut to `PLAN_RECORD_VALUE_MAX`.
  `n` is the row's 1-based number as text. Choices: each `list` validation rule whose columns cross a field's column
  gives that field its `opts` (`{v, c?}`); the first rule wins.
- **Cards**: `projectBoard(setup, items, {}, types, statusNames)`; each projected card once, in column then lane order,
  at most `PLAN_RECORDS_MAX`. `n` is `cardRefOrKey(item, types)`. Status is the column's name; Priority its label or
  empty; Assignee the person's name or empty. Choices: Status the board's column names; Priority the four labels in
  `PRIORITY_COLOURS`.
- **Watch**: a read with a watcher upserts `(watcher, sheetId)` for rows, `(watcher, 'cards')` for cards.

## Testing

| Rule                                                                  | File                                                             |
| --------------------------------------------------------------------- | ---------------------------------------------------------------- |
| Asks parse, malformed refused; door reads checked                     | `packages/index-client/src/plan-records.test.ts`                 |
| The door: read, 400, 404                                              | `packages/index-app/src/sheet-source-doors.test.ts`              |
| Index: own access only, share code / delegate 404, tab scope, watch   | `liveworkspace/apps/index/src/plan-records.test.ts`              |
| liveplanner: rows (headers, hidden, filtered, blanks, choices), cards | `liveplanner/apps/api/src/plan-room/plan-records-source.test.ts` |

## Constants

| Name                      | Value | Provenance / safe range                             |
| ------------------------- | ----- | --------------------------------------------------- |
| `PLAN_RECORDS_MAX`        | 500   | The chart caps' 500 categories; 100 to 1,000        |
| `PLAN_RECORD_FIELDS_MAX`  | 26    | Columns A to Z, what a status sheet holds; 12 to 52 |
| `PLAN_RECORD_VALUE_MAX`   | 200   | A name's cap elsewhere in the index; 80 to 500      |
| `PLAN_RECORD_CHOICES_MAX` | 50    | A dropdown's useful length; 20 to 200               |

# Board layouts blueprint

Derived from [Board layouts](../board-layouts.md). File-level contracts for the layout field, Rows' settings, the
`doneFrom` field, the Rows view, Configure, the export and the agent doors.

## Domain and naming

| Spec term     | Identifier                                                                   |
| ------------- | ---------------------------------------------------------------------------- |
| layout        | `PlanBoardSetup.layout` (`'rows'`, absent for Columns), `BoardLayout`        |
| Rows settings | `PlanBoardSetup.rows: BoardRowsSetup`                                        |
| section       | `RowSection` (rows-sections.ts), `BoardRowsSetup.sectionBy` / `sectionField` |
| row field     | `RowField` (`ROW_BUILT_IN_FIELDS` or a custom field id)                      |
| tick circle   | `TickCircle`, `BoardRowsSetup.ticks`                                         |
| tick column   | `tickColumnOf(setup)`, `BoardRowsSetup.tickColumnId`                         |
| came from     | `DONE_FROM_FIELD` (`doneFrom`) on an item                                    |

## Data and persistence (`packages/items`)

- `board-model.ts`: `BOARD_LAYOUTS = ['columns', 'rows']`, `BoardLayout`; `BoardRowsSetup { sectionBy?:
Exclude<SwimlaneBy, 'none'>; sectionField?: string; fields?: string[]; ticks?: false; tickColumnId?: string }`;
  `PlanBoardSetup.layout?: 'rows'`, `PlanBoardSetup.rows?: BoardRowsSetup`.
- `board-rows.ts` (new, pure):
  - `ROW_FIELDS_MAX = 8`; `ROW_BUILT_IN_FIELDS = ['key', 'priority', 'type', 'assignee', 'status', 'start', 'due',
'estimate', 'labels', 'repeat']`; `ROW_LEAD_FIELDS = ['priority', 'key']`; `ROW_FIELD_LABELS`.
  - `readBoardLayout(v)`: `'rows'` or undefined. `readBoardRows(v, allCards)`: the normalised `BoardRowsSetup` or
    undefined (empty object reads as undefined). Section by `status` kept only when `allCards`; `field` needs a lane
    field id (as `normaliseBoardSetup` reads `swimlaneField`), else dropped. Fields: each a built-in or a
    `CUSTOM_FIELD_ID_PATTERN` id, once, the first 8. `ticks` only `false`. `tickColumnId` a string of 1 to 40.
  - `boardLayoutOf(setup)`: `'rows' | 'columns'`.
  - `defaultRowFields(types)`, `rowFieldsOf(setup, types)` (stored, else default).
  - `rowsDrawnSetup(setup)`: on a Rows board the set-up the projection is made from: swimlanes taken from the
    sections (`'none'` by column), so `projectBoard` makes the field sections as lanes. Identity kept on Columns.
  - `boardShowsTicks(setup)`, `tickColumnOf(setup)`, `isTicked(setup, item)`, `tickMove(setup, item)` and
    `untickMove(setup, item)` (the `ItemMove` or null), `doneFromChange(setup, item, landing)` (the `set`/`clear` a
    board drag adds: set `doneFrom` landing in a done column from a column that is not, clear it landing out of one).
  - `rowFieldOptions(types)`, `rowFieldLabel(id, types)`, `rowFieldsNamed(names, types)` (the agents' naming).
- `board-setup.ts` `normaliseBoardSetup` keeps `layout` and `rows` (read by the above).
- `item.ts`: `DONE_FROM_FIELD = 'doneFrom'`; `isMoveSettable` admits it.
- `item-history.ts` SKIPPED, `repeat-copy.ts` LEFT_BEHIND, `card-merge.ts` NOT_OFFERED and `status-names.ts`
  `mergedStatusPatches` all take `doneFrom` as they take `trashedFrom`.
- `board-place.ts`: `BoardRequest.layout`; `BoardChange.layout`, `BoardChange.rows` (`sections`, `fields`, `ticks`,
  `tickColumn`, resolved by the caller), applied by `reshapeBoard`, `rows` kept while Columns.
- No D1 table, column or index changes: the set-up lives on the element in the tab's project, `doneFrom` in the item's
  `fields` in the plan's Durable Object storage.

## Interfaces and contracts

- `packages/project/src/plan-board-patch.ts`: `SETUP_KEYS` gains `layout` and `rows` (`rows` travels whole). An older
  editor's `isPlanBoardPatch` refuses a frame naming them, so `applyPlanBoardPatch` leaves its set-up as it was.
- `svg-render-plan-rows.ts` in `packages/project/src` (new): `svgPlanBoardRows(el, items, surface, types)` draws a
  Rows board; called by `svgPlanBoard` for a board set to Rows. `planRowsFitHeight` for a Board tab's image, called by
  `planBoardFitHeight`.
- Agent verbs (`packages/agent-verbs`): `change-board.ts` (`layout`, `sections`, `rowFields`, `tickCircles`,
  `tickColumn`; answers `layout` and `rows`), `add-board.ts` (`layout`), `plan-listing.ts` (each board's `layout`,
  `rows`), `packages/agent-verbs/src/mcp/plan-schema.ts` (args and outputs), `packages/agent-verbs/src/verbs/board.ts`
  (`board add --layout`; a `board layout` verb with `--layout`, `--sections`, `--row-fields`, `--ticks`,
  `--tick-column`, kept apart from `board set` so each verb's help stays short).
- Refusals (`board_invalid`): unknown layout, unknown section ("No sections "X". Sections: column, assignee, ..."),
  unknown row field, more than 8, a tick column that is not a done column of the board.

## Editor (`apps/editor`)

- `apps/editor/components/plan/rows/rows-sections.ts`: `rowSections(setup, projection)`: `RowSection { key, name, colour?,
person?, status, laneKey, count, overLimit, limit?, items }`; a field section's `status` is `KEEP_STATUS` (`''`).
- `apps/editor/components/plan/rows/row-grid.ts`: `rowGrid(fields, types, ticks)`: the three grid templates (wide,
  tablet, phone), each field's place, the phone's meta line.
- `apps/editor/components/plan/rows/PlanBoardRows.tsx`: the heading line and the sections (`RowsSection.tsx`, each
  section's rows `PlanBoardRow`, memoised, in `PlanCardRun`s on a busy board), drop gaps, Add Card and the title box, the
  loading and filtered states. An empty board draws the same headings and sections (none of them holding rows),
  never `CompactEmptyState`. The section element carries `data-plan-status` and `data-plan-lane`; a row
  `data-plan-card`, so `usePlanCardDrag`'s hit test is unchanged.
- `apps/editor/components/plan/rows/TickCircle.tsx`, `RowFieldCell.tsx`, `RowDragGhost.tsx`, `rows-keys.ts`
  (`rowsKey`).
- `apps/editor/components/plan/rows/RowsColumnSettings.tsx`: takes `requestColumnSettings` for the board's columns
  (Columns' heads are not drawn) and opens `PlanColumnPopover`, with the handlers Columns' heads use
  (`columnSettingsHandlers` in `PlanBoardColumnHeads.tsx`), hung from the section head's cog or the headings line.
- `plan-board-moves.ts`: `KEEP_STATUS`; `landingStatus`, `cellStatus`, `groupDropMoves`, `boardMoveFor` keep a
  card's status for it; `boardMoveFor` and `groupDropMoves` add `doneFromChange`.
- `PlanBoardView.tsx`: `rowsDrawnSetup` after `slotSetup`; `PlanBoardFrame.tsx` draws `PlanBoardRows` for Rows, and
  the row ghost. `phone-board.ts` `boardLook(place, size, layout)`: Rows never snaps or swipes; on a phone where it
  scrolls rows take a finger as a scroll and are carried after `CARD_HOLD_TO_DRAG_MS`.
- Folded sections: `useBoardCollapsed`'s lanes under `rows:<key>` keys (`ROWS_FOLD_PREFIX`).
- Configure: `apps/editor/components/plan/configure/BoardLayoutPicker.tsx` (two tiles, and the menu's option list),
  `board-configure-props.tsx` (Layout first, presets on Columns only, "Fine-Tune <Layout>"), `ConfigureDialog`'s
  `fineTuneTitle`; `apps/editor/components/palette/PlanRowsSettings.tsx` (Sections, Fields, Tick Circles) and
  `use-board-setup.ts`; `PLAN_BOARD_SECTIONS[].layouts`; `board-summary.ts`;
  the element menu's **Layout** flyout (`PlanBoardMenuSections`).

## Behaviour and state

- Layout: Columns (absent) to Rows (`layout: 'rows'`) and back by one `updateBoard` each.
- Tick: not done to done by `tickMove` (status the tick column's, `before: null`, `set: { doneFrom: <status> }`);
  done to not done by `untickMove` (`doneFrom` if a column of the board that is not done, else the first column not
  done; `clear: ['doneFrom']`). Both through `plan.moveItem`, so the write, its inverse, history, automations and
  repeats are a drag's.
- Folding: open to folded per section, per person, per browser.

## Presentation and UX

- Grid (wide, container over 1,000 px): tick 36 px, Priority 24, Number 74, title `minmax(0,1fr)`, a Choice or text
  field 168, Type 84, Status 120, a date 92, Estimate 64, Labels 140, Repeats 92, Assignee 34; gap 12. Tablet (600 to
  1,000): text fields 120, Number 66, only the first two trailing fields other than dates and Assignee. Phone (under
  600): tick 36, the title column, Assignee 28; the rest in the meta line.
- Section head: min height 44, 12 px above, the column tint, radius 9, chevron, 10 px colour square (radius 3),
  semibold name, muted count.
- Row: min height 44 (60 on a phone), the border colour's line under it. Tick ring 22 px, 2 px muted border; done:
  brand fill.
- Copy as the spec gives it.

## Accessibility

- Rows sit in `role="list"` per section (named "<Section>, n items"); a row is a `listitem`, focusable, named as a
  card is. The tick is a `button` with `role="checkbox"`, `aria-checked`, named by the title, 44 by 44.
- A row field's text value (`RowFieldCell`'s `Tag` and `Quiet`) sits in `Tooltip` (`@liveplanner/ui`), labelled with
  the value's words, quiet while the value shows whole (Tooltip's own check). The Type value passes `focused` while
  its row holds focus and its place is laid out (`data-row-place="type"` has client rects), so a row focused at the
  phone width, where that place is hidden, opens no tooltip over nothing.
- The section head is a `button` with `aria-expanded`. Reduced motion: the chevron turns without a transition.

## Performance and limits

- Over `PLAN_BUSY_CARDS` (100) the rows are drawn in `cardRuns` within `PlanCardRun`, far runs unbuilt; the run's
  intrinsic size under `[data-plan-rows]` is 45 px a row (61 on a phone). A row is memoised on its item and the
  shared base. 500 rows: one projection, one section pass (O(n)).

## Observability

- `Plan` · `Changed` · `Layout` / `RowSections` / `RowFields` / `TickCircles`; `Plan` · `Toggled` · `CardTicked` /
  `CardUnticked`; the move itself sends `Plan` · `Moved` · `Board`.

## Testing

- `board-rows.test.ts`: normalising (unknown layout reads Columns, AC 12; field limits; sections), defaults, drawn
  set-up, tick and untick moves, `doneFromChange`.
- `plan-board-patch.test.ts`: `layout` and `rows` patch; an older frame refusing them.
- `board-place.test.ts`: layout and Rows' settings through `reshapeBoard` and `placeBoard`, Rows kept on Columns.
- `apps/editor/components/plan/rows/rows-parts.test.ts` (sections, keys, grid, a field section's drop, the phone look), `PlanBoardView.rows.test.tsx`
  (sections fold, tick and untick, a Viewer, empty, keyboard, field sections), `PlanRowsSettings.test.tsx` (the menu's
  order, Layout, Sections, Fields, Tick Circles, the tile summaries), `BoardConfigureDialog.test.tsx` (Layout first,
  Fine-Tune per layout).
- `plan-board-moves.test.ts`: a field section's drop keeps the status; `doneFrom` on drags.
- `change-board.test.ts`: the agent's layout and Rows' settings, refusals.
- `svg-render-plan-rows.test.ts`: the export draws sections and rows.

## Constants and configuration

| Constant           | Value   | Why                                                   |
| ------------------ | ------- | ----------------------------------------------------- |
| `ROW_FIELDS_MAX`   | 8       | What a 1,440 px row lines up beside a readable title  |
| `ROW_MIN_PX`       | 44      | The touch target (touch-targets.md)                   |
| `ROWS_TABLET_PX`   | 1,000   | The design's tablet break (container width)           |
| `ROWS_PHONE_PX`    | 600     | The design's phone break (container width)            |
| `ROWS_FOLD_PREFIX` | `rows:` | Keeps Rows' folds apart from Columns' collapsed lanes |

## Defaults ledger

- D193: Rows' default fields (spec "The set-up"): Priority, Number, the first Choice field, Type, Due Date, Assignee.
- D194: Where a ticked card lands in its done column: at its end (`before: null`), as a drag to the column's foot.
- D195: Where an unticked card lands: at the end of the column it goes back to.

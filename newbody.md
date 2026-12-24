> Verifying in the browser

Every liveplanner board draws as columns. On a phone that means scrolling sideways to see the rest, and a long board, or one that is really a to-do list, is slow to scan. Thomas asked for non-column layouts chosen in the board's configuration, and picked Option 3, Rows, with the tick circles from Option 1 (1B). This PR builds it for Work Tracker 2014.

## What it solves

- A board can be drawn as **Rows**: each column becomes a folding section (colour, name, count), and each card one row (tick circle, priority, number, title, the chosen fields under headings, then the assignee). On a phone the meta sits under the title and nothing scrolls sideways.
- **Layout** is the first choice in Configure Board (Columns, Rows). Fine-Tune shows only what the chosen layout uses.
- Ticking a row moves the card to the board's done column, through the same move a drag makes, so automations, recurring cards, live sync and Undo behave as for a drag. Unticking puts it back where it came from.

## What was done

Commits, in order:

1. **Spec**: `docs/specs/026-plan/board-layouts.md` (new) and its blueprint, with links from `plan-board.md`, `items.md` (`doneFrom`), `plan-agents.md`, the CLI spec and DEFAULTS D193 to D195.
2. **Data**: `layout?: 'rows'` and `rows?: BoardRowsSetup` (sections, fields, ticks, tick column) on the board set-up, normalised so an unknown layout reads as Columns. A card field `doneFrom` remembers the column a ticked or dragged-to-done card came from. `board-place.ts` takes a layout and Rows' settings for agents and templates. The plan-board patch carries `layout` and `rows`.
3. **Agents**: `add_board` takes `layout`. `change_board` takes `layout`, `sections`, `rowFields`, `tickCircles` and `tickColumn`, and answers `layout` and `rows`. `list_items` lists each board's layout. The CLI gets `board add --layout` and a new `board layout` verb. It is kept apart from `board set` so each verb's help stays under its token budget.
4. **Rows UI** (`components/plan/rows/`): sections that fold, rows memoised as cards are, busy-board runs, drop gaps, Add Card per section, and the empty, loading and filtered states. Also a tick circle (a checkbox named by the title, 44 px), the drag ghost, and the keys (Up/Down between rows, Shift+Left/Right between sections). Field sections drop with a "keep the status" slot (`KEEP_STATUS`), so a drop changes the field and not the column. Board drags into or out of done set or clear `doneFrom`.
5. **Configure Board**: Layout tiles first, presets on Columns only, and "Fine-Tune Columns" or "Fine-Tune Rows". The Rows tiles are Sections, Columns, Fields (an ordered list, up to 8), Tick Circles, Sort Cards and Supported Cards. The element menu gains a leading Layout flyout and the same parts.
6. **Export**: an image of a Rows board draws its sections and rows (tick, number, title, due), with "+n more" and a fit height.
7. **Help**: Configure a Board covers Layout, Rows and ticking cards off, and the CLI page names `board layout`.
8. **Performance test**: a 600-card Rows board at phone width builds only the rows near the view.
9. **Clearance fix**: on a Board tab, the last rows scroll clear of the corner cluster (found in the browser check).

Schema: the board set-up in the tab's project gains optional `layout` and `rows`. Cards gain an optional `doneFrom` field in the plan's Durable Object. No D1 migration.

## Answers

- "Decided: Thomas picked Option 3, Rows, ... The header switch (5B) was not chosen, so it is left out for now." Built to the final "Final: Rows" design, with 1B tick circles and no header switch.

## Decisions

- **Old clients.** An older client drops an unknown `layout` and `rows` when it normalises a board, so it draws Columns (tested). Rows' settings are kept while a board is on Columns, so switching back restores it.
- **Field sections.** Rows does not draw swimlanes. A Rows board's sections are its swimlanes in the projection: none by column, or the chosen field. Swimlanes and Card Layout stay set for Columns.
- **Fold state** is kept apart from Columns' collapsed columns. It is per person and per browser.
- **Tick and untick** land the card at the end of its new column, with no toast. The screen reader hears "Done: <title>" or "To do: <title>".
- **Fine-Tune Rows** keeps Columns (to add, rename or mark done columns) beside the design's tiles.
- **Add Card** goes at each section's foot, rather than the design's phone button.
- **Empty board.** It uses the shared compact empty state rather than custom art.
- **CLI.** Rows' flags live in a separate `board layout` verb, because of the help budget.
- **Templates.** They can set `layout` through `placeBoard` (tested), so Work Tracker 2015 can use it.
- **Filters and sorting** apply within each section as on Columns. Export draws Rows. Live edits redraw only the changed row.

## Performance

A 600-card Rows board at 390 px builds 60 rows in 182 runs. It mounts in about 92 ms of CPU in jsdom (`PlanBoardView.rows.perf.test.tsx`, budget 1 s). Far runs are left unbuilt with a held height (45 px a row, 61 px under 600 px).

## Screenshots

To be added once the browser check is done.


## Browser check (verifier)

Run on a signed-in local stack (accounts Worker up, guest account), Chromium, desktop 1440x900, tablet 900, phone 390x844 (isMobile, hasTouch), the 450 px window, and dark.

| | Before | After |
| --- | --- | --- |
| Columns board (unchanged) | <img src="https://github.com/livediagram-app/liveworkspace.app/blob/3bf6d8251fce98feeddc4b7af831ddb8bf27b74b/before-columns-board.png?raw=true" width="260" alt="Columns board before"> | <img src="https://github.com/livediagram-app/liveworkspace.app/blob/3bf6d8251fce98feeddc4b7af831ddb8bf27b74b/after-columns-board.png?raw=true" width="260" alt="Columns board after"> |
| Configure Board | Layout did not exist | <img src="https://github.com/livediagram-app/liveworkspace.app/blob/3bf6d8251fce98feeddc4b7af831ddb8bf27b74b/after-configure-layout-first.png?raw=true" width="260" alt="Configure Board, Layout first"> |

**Rows**

- <img src="https://github.com/livediagram-app/liveworkspace.app/blob/3bf6d8251fce98feeddc4b7af831ddb8bf27b74b/rows-desktop.png?raw=true" width="420" alt="Rows desktop">
- <img src="https://github.com/livediagram-app/liveworkspace.app/blob/3bf6d8251fce98feeddc4b7af831ddb8bf27b74b/rows-tablet.png?raw=true" width="420" alt="Rows tablet">
- <img src="https://github.com/livediagram-app/liveworkspace.app/blob/3bf6d8251fce98feeddc4b7af831ddb8bf27b74b/rows-phone.png?raw=true" width="420" alt="Rows phone">
- <img src="https://github.com/livediagram-app/liveworkspace.app/blob/3bf6d8251fce98feeddc4b7af831ddb8bf27b74b/rows-phone-dark.png?raw=true" width="420" alt="Rows phone dark">
- <img src="https://github.com/livediagram-app/liveworkspace.app/blob/3bf6d8251fce98feeddc4b7af831ddb8bf27b74b/rows-desktop-dark.png?raw=true" width="420" alt="Rows desktop dark">
- <img src="https://github.com/livediagram-app/liveworkspace.app/blob/3bf6d8251fce98feeddc4b7af831ddb8bf27b74b/rows-450.png?raw=true" width="420" alt="Rows at 450 px">
- Reminders-style board: <img src="https://github.com/livediagram-app/liveworkspace.app/blob/3bf6d8251fce98feeddc4b7af831ddb8bf27b74b/reminders-desktop.png?raw=true" width="420" alt="Reminders desktop"> <img src="https://github.com/livediagram-app/liveworkspace.app/blob/3bf6d8251fce98feeddc4b7af831ddb8bf27b74b/reminders-phone.png?raw=true" width="420" alt="Reminders phone"> <img src="https://github.com/livediagram-app/liveworkspace.app/blob/3bf6d8251fce98feeddc4b7af831ddb8bf27b74b/reminders-phone-dark.png?raw=true" width="420" alt="Reminders phone dark">

**Behaviour**

- Fine-Tune Rows: <img src="https://github.com/livediagram-app/liveworkspace.app/blob/3bf6d8251fce98feeddc4b7af831ddb8bf27b74b/after-configure-rows-fine-tune.png?raw=true" width="420" alt="Fine-Tune Rows"> <img src="https://github.com/livediagram-app/liveworkspace.app/blob/3bf6d8251fce98feeddc4b7af831ddb8bf27b74b/fine-tune-fields-popover.png?raw=true" width="420" alt="Fields popover"> <img src="https://github.com/livediagram-app/liveworkspace.app/blob/3bf6d8251fce98feeddc4b7af831ddb8bf27b74b/fine-tune-fields-changed.png?raw=true" width="420" alt="Fields changed">
- Sections by Priority, after dragging a card to Low (priority changed, column unchanged): <img src="https://github.com/livediagram-app/liveworkspace.app/blob/3bf6d8251fce98feeddc4b7af831ddb8bf27b74b/sections-by-priority-after-drag.png?raw=true" width="420" alt="Sections by field">
- Touch drag at phone size (hold, then drag): <img src="https://github.com/livediagram-app/liveworkspace.app/blob/3bf6d8251fce98feeddc4b7af831ddb8bf27b74b/touch-drag-phone.png?raw=true" width="420" alt="Touch drag">
- Tick by keyboard: <img src="https://github.com/livediagram-app/liveworkspace.app/blob/3bf6d8251fce98feeddc4b7af831ddb8bf27b74b/tick-keyboard-focus.png?raw=true" width="420" alt="Tick focus"> <img src="https://github.com/livediagram-app/liveworkspace.app/blob/3bf6d8251fce98feeddc4b7af831ddb8bf27b74b/tick-by-keyboard.png?raw=true" width="420" alt="Ticked by Space">
- No done column hides the ticks; two done columns offer a picker: <img src="https://github.com/livediagram-app/liveworkspace.app/blob/3bf6d8251fce98feeddc4b7af831ddb8bf27b74b/no-done-column-no-ticks.png?raw=true" width="420" alt="No done column"> <img src="https://github.com/livediagram-app/liveworkspace.app/blob/3bf6d8251fce98feeddc4b7af831ddb8bf27b74b/two-done-columns-picker.png?raw=true" width="420" alt="Picker">
- 377 cards on a phone, scrolled to the end: <img src="https://github.com/livediagram-app/liveworkspace.app/blob/3bf6d8251fce98feeddc4b7af831ddb8bf27b74b/phone-377-cards-scrolled.png?raw=true" width="420" alt="377 cards">
- A second client ticks a card and the first sees it: <img src="https://github.com/livediagram-app/liveworkspace.app/blob/3bf6d8251fce98feeddc4b7af831ddb8bf27b74b/second-client-tick-seen.png?raw=true" width="420" alt="Live edit">

Measured on a dev build, phone emulation: 377 cards open with the first row in about 0.75 s, 26 rows mounted, a full scroll to the end at a steady 60 fps (p95 frame 16.7 ms, none over 50 ms), two long tasks at load (about 100 ms each).

🤖 Generated with [Claude Code](https://claude.com/claude-code)

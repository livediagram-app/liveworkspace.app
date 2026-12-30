> **Not in livesites's editor.** A site has no elements to draw, so the budget covers the canvas's pan and zoom alone. See [Not in livesites](../../002-project-scope/not-in-livesites.md).

# Canvas performance blueprint

Derived from [Canvas performance](../canvas-performance.md).

## Files

| File                                                                 | Role                                                                                                                     |
| -------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------ |
| `../packages/workbench/src/lib/canvas-gesture.ts`                    | The gesture store: `beginCanvasGesture`, `canvasGestureNow`, `useCanvasGesture`                                          |
| `../packages/element-model/src/element-grid.ts`                      | `ElementGrid`: build, update, query, `elementGridFor`, `createElementGridTracker`                                        |
| `../packages/element-model/src/arrow-behind.ts`                      | `routeBehindHoles` unchanged in contract; callers pass grid candidates                                                   |
| `../packages/element-model/src/svg-render-arrows.ts`                 | The export builds one grid per render and queries it                                                                     |
| `apps/live/hooks/canvas/useSiteHistory.ts`                           | `historyTick` through `withPresent`: an unchanged tab hands back the same history                                        |
| `../packages/workbench/src/hooks/ui/useBodyEndAnchor.ts`             | `useBodyEndAnchor`: an empty `div[data-body-end]` kept at the end of `<body>`, called by `SplitViewFrame`                |
| `../packages/workbench/src/hooks/canvas/useNoCanvasTextSelection.ts` | `useNoCanvasTextSelection(mainRef)`, `cancelsCanvasSelectStart`: no text selection starts on the canvas                  |
| `../packages/workbench/src/components/canvas/MarqueeRect.tsx`        | The marquee rectangle: one element, `hidden` between sweeps                                                              |
| `apps/live/app/globals.css`                                          | The editor fade-in rule (chrome markers only, never the canvas world); `[data-element-plane]`'s `cursor: auto`           |
| `apps/live/hooks/canvas/useCanvasPinchZoom.ts`                       | Touch pinch: one view change a frame (`flushPinch`), the wrapper measured at the start, `pinchOffset`                    |
| `../packages/e2e-kit/src/perf/interactive.ts`                        | `interactiveMs`: the open row's quiet-window rule over long tasks and long frames (pure)                                 |
| `../packages/e2e-kit/src/perf/budget.ts`                             | `evaluateBudget`, `budgetTable`, `medianOfRuns` and the budget constants, over the tabs each editor names (pure, shared) |
| `../packages/e2e-kit/src/perf/calibrate.ts`                          | `benchmarkInPage`, `calibratedThrottle`, `REFERENCE_BENCH_MS`, `TARGET_SLOWDOWN`                                         |
| `../packages/e2e-kit/src/perf/trace-tasks.ts`                        | `mainThreadTasks`: the renderer main thread's task durations from a trace                                                |
| `../packages/e2e-kit/src/perf/canvas-probe.ts`                       | `runCanvasProbe`: calibrates, opens the board in fresh contexts, writes the report (shared)                              |
| `../packages/e2e-kit/src/perf/canvas-gestures.ts`                    | `measureZoom`: the still board and each gesture, untraced runs and one traced (shared)                                   |

## Domain and naming

| Term            | Identifier         | Meaning                                                                                       |
| --------------- | ------------------ | --------------------------------------------------------------------------------------------- |
| Gesture         | `CanvasGesture`    | `'pan' \| 'zoom' \| 'move' \| 'resize' \| 'reshape' \| 'marquee' \| 'stroke' \| 'erase'`      |
| At rest         | `'idle'`           | No gesture open                                                                               |
| Element gesture | `ELEMENT_GESTURES` | `move`, `resize`, `reshape`, `stroke`, `erase`: the gestures that change elements every frame |
| Element grid    | `ElementGrid`      | The spatial index of boxed element bounds                                                     |
| Holes           | `holes: Rect[]`    | The route-behind rects punched from an arrow                                                  |
| Budget row      | `BudgetRow`        | One line of the spec's budget table, with its measured value and verdict                      |

## Behaviour and state

### The gesture store

- A module singleton (the `held-key-store` pattern): an ordered list of open gestures, each a
  `{ token, kind }`, and a listener set. Its snapshot is the kind of the most recently begun open
  gesture, or `'idle'`.
- `beginCanvasGesture(kind)` appends one and returns `end()`; `end()` removes that token and is
  idempotent. Listeners fire only when the snapshot changes.
- Sources, each calling `end()` on its gesture's end, cancel and unmount:

| Source                                | Gesture          | Begins                                                          |
| ------------------------------------- | ---------------- | --------------------------------------------------------------- |
| `useCanvasPanAndMarquee`              | `pan`, `marquee` | When the pan or the marquee state is set                        |
| `useCanvasPinchZoom`, plain wheel     | `pan`            | On the first wheel event; ends `WHEEL_SETTLE_MS` after the last |
| `useCanvasPinchZoom`, Ctrl/Cmd, pinch | `zoom`           | Likewise                                                        |

- Discrete actions (a click, a key, a zoom button) open no gesture.

### The element grid

- A uniform grid of `ELEMENT_GRID_CELL` canvas px cells over the boxed elements' unrotated
  `x, y, width, height` (the rect the route-behind test uses). Bucket key `` `${cx},${cy}` ``.
- An element spanning more than `ELEMENT_GRID_MAX_CELLS` cells goes to an oversize list that every
  query returns.
- `updateElementGrid(grid, next)` diffs by element identity against the grid's own id map and
  re-buckets only added, changed and removed elements; touched buckets are copied, so the previous
  grid stays valid. It returns a new grid object.
- `queryElementGrid(grid, rect)` returns each candidate once, in paint order (by the element's
  index in `next`), so output is deterministic. Callers still run their exact test.
- `routeBehindQueryRect(from, to)` is the rect to ask: the arrow's bounds padded by twice
  `ROUTE_BEHIND_MARGIN`, so every box whose inflated hole could meet the padded bounds is a candidate.
- Exports and thumbnails pass a list to `svgArrow`, which asks `elementGridFor(list)` (one
  grid per list, cached in a `WeakMap`).

### What comes and goes beside the board

- `SplitViewFrame` calls `useBodyEndAnchor()` first: its effect appends a hidden, `aria-hidden` `div[data-body-end]`
  to `<body>` after the editor's root and removes it on unmount. Every portal (`Portal`, `HintSurface`, the menus,
  toasts and dialogs) and every element appended to `<body>` lands after it, so the editor's root never gains or
  loses `:last-child`. WebKit restyles the whole subtree of a sibling whose positional state changes, and Tailwind's
  `space-y-*` / `divide-*` (`:where(.x > :not(:last-child))`) mark every parent as having its children read
  `:last-child`.
- `Canvas` calls `useNoCanvasTextSelection(mainRef)`: a `selectstart` listener on `<main>` that calls
  `preventDefault()` unless `cancelsCanvasSelectStart(target)` is false, which is when the target (an element, or a
  text node's parent) sits in `input`, `textarea`, `[contenteditable]:not([contenteditable="false"])` or
  `.select-text`. A callback ref, or no surface, attaches nothing.
- `MarqueeRect` renders `<div aria-hidden data-marquee hidden />` while the store holds no sweep, and the same `div`
  (same type and place, so React keeps the node) with its class and style during one.

### Peers' viewports

- `usePresenceState` holds every peer's last `viewport` op in a `createStateStore` store
  (`@liveworkspace/workbench/lib/state-store`), and hands the room its `set` in place of a state
  setter. `useFollowMe` reads the followed peer's entry through `useStoreSlice`, so a viewport from
  anyone else selects the same value and renders nothing. Held by `useFollowMe.test.tsx` ("renders
  for the followed peer's viewport alone"): a hundred viewports from a peer not followed, no render.

## Errors and edge cases

| Case                                              | Handling                                                                                  |
| ------------------------------------------------- | ----------------------------------------------------------------------------------------- |
| A gesture source unmounts mid-gesture             | Its cleanup calls `end()`; the snapshot falls back to the previous open gesture or `idle` |
| `pointercancel`, window blur during a drag        | The sources' existing cancel paths call `end()`                                           |
| Two gestures overlap (a wheel zoom during a drag) | The later is the snapshot; ending it restores the earlier                                 |
| `end()` called twice                              | No-op                                                                                     |
| An element with `NaN` or infinite bounds          | Not bucketed; `[element-grid] skipped element` logged once per id                         |
| A giant element (a frame over the whole board)    | Oversize list, returned by every query                                                    |

## Performance and limits

- Grid build on 1,000 elements: one pass, about 1,000 bucket inserts; an update after a one-element
  move: a 1,000-entry identity scan plus a handful of bucket copies.
- Holes per frame: 300 arrows × one query each over a few cells, versus 300 × 1,000 occluder tests
  today (about 141,000 `isBoxed` calls measured on 658 elements).

## Observability

- `[element-grid] skipped element` (debug) `{ id }`, once per id per grid.
- `[element-grid] bad query rect` (debug) `{ rect }`, once per session.
- `[canvas-gesture] begin` / `end` (debug) `{ kind, open }`, behind the `canvas-gesture` scope.

## Testing

| Spec rule                                       | Test                                                                                                                     |
| ----------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------ |
| An update that changes nothing renders nothing  | `useSiteHistory.test.ts`: a tick that maps to the same tabs returns the same history                                     |
| Questions about neighbours ask the index        | `element-grid.test.ts`; `arrow-behind.test.ts`: grid candidates give the same holes                                      |
| Gesture store semantics                         | `canvas-gesture.test.ts`                                                                                                 |
| Budget evaluation and table                     | `budget.test.ts` (e2e-kit)                                                                                               |
| Opening counts every long frame                 | `interactive.test.ts`: tasks and frames merged, overlaps, a gap of exactly 500 ms, nothing after the response            |
| Timings come from the trace, never a profiler   | `canvas-gestures.ts` (e2e-kit): its CDP session sends no `Profiler.*` command                                            |
| Nothing shown over the page restyles the editor | `useBodyEndAnchor.test.tsx` (workbench): the anchor stays last as an overlay comes and goes, and leaves with the editor  |
| A press on the canvas selects no text           | `useNoCanvasTextSelection.test.tsx` (workbench): cancelled on the board, left alone in editors, fields and `select-text` |
| A sweep adds and removes no element             | `MarqueeRect.test.tsx` (workbench): one node through a sweep, hidden between                                             |

## Constants and configuration

| Constant                 | Value | Provenance                                     | Safe range                       |
| ------------------------ | ----- | ---------------------------------------------- | -------------------------------- |
| `WHEEL_SETTLE_MS`        | 150   | D62                                            | 100–300                          |
| `ELEMENT_GRID_CELL`      | 256   | D63                                            | 128–1024                         |
| `ELEMENT_GRID_MAX_CELLS` | 64    | D64                                            | 16–1024                          |
| `TARGET_SLOWDOWN`        | 4     | Spec                                           | Spec-fixed                       |
| `REFERENCE_BENCH_MS`     | 13.6  | Measured on the reference machine, quiet (D70) | Re-measured only with the budget |
| `LONG_TASK_MS`           | 50    | Spec                                           | Spec-fixed                       |
| `DRAG_MEDIAN_FRAME_MS`   | 33    | Spec                                           | Spec-fixed                       |
| `SELECT_TASK_MS`         | 100   | Spec                                           | Spec-fixed                       |
| `OPEN_INTERACTIVE_MS`    | 3000  | Spec                                           | Spec-fixed                       |
| `OPEN_QUIET_MS`          | 500   | D68                                            | Spec-fixed with D68              |
| `OPEN_POLL_MS`           | 1000  | D80                                            | 250–2000                         |
| `OPEN_SETTLE_TIMEOUT_MS` | 60000 | D80                                            | 30000–120000                     |
| `IDLE_WORK_MS`           | 5     | D66                                            | 0–16                             |

## Defaults ledger

Rows D62 to D68, D70 and D80 in [DEFAULTS.md](DEFAULTS.md).

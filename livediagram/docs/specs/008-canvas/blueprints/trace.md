# Trace: blueprint

Derived from [Trace](../trace.md). The spec decides; this file only adds engineering precision.

## Files

| File                                                                 | Role                                                                                         |
| -------------------------------------------------------------------- | -------------------------------------------------------------------------------------------- |
| `../packages/element-model/src/trace-graph.ts`                       | `buildTraceGraph`, `traceFrom`, `findRoutes`, `traceRoutes`; the caps. Pure, product-neutral |
| `apps/editor/components/trace/useTraceTool.tsx`                      | The Tools row (`usePublishToolsItems('trace', …)`), its icon, its lazily loaded view         |
| `apps/editor/components/trace/TracePanel.tsx`                        | Binds the view to the editor: tab, graph, selection, viewport, fade, peek, nest              |
| `apps/editor/components/trace/TraceView.tsx`                         | The view: pickers, Direction and Depth, summary, lists, routes, footer; `summaryFor`         |
| `apps/editor/components/trace/TracePeekBar.tsx`                      | A phone's peek bar                                                                           |
| `apps/editor/components/trace/trace-state.ts`                        | `pickFromSelection`, `traceFadeCss`, the peek store                                          |
| `apps/editor/components/trace/trace-words.ts`                        | Names, summaries, copied text                                                                |
| `../packages/workbench/src/components/primitives/SegmentedRadio.tsx` | Arrow keys, Home and End move a segmented radio's choice (every user of it gains them)       |
| `apps/editor/app/document/[id]/EditorView.tsx`                       | `useTraceTool({ offered: appChrome })`                                                       |

## Domain and naming

| Term       | Identifier                      | Meaning                                                                  |
| ---------- | ------------------------------- | ------------------------------------------------------------------------ |
| Traced box | `TracePick.root`                | The box whose upstream and downstream are traced                         |
| Second box | `TracePick.target`              | The box whose routes from the traced box are listed                      |
| Direction  | `TraceDirection`                | `'upstream' \| 'downstream' \| 'both'`                                   |
| Depth      | `TraceDepth`                    | `1 \| 2 \| 'all'`                                                        |
| Hop        | `Hops` entry                    | One box to the next, with every arrow that joins them that way           |
| Trace      | `TraceResult`                   | `upstream`, `downstream` (`TraceHit[]`), `boxIds`, `arrowIds`            |
| Route      | `TraceRoute`                    | `boxIds` in order, `arrowIds` along it, `steps`                          |
| Fade       | `traceFadeCss(kept)`            | The stylesheet fading every canvas node whose `data-ride-id` is not kept |
| Peek       | `setTracePeek` / `useTracePeek` | A phone's Tools stepped aside, the peek bar showing                      |

## Behaviour and state

- **Graph**: `buildTraceGraph(elements)` reads every element once. Non-arrows are boxes. An arrow joins only when both
  ends are `pinned`, to two different boxes on the tab. `arrowEnds` (default `to`): `to` adds a→b; `from` adds b→a;
  `both` and `none` add both. Each direction is written to `down` and its reverse to `up`. Parallel arrows share one hop.
- **Trace**: `traceFrom(graph, root, direction, depth)` runs one breadth-first walk over `up` and one over `down`
  (skipped by direction), each from `root` with its own seen-set, so a box is reached once at its fewest steps and a
  cycle ends. A box at `depth` is not expanded. Every hop out of an expanded box adds its arrows, including a hop to a
  box already seen (so the arrow closing a cycle is kept).
- **Routes**: `findRoutes(graph, from, to, { max, budget })` first walks `up` from `to` for each box's fewest steps to
  `to` (`left`). For each length L from `left[from]` upward, a depth-first search from `from` takes a hop only when the
  box is not on the path and `path.length + left[hop] ≤ L`, recording a route when it reaches `to` at exactly L. A hop
  skipped only for being too long sets `longer`; a length with no such skip ends the search (no longer route exists).
  Every hop examined spends one of `budget`; running out, or reaching `max` routes, sets `capped`.
  `traceRoutes` tries `first → second`, then `second → first` (`way: 'back'`), else `way: 'none'`.
- **Picking** (`pickFromSelection`): the multi set in insertion order, else the single id. All must be boxes. One:
  `{ root, target: null }`. Two: the one equal to the current root stays root, the other is target; neither, first is
  root. Otherwise unchanged. The panel applies it only when the selection store's snapshot changes, so Clear holds.
- **Validity**: each render, a root or target not a box on the active tab is dropped, and the pick is reset to match.
- **Panel state**: `direction` (`'both'`), `depth` (`'all'`), `routeIndex` (0, reset when root or target changes).
- **Kept set**: routes showing: the chosen route's boxes and arrows, or `[root, target]` with none; else the trace's
  `boxIds` and `arrowIds`. Null with no root.
- **Escape**: while a root is set the panel calls `nest({ back: clear })`, so Tools' Escape and band back call `clear`;
  `nest(null)` otherwise and on unmount. Leaving the view unmounts it and the fade.
- **Peek**: a row press or Show on Canvas on a `sheet` sets the peek; the Tools row's `stepAside` follows it. The peek
  bar's Show List and Escape (window keydown, not already handled) clear it; so do unmount and `sheet` turning false.

## Interfaces and contracts

- `ChromeToolsItem`: `id 'trace'`, `group 'canvas'`, `label 'Trace'`, `description 'See what a box depends on and
affects.'`, `keepOpen: true`, `stepAside: peeking`, `help` the `trace` article, `view({ sheet, nest })`.
- Viewport: `scrollIntoView(x, y, w, h, { center: true })` with `contentBounds([box], undefined, tab.elements)`.
- Clipboard: `writeClipboardText` (workbench `selection-clipboard`).

## Data and persistence

None. Nothing is stored, synced or broadcast; component state and one module-level boolean (the peek).

## Errors and edge cases

- An unknown id names `''`; a box with no label names `<Kind> (no label)`.
- A traced box deleted, or a tab switch: the trace ends. A second box deleted: back to the trace.
- No boxes joined on the tab, nothing picked: `CompactEmptyState` (`NO_ARROWS_TITLE`, `NO_ARROWS_HINT`), no pickers.
- Copy refused by the browser: **Copy Failed** for `COPIED_MS`; nothing tracked.
- Copy is disabled with nothing traced (only the root) or no route.

## Security and trust

Read-only over the tab the reader already holds; the stylesheet's ids are escaped (`"` and `\`) inside attribute
selectors, so an id cannot break out of the rule.

## Performance and limits

- `TRACE_MAX_ROUTES = 20`, `TRACE_ROUTE_BUDGET = 20_000` (the spec's caps).
- Graph built once per `elements` identity (`useMemo`); trace and routes memoised on their inputs.
- The fade is one rule (`:not(:is(…))` over the kept ids) in a `<style>` the panel renders; no element re-renders.
  No `transition` is added, since it would replace the transitions some nodes already carry.
- Budgets held by `trace-graph.test.ts`: build plus Both/All on 600 boxes and 1,800 arrows under `cpuBudgetMs(30)`;
  a capped route search on the same tab under `cpuBudgetMs(60)`; a 600-box chain's one route ends without capping.

## Presentation and UX

- Pickers are the shared `Select`; Direction and Depth the shared `SegmentedRadio`; the footer `ToolFooter` with
  `ToolFooterButton`s (Show on Canvas on a phone; Copy as List primary, Clear secondary).
- Rows: label truncated, steps right-aligned in `tabular-nums`; route options wrap, the chosen one on the brand tint.
- `TRACE_FADE_OPACITY = 0.15`, `TRACE_NAME_MAX = 40`, `COPIED_MS = 2000`.

## Accessibility

- Summary: `role="status"`, `aria-live="polite"`.
- Hit rows: `button`s named "<name>, <n> steps, show on canvas" in a named `list`; Up, Down, Home, End move focus.
- Routes: `role="listbox"` of `role="option"` with `aria-selected`, the chosen one `tabIndex=0`; Up, Down, Home, End
  choose; Enter and Space choose.
- Segmented controls: `radiogroup` of `radio`; arrows, Home and End move the choice and focus.
- Peek bar: `role="region"` named "Trace", its line a polite status.

## Observability

`track('UI', 'Opened', 'Trace')` on mount; `track('UI', 'Used', 'TraceRoutes')` when a second box is set;
`track('UI', 'Used', 'TraceCopy')` after a successful copy. Charts in the site's livediagram features catalogue.

## Testing

| What                                                     | Test                                                                      |
| -------------------------------------------------------- | ------------------------------------------------------------------------- |
| Directions from arrowheads, left-out ends, parallel hops | `../packages/element-model/src/trace-graph.test.ts`                       |
| Depth, cycles, frames, routes, caps, budgets             | `../packages/element-model/src/trace-graph.test.ts`                       |
| Picking, fade stylesheet, peek store                     | `apps/editor/components/trace/trace-state.test.ts`                        |
| Names, summaries, copied text                            | `apps/editor/components/trace/trace-words.test.ts`                        |
| The view, keys, copy feedback                            | `apps/editor/components/trace/TraceView.test.tsx`                         |
| Selection following, fade, Escape, delete, copy, peek    | `apps/editor/components/trace/TracePanel.test.tsx`                        |
| The Tools row                                            | `apps/editor/components/trace/useTraceTool.test.tsx`                      |
| Segmented radio keys                                     | `../packages/workbench/src/components/primitives/SegmentedRadio.test.tsx` |

## Constants and configuration

`TRACE_MAX_ROUTES`, `TRACE_ROUTE_BUDGET` (element-model); `TRACE_FADE_OPACITY` (trace-state); `TRACE_NAME_MAX`
(trace-words); `COPIED_MS` (TraceView).

## Defaults ledger

None beyond the spec: every value above is named in [Trace](../trace.md).

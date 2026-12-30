# Tidy Up: blueprint

Derived from [Layout cleanup](../layout-cleanup.md), for Auto Layout's tidy profile and what one run costs. The spec decides; this file only adds
engineering precision. Defaults applied where the spec is silent are ledgered in [DEFAULTS.md](DEFAULTS.md) and
cited as `Dn`.

Scope, by file:

| File                                                      | Role                                                                                   |
| --------------------------------------------------------- | -------------------------------------------------------------------------------------- |
| `../packages/element-model/src/auto-layout-tidy.ts`       | The tidy profile: direction, anchoring, clear placement, routing hand-off, mindmap fit |
| `../packages/element-model/src/auto-layout-tidy-graph.ts` | Units, riders, dashed arrows: the graph of nodes the profile lays out                  |
| `../packages/element-model/src/auto-layout-tidy-rank.ts`  | Drawn-order loop breaking, side steps, zero-length side edges in the layering          |
| `../packages/element-model/src/auto-layout-tidy-flow.ts`  | One component's flow positions: blocks, label-sized gaps, lane centres                 |
| `../packages/element-model/src/auto-layout-route.ts`      | Square arrow routes around the boxes                                                   |
| `../packages/model-core/src/auto-layout-route-grid.ts`    | Bucket grid of the boxes a route must clear                                            |

## Domain and naming

| Term         | Identifier                        | Meaning                                               |
| ------------ | --------------------------------- | ----------------------------------------------------- |
| Tidy profile | `tidyLayoutElements`              | The editor's Auto Layout, as opposed to graph input's |
| Unit / rider | `tidyGraph(...).units`, `moverOf` | What moves as one block / with its node               |

## Testing

| Spec rule                                                                                                   | Test                                                                                         |
| ----------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------- |
| Tidy profile: spine, side steps, square routes clear of boxes, title, settled, units, riders, dashed arrows | `packages/design/src/auto-layout-tidy.test.ts`                                               |
| The route grid misses no box a leg could hit; crossings match a pair-by-pair count                          | `../packages/model-core/src/auto-layout-route-grid.test.ts`, `auto-layout-crossings.test.ts` |

## Constants and configuration

| Constant                             | Value   | Provenance                                                                                                           | Safe range      |
| ------------------------------------ | ------- | -------------------------------------------------------------------------------------------------------------------- | --------------- |
| `TIDY_PREVIEW_BUDGET_MS`             | 100     | One run must feel immediate (D83); asserted as `cpuBudgetMs` of it, 300 on CI's coverage runners (`CI_CPU_HEADROOM`) | 50–200 (CI: 3x) |
| `IN_LINE_PX`                         | 12      | Drawn in line, not a layout's lean (D102)                                                                            | 8–20            |
| `TIDY_RANK_GAP` / `TIDY_SIBLING_GAP` | 56 / 48 | The checkout's own rows are 44 apart (D103)                                                                          | 40–90           |
| `TIDY_CLEARANCE`                     | 24      | Room between the block and a title (D103)                                                                            | 16–40           |
| `CLEARANCE` / `LOOP_OFFSET` (route)  | 10 / 32 | A leg's gap to a box; a loop's lane outside (D104)                                                                   | 6–16 / 24–48    |
| `ROUTE_GRID_CELL`                    | 160 px  | About one box and its gap: a leg spans a few cells                                                                   | 80–400          |

## Defaults ledger

D81 to D86 and D99 to D105 in [DEFAULTS.md](DEFAULTS.md).

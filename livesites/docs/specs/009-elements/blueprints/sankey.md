# Sankey diagram: blueprint

Derived from [Sankey diagram](../sankey.md). The spec decides; this file only adds engineering precision.
Defaults applied where the spec is silent are ledgered in [DEFAULTS.md](DEFAULTS.md) and cited as `Dn`.

Scope, by file:

| File                                                 | Role                                                                                                         |
| ---------------------------------------------------- | ------------------------------------------------------------------------------------------------------------ |
| `../packages/element-model/src/sankey-model.ts`      | Types, option lists, bounds, `SANKEY_DEFAULT_FLOWS`, `sankeyGraph`, name/number formatting, node-style edits |
| `../packages/element-model/src/sankey-layout.ts`     | `sankeyLayout`: columns, scale, relaxation, band stacking, `sankeyBandPath`, `sankeyCentrePath`              |
| `../packages/element-model/src/sankey-frame.ts`      | `sankeyFrame`: colours, band paint, labels and their collisions, summary, readouts                           |
| `../packages/element-model/src/sankey-text.ts`       | `parseSankeyText`, `sankeyFlowsToText`, `readSankeyNumber`                                                   |
| `../packages/element-model/src/svg-render-sankey.ts` | `svgSankey`: the export                                                                                      |
| `packages/design/src/shape-kind.ts`, `validate.ts`   | `'sankey'` in `ShapeKind` and `SHAPE_KINDS`                                                                  |
| `packages/design/src/validate-shape.ts`              | Field checks                                                                                                 |
| `packages/design/src/element-normalise.ts`           | `normaliseSankey`: agent input                                                                               |
| `packages/design/src/shape-factory.ts`               | Default size and starter flows                                                                               |
| `../packages/element-model/src/data-shapes.ts`       | `isSelfDrawingShape` membership, `takesChartPalette`                                                         |
| `packages/design/src/animation-membership.ts`        | Sankey owns its animation set                                                                                |
| `packages/design/src/colors.ts`                      | `SELF_PAINTING_SHAPES` member                                                                                |

## Domain and naming

| Term        | Identifier                                      | Meaning                                                              |
| ----------- | ----------------------------------------------- | -------------------------------------------------------------------- |
| Sankey      | `shape: 'sankey'`, `isSankeyShape`              | The element kind; "Sankey Diagram" in `elementKindLabel`             |
| Flow        | `SankeyFlow = { from, to, value }`              | One stored row                                                       |
| Node        | `SankeyGraphNode`, `SankeyNodeBox`              | A distinct cleaned name; drawn as a bar                              |
| Band        | `SankeyLinkBand`                                | A drawn flow                                                         |
| Column      | `SankeyNodeBox.column`                          | A node's step                                                        |
| Set aside   | `SankeySkipReason`                              | A flow not drawn: `empty-name`, `self`, `value`, `loop`, `too-many`  |
| Node style  | `SankeyNodeStyle = { name, color?, leftover? }` | A recoloured node, or one whose leftover is switched off             |
| Leftover    | `sankeyDrawnFlows`, `frame.leftover(band)`      | A drawn, never stored, flow of what a middle node keeps              |
| Band colour | `SankeyLinkColor`                               | `gradient` (Blend), `source` (From), `target` (To), `neutral` (Grey) |
| Layout      | `SankeyAlign`                                   | `justify` (Ends Right), `left` (By Step)                             |
| Labels      | `SankeyValueLabel`                              | `value` (Amount), `percent`, `none` (Names Only)                     |
| Readout     | `sankeyBandReadout`, `sankeyNodeReadout`        | The hover box (not a "tooltip")                                      |

Banned synonyms: "link" in copy (say flow or band), "edge", "series".

## Behaviour and state

1. **Create.** `createShape('sankey')`: 560 × 300 (`D155`), `sankeyFlows` a copy of `SANKEY_DEFAULT_FLOWS` (`D154`).
2. **Graph** (`sankeyGraph`): for each flow in order: index ≥ 200 → `too-many`; cleaned name empty → `empty-name`;
   from = to → `self`; value not finite or ≤ 0 → `value`; adding its new names would pass 120 nodes →
   `too-many`; else a candidate. An iterative DFS from nodes in first-appearance order marks an edge into a node
   on the stack as `loop`. Nodes with no drawn flow are dropped and the rest renumbered.
3. **Columns.** Longest path from a source (Kahn order). `justify`: nodes with no outgoing go to the last column.
4. **Scale.** `pad = clamp(area.h * 0.3 / (fullest - 1), 4, 18)` (`D159`); `ky = min over columns of
(area.h - (n - 1) * pad) / Σ value`. Node height `max(1, value * ky)`; band width `max(1, value * ky)`.
5. **Relaxation** (`D160`): columns start in first-appearance order, centred; 6 sweeps, `alpha = 0.99^sweep`.
   Left to right, a node moves toward `Σ level * w / Σ w` with `level = y0[src] + offset(band in src's
outgoing) - offset(band in node's incoming)` and `w = value * column span`; right to left symmetrically.
   After each column, collisions resolve top-down then bottom-up, and the bands of the moved columns re-sort.
6. **Stacking.** A node's outgoing bands sort by target y0, incoming by source y0; each side's bands are
   centred against the node when shorter than it.
7. **Labels** (`sankeyFrame`): inward-facing (`x0` midpoint < w / 2 → right). Inline when node height
   < 2.4 × fontPx. Collisions: nodes by value desc; try as built, inline, name only; else `hidden`.
8. **Leftovers** (`sankeyDrawnFlows`): unless `sankeyLeftover === 'hide'`, for each node with inflow > 0,
   outflow > 0, `inflow - outflow > SANKEY_BALANCE_EPSILON`, not itself the leftover node and not switched off
   (`sankeyNodeLeftover`), append `{ from: node, to: leftoverName || 'Leftover', value: diff }` after the stored
   flows. `frame.leftover(b)` is `b.flow >= stored`; such bands, and a leftover node no stored flow names, paint
   `SANKEY_NEUTRAL_BAND`; `layout.skipped` keeps only stored rows.

Invariants: **I1** the same flows in the same box lay out identically; **I2** no node leaves the area;
**I3** nodes in a column never overlap; **I4** every band's width / value is the same `ky`.

## Interfaces and contracts

```ts
export function sankeyGraph(flows: readonly SankeyFlow[] | undefined): SankeyGraph;
export function sankeyLayout(flows, area: ChartRect, align?: SankeyAlign): SankeyLayout;
export function sankeyFrame(element: ShapeElement, palette?: readonly string[]): SankeyFrame;
export function parseSankeyText(text: string): { flows: SankeyFlow[]; unread: number[] };
export function svgSankey(el, textColor: string, palette?, fontFamily?): string;
export function canEditSankey(can: Pick<EditorCapabilities, 'level'>, el: Element): boolean;
```

Validation (`validate-shape.ts`) rejects the element, and so the tab, when `sankeyFlows` is not an array of at
most 200 `{ from, to, value }` (names strings ≤ 60, value finite with |value| ≤ 1e12); `sankeyNodes` not ≤ 120
`{ name ≤ 60, color? string ≤ 64 }`; an option not in its list; `sankeyUnit` > 8 characters; `sankeyAnimRepeat`
not a boolean. Agent input is normalised first (`source`/`target`, `amount`, text numbers, unknown options
dropped).

## Data and persistence

| Field                                                              | Class     | Notes                                                                          |
| ------------------------------------------------------------------ | --------- | ------------------------------------------------------------------------------ |
| `sankeyFlows`                                                      | persisted | Order is meaning (colours, tie-breaks, which loop flow hides)                  |
| `sankeyNodes`                                                      | persisted | Pruned to live names on every flows store                                      |
| `sankeyLinkColor`, `sankeyAlign`, `sankeyValueLabel`, `sankeyUnit` | persisted | Absent = default                                                               |
| `sankeyLeftover`, `sankeyLeftoverName`                             | persisted | Absent = show, `Leftover`; the setter stores the default name as absent        |
| `sankeyNodes[].leftover`                                           | persisted | Only `false` is stored; kept by colour edits and renames, pruned with the node |
| Leftover flows                                                     | derived   | Never stored; recomputed per frame                                             |
| `sankeyAnim`, `sankeyAnimSpeed`, `sankeyAnimRepeat`                | persisted | Absent = still                                                                 |

No migration: a new kind.

## Errors and edge cases

| #   | Case                                                     | Handling                                                                                                                                       |
| --- | -------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------- |
| E1  | No flows / all set aside                                 | Dashed outline, "No flows yet" (`D168`)                                                                                                        |
| E2  | Loop                                                     | The closing flow set aside, `loop` reason                                                                                                      |
| E3  | Value text not a number                                  | Stored as 0, `value` reason                                                                                                                    |
| E4  | Huge vs tiny flow                                        | Tiny band drawn 1px                                                                                                                            |
| E5  | Crowded labels                                           | Collision pass hides; readout still names                                                                                                      |
| E6  | Paste past 200 rows                                      | Sliced to 200                                                                                                                                  |
| E7  | Text line unreadable                                     | Named in `unread`, nothing else lost                                                                                                           |
| E7b | Text past 200 flows, or a name the bracket form misreads | The lines past the cap are named in `unread`; `sankeyFlowsToText` writes a flow with such a name as a quoted CSV row, read before the brackets |
| E10 | Leftover name equals a written node                      | Leftovers join that node, in its colour                                                                                                        |
| E11 | Leftover name equals the node keeping it                 | No leftover for that node (it would flow into itself)                                                                                          |
| E12 | 200 stored flows                                         | Leftovers fall past the cap and are set aside                                                                                                  |
| E13 | Overspending node (out > in)                             | No leftover; listed in the balance notes                                                                                                       |

## Security and trust

Bounds above enforced at the api by `isValidTab`. Names are React text on canvas and `xmlEscape`d in export;
gradient ids are the element id with non-word characters replaced. A Participant's `applyParticipantOp` has no
`sankey*` field in its writable lists, and `addableOn` refuses a Sankey.

The text reader (`parseSankeyText`, `readSankeyNumber`) reads whatever is pasted, so it scans by index with no
backtracking pattern (CodeQL `js/polynomial-redos`), and a line past `SANKEY_LINE_MAX` (1,000 characters) is named
as unread without being scanned. A test bounds hostile 5,000-character lines at 50 ms in total.

## Presentation and UX

- Band opacity 0.42 rest, 0.78 focus, 0.10 dim; unlit nodes 0.35; 150 ms ease-out (`D156`).
- Labels 10 / 12 / 15 px (`D158`), name semibold, detail at 0.92 size and 0.72 opacity; halo 3 px at 0.75.

## Testing

| Rule                                                              | Test                                                               |
| ----------------------------------------------------------------- | ------------------------------------------------------------------ |
| Graph, set-aside reasons, caps, loops                             | `packages/design/src/sankey.test.ts`                               |
| Columns, scale, stacking, no crossing, worst-case budget          | `sankey.test.ts`                                                   |
| Text formats, round trip                                          | `sankey.test.ts`                                                   |
| Labels, collisions, colours, readouts, summary                    | `packages/design/src/sankey-render.test.ts`                        |
| Export, validation, agent input, node edits                       | `sankey-render.test.ts`                                            |
| Every kind renders / validates / sizes                            | `svg-render-coverage`, `shape-factory`, `export-consistency` tests |
| Leftovers: drawn flows, paint, readout, merge, export, validation | `packages/design/src/sankey-render.test.ts`                        |

## Constants and configuration

| Constant                                        | Value      | Provenance / safe range                        |
| ----------------------------------------------- | ---------- | ---------------------------------------------- |
| `SANKEY_MAX_FLOWS`                              | 200        | Readability; 50–500 keeps layout < 5 ms        |
| `SANKEY_MAX_NODES`                              | 120        | Column legibility; ≤ 200                       |
| `SANKEY_NAME_MAX`                               | 60         | Label length; 30–120                           |
| `SANKEY_UNIT_MAX`                               | 8          | "kWh/yr" fits; 4–12                            |
| `SANKEY_VALUE_MAX`                              | 1e12       | Double precision over 200 sums                 |
| `SANKEY_NODE_WIDTH_PX`                          | 12 (min 6) | `D159`                                         |
| `SANKEY_RELAX_SWEEPS`                           | 6          | d3-sankey default; 4–10                        |
| `SANKEY_MIN_BAND_PX`                            | 1          | Visibility floor                               |
| `SANKEY_LABEL_PX`                               | 10/12/15   | `D158`                                         |
| `SANKEY_NAME_CHAR_EM` / `SANKEY_DETAIL_CHAR_EM` | 0.6 / 0.56 | `D162`                                         |
| `SANKEY_BALANCE_EPSILON`                        | 1e-9       | Amounts are typed to a few decimals            |
| `SANKEY_LINE_MAX`                               | 1000       | Two names and an amount many times over; ≥ 200 |
| `SANKEY_LEFTOVER_NAME`                          | `Leftover` | Spec                                           |

## Defaults ledger

`D154`–`D168` in [DEFAULTS.md](DEFAULTS.md).

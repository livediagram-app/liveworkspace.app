# Align and Distribute: blueprint

Spec: [Align and Distribute](../align-and-distribute.md).

## Modules

| Module                                                    | Holds                                                                                                                                                                      |
| --------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `packages/element-model/src/align-distribute.ts` (shared) | `alignUnits`, `unitsBox`, `alignMoves`, `distributeMoves`, `alignCarriedMoves`, `applyAlignMoves`: the pure geometry, product-neutral, re-exported by `@livedesign/design` |
| `apps/live/lib/align-selection.ts`                        | `alignHeldIds`, `alignPageTarget`, `alignChoices`, `alignedElements`, `ALIGN_ITEMS` (labels and keys, one list), `alignKeys`, `ALIGN_TELEMETRY`                            |
| `apps/live/hooks/canvas/useAlignSelection.ts`             | `run(action)`: reads the selection, gates on `alignChoices`, one `commit`, the arrow rebind, the telemetry                                                                 |
| `apps/live/components/canvas/AlignMenu.tsx`               | `AlignRows` (the rows with their key chips), `AlignMenuButton` (the bar's button and its `PortalMenu`), `DistributeGlyph`, `AlignLeftGlyph`                                |
| `apps/live/hooks/canvas/editor-shortcut-keys.ts`          | `alignActionForKey(e)`: Alt (not AltGr, Cmd, Ctrl) with `code` in `ALIGN_ITEMS`, Shift for Distribute                                                                      |

## Flow

1. An entry point (bar, selection menu, element menu, palette command, key) calls `ctx.alignSelection(action)`
   (`useEditorInput` builds it, `editor-view` exposes it).
2. `run` reads the selection now (`readSelection`), finds the one element's page box (`alignPageTarget`: the page under
   its drawn centre, `pageScreenRect`), and refuses (false) what `alignChoices(count, onPage)` does not offer.
3. Inside the commit's mapper, on the live elements: `held = alignHeldIds(els, layers, pages)` (each lock, a locked
   layer's elements, `elementsOnLockedPages`, `stackedElementIds`); `alignedElements` builds the units, the moves and
   the shifted board. Nothing moved: the mapper returns `els` itself, so the commit is a no-op.
4. With `autoRebindArrowsRef` on, `rebindArrowAnchorsAfterMove(board, movedIds)`.
5. `track('Element', 'Changed', ALIGN_TELEMETRY[edge or axis])`.

## Units

- `alignUnits(elements, selected, held)` walks the board once (`deriveContainers` for the holders): a selected element
  is a unit unless a selected element holds it (any depth) or it rides a selected host (`attachedTo`); an arrow is a
  unit only with both ends free (its box from `elementBounds`); a boxed unit's box is `drawnBounds` (turned corners).
  A chip riding an unselected host is a held unit.
- `alignMoves(units, edge, target?)`: target is `target ?? unitsBox(units)` (two units at least without a target);
  each unheld unit's `{dx, dy}`; moves under 0.01 px are dropped.
- `distributeMoves(units, axis)`: unheld units only (three at least), sorted by centre; gap =
  `(span - sum of sizes) / (n - 1)`; first and last fixed.
- `alignCarriedMoves` / `applyAlignMoves`: each moved unit carries `containerContents` (with the holders computed once)
  plus the chips and pointer notes riding any of those; held ids are never carried. Boxed elements shift `x`/`y`; an
  arrow shifts its free ends.

## Cost

Linear in the board for the units and once per moved container for the carry. A thousand members align and
distribute well inside one frame (`align-distribute.test.ts`, a CPU budget).

## Tests

`packages/element-model/src/align-distribute.test.ts` (geometry, carry, held, turned, arrows, budget),
`apps/live/lib/align-selection.test.ts`, `hooks/canvas/useAlignSelection.test.tsx` (one commit, rebind, refusals),
`components/canvas/AlignMenu.test.tsx`, `lib/editor-commands.test.ts`, `hooks/canvas/editor-shortcut-keys.test.ts`,
`hooks/canvas/useEditorKeyboardShortcuts.dom.test.tsx`.

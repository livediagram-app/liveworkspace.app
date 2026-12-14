# Align and Distribute: blueprint

Derived from [Canvas and palette](../canvas-and-palette.md#align-and-distribute) "Align and Distribute" (Work Tracker
1826). The spec decides; this file only adds engineering precision. The actions, names, keys, menus and palette entries
are the platform's ([its blueprint](../../../../../liveworkspace/docs/specs/011-workbench/blueprints/align-and-distribute.md));
this is livehuddle's binding. Paths are from `livehuddle/`.

## Files

| File                                                           | Role                                                                                                                                                  |
| -------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------- |
| `apps/editor/lib/space-align.ts`                               | `alignedSpace` (the board after an action), `spaceAlignUnits` (the members), `clampToFloors` (the floor clamp). Pure                                  |
| `packages/document/src/room-carry.ts`                          | `contentsOfEach(elements, ids)`: each selected carrier's Doors, Windows and contents, the owners worked out once (`contentOwners`, `carryFrom`)       |
| `apps/editor/lib/space-3d/room-clamp.ts`                       | `boxRooms`, `innerFaces`, `modelExtent` (the floors and how a piece is measured), `settleReleased` (the release's settle), now exported for the clamp |
| `apps/editor/hooks/canvas/useAlignSelection.ts`                | Binds `useAlignSelectionOf` (workbench): `arrange` = `alignedSpace`, `heldIds` = `lockedByOther`, `track('Element', 'Changed', type)`                 |
| `app/document/[id]/editor-state/useEditorInteraction.ts`       | Builds it with the slice's `commit`; `alignSelection` on the slice (the keyboard's) and on the editor context (the bar, the menu, the palette)        |
| `components/canvas/MultiSelectionToolbar.tsx`                  | `onAlign`: `AlignMenuButton` after the kind filter, before Rotate and Duplicate; Distribute with three or more                                        |
| `components/canvas/CanvasSelectionToolbars.tsx`                | `onAlign` = `props.onAlignSelected` (`Canvas.types.ts`), not read-only; `EditorCanvasHost` passes `alignSelection` at `can.level === 'edit'`          |
| `components/palette/MultiPlacementSections.tsx`                | The **Align** category (`m-align`) before Size, `AlignRows`                                                                                           |
| `components/palette/EditorContextMenu*.ts(x)`                  | `onAlign` and `alignDistribute`, from `alignChoices(ctxMemberIds.length)`                                                                             |
| `hooks/canvas/useEditorKeyboardShortcuts.ts`                   | `alignActionForKey(e)` after the typing and editing returns, before Turn and the Alt-is-never-a-plain-key return                                      |
| `lib/editor-commands*.ts`, `hooks/canvas/useEditorCommands.ts` | `canAlign`, `canDistribute`; `alignCommands` in `selectionCommands`; the `align` handler                                                              |
| `components/dialogs/shortcut-sections.ts`                      | `ALIGN_SHORTCUT_SECTION` after In Every App                                                                                                           |

## alignedSpace(elements, selectedIds, action, held)

1. `contents = contentsOfEach(elements, selectedIds)`: an entry per selected carrier (`carriesContents`: Room, Corridor,
   Office Pod, Wall), what `withRoomContents` of it alone takes, it left out.
2. `spaceAlignUnits`: the selected carriers not held, by area, largest first; each one not already riding marks its
   contents riding. A unit is each selected element in board order that `isBoxed`, is not `isWallPiece` (Door, Window)
   and is not riding: `{ id, box: drawnBounds(el), held: held.has(id) }`.
3. `alignMoves(units, edge)` or `distributeMoves(units, axis)` (shared, re-exported by
   `@liveworkspace/workbench/lib/align-actions`). None: the board itself, no ids.
4. `moving` = the moved units and their contents. `clampToFloors(elements, moves, moving)`: per moved unit, the first
   of `boxRooms(elements)` (plain, unturned Rooms, smallest first) that is not in `moving`, is not the unit, and whose
   floor holds the unit's centre (`onFloorOf`). With one, each non-zero axis of the move is clamped to
   `[f0 - a0, f1 - a1]` against its `innerFaces`, where `[a0, a1]` is `modelExtent` for furniture (`snapsToWalls`) and
   the drawn box otherwise; an extent wider than the floor is not clamped. A move under 0.01 on both axes is dropped.
5. Each kept move applies to its unit and to its contents that are not held (first move wins), `x`/`y` shifted.
6. `settleReleased(shifted, units moved)`: `keepInRooms` then `freeHungSpots`, as a drag's release.
7. `movedIds`: every element not identical to the one it replaced. None: the board itself.

## Behaviour and invariants

- One action is one `commit` (one undo step, one broadcast); the shared hook gates read-only, the count
  (`alignChoices`), and leaves the board as it is when `movedIds` is empty.
- A held piece is never shifted: not as a unit (`alignMoves` skips held units), not as contents (step 5).
- A Door or Window moves only as contents, so it keeps its place along its wall.

## Performance and limits

`contentsOfEach` computes the owners once (the same pass one nudge of a room makes), then one walk per selected
carrier; `clampToFloors` is one scan of `boxRooms` per moved unit. A hundred rooms with four desks each align inside
the CPU budget (`space-align.test.ts`).

## Tests

`apps/editor/lib/space-align.test.ts` (members, carry, the floor clamp, held pieces, Distribute, nothing to do,
budget), `apps/editor/hooks/canvas/useAlignSelection.test.tsx` (the one commit, telemetry, held, read-only),
`apps/editor/components/canvas/MultiSelectionToolbar.align.test.tsx` (the bar and the selection menu),
`apps/editor/lib/editor-commands.test.ts` (the palette), `packages/document/src/room-carry.test.ts` (`contentsOfEach`
matches `withRoomContents`).

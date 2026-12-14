# Align and Distribute: blueprint

Derived from [Align and Distribute](../align-and-distribute.md). The spec decides; this file only adds engineering
precision. Paths are from the monorepo root; `<editor>` is each editor app in the spec's list (`livedesign/apps/live`,
`livediagram/apps/editor`, `livedocuments/apps/editor`, `liveknowledge/apps/editor`, `liveplanner/apps/editor`,
`livehuddle/apps/editor`).

## Shared modules

| Module                                                     | Holds                                                                                                                                                                                                                                                                                        |
| ---------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `packages/element-model/src/align-distribute.ts`           | The pure geometry: `alignUnits`, `unitsBox`, `alignMoves`, `distributeMoves`, `alignCarriedMoves`, `applyAlignMoves` ([livedesign's blueprint](../../../../../livedesign/docs/specs/008-canvas/blueprints/align-and-distribute.md) "Units")                                                  |
| `packages/workbench/src/lib/align-actions.ts`              | `AlignAction`, `ALIGN_ITEMS` (labels and keys, one list), `alignKeys`, `ALIGN_SHORTCUT_SECTION`, `ALIGN_TELEMETRY` / `alignTelemetryType`, `alignChoices`, `alignActionForKey`, `alignSelectedIds`, `alignCommands`, `alignedElements`                                                       |
| `packages/workbench/src/hooks/canvas/useAlignSelection.ts` | `useAlignSelection(deps).run(action)`: reads the selection, gates on `alignChoices`, one `commit`, `afterMove`, `track`. `useAlignSelectionOf` is the same over any element with an `id`, given an `arrange` (the board after an action) in place of `alignedElements`: livehuddle's binding |
| `packages/workbench/src/components/canvas/AlignMenu.tsx`   | `AlignRows` (the rows with their key chips), `AlignMenuButton` (the bar's button and its `PortalMenu`), `DistributeGlyph`, `AlignLeftGlyph`                                                                                                                                                  |

## Each editor's binding

| File in `<editor>`                                             | Role                                                                                                                                                                                                                                                         |
| -------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `hooks/canvas/useAlignSelection.ts`                            | Binds the shared hook: `heldIds` (`lockedElementIds` plus `stackedElementIds`; livedesign adds locked pages), `afterMove` (its `rebindArrowAnchorsAfterMove` under `autoRebindArrowsRef`), `track('Element', 'Changed', type)`; livedesign also `pageTarget` |
| `app/…/editor-state/` (the input or interaction slice)         | Builds it with the slice's `commit`; passes `run` as the keyboard's `onAlignSelection` and as `alignSelection` on the editor context                                                                                                                         |
| `components/canvas/MultiSelectionToolbar.tsx`                  | `onAlign`: `AlignMenuButton` before Duplicate, Distribute with three or more                                                                                                                                                                                 |
| `components/canvas/CanvasSelectionToolbars.tsx`                | `onAlign` from the editor context, not read-only                                                                                                                                                                                                             |
| `components/palette/MultiPlacementSections.tsx`                | The **Align** category first, `AlignRows`                                                                                                                                                                                                                    |
| `components/palette/EditorContextMenu*.ts(x)`                  | `onAlign` and `alignDistribute` props, from `alignChoices(count)`                                                                                                                                                                                            |
| `hooks/canvas/useEditorKeyboardShortcuts.ts`                   | `alignActionForKey(e)` before the Alt-is-never-a-plain-key return; taken only when `onAlignSelection` returns true                                                                                                                                           |
| `lib/editor-commands*.ts`, `hooks/canvas/useEditorCommands.ts` | `canAlign`, `canDistribute` on the context; `alignCommands` in the selection commands; the `align` handler                                                                                                                                                   |
| `components/dialogs/shortcut-sections.ts`                      | `ALIGN_SHORTCUT_SECTION` after the editor's first section                                                                                                                                                                                                    |

## Tests

`packages/element-model/src/align-distribute.test.ts`, `packages/workbench/src/lib/align-actions.test.ts`,
`packages/workbench/src/hooks/canvas/useAlignSelection.test.tsx`,
`packages/workbench/src/components/canvas/AlignMenu.test.tsx`, and in each editor `hooks/canvas/useAlignSelection.test.tsx`
(its holds and its commit) and `lib/editor-commands.test.ts`.

## livehuddle

livehuddle's elements are its own (`@livehuddle/document`), so its `hooks/canvas/useAlignSelection.ts` binds
`useAlignSelectionOf` with `arrange` = `alignedSpace` (`apps/editor/lib/space-align.ts`): its units, the shared
`alignMoves` / `distributeMoves` (re-exported from `align-actions.ts`), the floor clamp and the Room carry
([its blueprint](../../../../../livehuddle/docs/specs/008-canvas/blueprints/align-and-distribute.md)). `heldIds` is
the pieces another person holds (`lockedByOther`); there is no `afterMove` and no `pageTarget`.

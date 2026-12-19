# Container shapes: blueprint

Derived from [Container shapes](../container-shapes.md). Defaults in [DEFAULTS.md](DEFAULTS.md) as `Dn`.

| File                                                                                                                          | Role                                                                                                                      |
| ----------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------- |
| `../packages/element-model/src/containment.ts`                                                                                | `CONTAINER_CAPABLE_KINDS`, `takesContainerSwitch`, `holdsAsContainer`, `withContainer`, `isContainer`, `withHeldContents` |
| `../packages/element-model/src/element.ts`, `packages/document/src/element-types.ts`, `element-fields.ts`                     | `container?: boolean` on `ShapeElement`, a shape field                                                                    |
| `packages/document/src/layers.ts`                                                                                             | `paintTier`: a holding shape is tier 0 with the frames, the larger first                                                  |
| `../packages/workbench/src/components/palette/ActsAsRows.tsx`                                                                 | The Shape and Container switch rows                                                                                       |
| `apps/editor/components/palette/EditorContextMenu.tsx`, `MultiPlacementSections.tsx`                                          | Acts As shown for `isShapeModeIcon` or `takesContainerSwitch`; `ActsAsMenuIcon`                                           |
| `apps/editor/hooks/canvas/useStylePreview.ts`, `lib/style-presets.ts`                                                         | `commitContainer` over `applyContainerToEl` in one `commitStyle` ('Container')                                            |
| `apps/editor/hooks/canvas/useClipboard.ts`, `useElementDuplication.ts`, `useElementSelectionActions.ts`                       | Copy, cut, duplicate and delete widen the ids through `withHeldContents`                                                  |
| `../packages/workbench/src/lib/container-drop-preview.ts`                                                                     | The drop-target store, `containerDropTargetOf`, `paletteDropTargetOf`, shared with livedesign and livedocuments           |
| `apps/editor/hooks/canvas/editor-drag-boxed-move.ts`, `editor-drag-listeners.ts`, `editor-drag-release.ts`                    | Publish the drop target per drag frame, clear it on every end                                                             |
| `../packages/workbench/src/components/canvas/ContainerHoldOverlay.tsx`, `../packages/workbench/src/styles/container-drop.css` | Held rings and the drop halo (`[data-container-drop]`), in the product's `SELECTION_BOX_FALLBACK` colour                  |
| `packages/document-views/src/attributes.ts`, `packages/edit-operations/src/element-format.ts`                                 | The `container` flag in views; `container` in every closed kind's agent fields                                            |

## Domain and naming

| Term             | Identifier                      | Meaning                                                                      |
| ---------------- | ------------------------------- | ---------------------------------------------------------------------------- |
| Container shape  | `holdsAsContainer(el)`          | A closed shape (or glyph acting as a shape) with `container: true`           |
| Takes the switch | `takesContainerSwitch(el)`      | `CONTAINER_CAPABLE_KINDS` or `iconActsAsShape`                               |
| Container        | `isContainer(el)`               | `isContainerKind(shape)` (frame, lane, boundary, stack) or a container shape |
| Held             | `deriveContainers(els).get(id)` | The element's holder by the frame rule                                       |

## Behaviour and state

- `container` is read only through `holdsAsContainer`: a stored `true` on a kind that does not take the switch (a mind
  node, an icon in Icon mode) holds nothing.
- `withContainer(el, on)` returns `el` itself when it does not take the switch or already reads `on`; on sets
  `container: true`; off drops the field. A multi-selection commit maps every selected element (one history step).
- Containment: `isContainer` admits container shapes, so `deriveContainers`, `containerContents` (move, nudge, the
  drag carry), `smallestHolder`, the agents' `move`/`wrap` and the views' indentation all read them with no other
  change. Nesting with frames, lanes, boundaries and stacks follows the one smallest-larger-area rule.
- `withHeldContents(els, ids, stays?)`: `ids` plus `containerContents` of every container among them (`isContainer`:
  frame, lane, boundary, stack or container shape; owner, 2026-12-18) that does not `stays`; `ids` itself when none.
  `containerContents` walks nested containers and returns a set, so each element is taken once. Copy and duplicate
  pass no `stays`; delete and cut pass the lock rule, so a locked container keeps what it holds, and the lock filter
  after it keeps a locked member. Each caller commits once, so one Undo restores all of it. livedesign and
  livedocuments call it from the same three hooks.
- Paint: `paintTier` 0 includes `holdsAsContainer`, sorted larger first with the frames (D221).
- Drop target: every container kind, from the canvas and the palette, through one path; see the drag preview
  blueprint ([Dropping into a container](../../008-canvas/blueprints/drag-preview.md)). `holderAmong` and
  `containersByArea` are the rule `deriveContainers` itself uses.
- Held rings: one element selected, it holds as a shape, and the gesture is idle; `deriveContainers` runs only then.
  Its direct members (not arrows) get a ring (D222).
- Drop halo: the target's element node gets `data-container-drop` and `--container-drop` (the selection blue);
  `globals.css` draws two 1px drop-shadows and an 8px glow at 45% (D223). Removed when the target changes or clears.

## Interfaces and contracts

```ts
// ../packages/element-model/src/containment.ts
export const CONTAINER_CAPABLE_KINDS: ReadonlySet<string>;
export function takesContainerSwitch(el: {
  type: string;
  shape?: string;
  iconId?: string;
  iconMode?: IconMode;
}): boolean;
export function holdsAsContainer(el: Element): boolean;
export function withContainer<E extends Element>(el: E, on: boolean): E;
export function withHeldContents(
  els: readonly Element[],
  ids: ReadonlySet<ElementId>,
  stays?: (el: Element) => boolean,
): ReadonlySet<ElementId>;

// packages/workbench/src/lib/container-drop-preview.ts (@liveworkspace/workbench/lib/container-drop-preview)
export function setContainerDropTarget(id: string | null): void;
export function useContainerDropTarget(): string | null;
export function containerDropTargetOf(
  els: readonly Element[],
  startBounds: ReadonlyMap<string, Box>,
  primaryId: string,
  tx: number,
  ty: number,
): string | null;
export function paletteDropTargetOf(
  els: readonly Element[],
  footprint: { kind: ShapeKind; x: number; y: number; width: number; height: number },
): string | null;

// ../packages/element-model/src/containment.ts
export function containersByArea(elements: readonly Element[]): Boxed[];
export function holderAmong<T extends Boxed>(
  byArea: readonly T[],
  el: Boxed,
  at: number,
  index: ReadonlyMap<ElementId, number>,
): T | null;
```

`EditorContextMenuProps.onSetContainer(on)`, from `commitContainer` in `useStylePreview`.

## Data and persistence

- `container?: boolean`, optional, persisted with the element, absent when off. No migration: every saved document
  opens unchanged. Copy, paste and duplicate carry it; the openapi `ShapeElement` schema lists it.
- An older client stores and syncs the unknown field untouched and treats the shape as plain.

## Errors and edge cases

- A shape switched on with nothing inside holds nothing; a drop into it lights it.
- Turning Icon mode back on a folder that holds things: it stops holding (the field stays, unread) until it is a Shape
  again.
- A container shape inside its own contents cannot happen: the holder must be strictly larger.

## Security and trust

Editing the switch is a style edit: Editors only, through the same `commitStyle` path and the document's op checks.

## Performance and limits

- `containment.perf.test.ts`: 5,000 elements with 400 container shapes and 100 frames carry within
  `cpuBudgetMs(400)`.
- The drop target scans the cached containers once a frame (O(containers)); a board with no container exits on the
  cached null. The halo is an attribute, so no element re-renders; the rings are not drawn mid-gesture.

## Presentation and UX

Per design 1A Quiet Outline: at rest nothing changes; selected, a faint dashed ring round each held element; while a
drag drops into one, its outline in the selection blue with a soft halo. Acts As has its own glyph (`lucidePackage`).

## Accessibility

The switch is a `role="switch"` named Container, its hint "Holds what sits inside" linked by `aria-describedby`. The
rings and halo are decorative (`aria-hidden`); containment changes nothing a screen reader reads.

## Observability

The switch is a style commit named 'Container' (undo label). No new telemetry event.

## Testing

| Spec rule                    | Test                                                                                                           |
| ---------------------------- | -------------------------------------------------------------------------------------------------------------- |
| Which shapes, on and off     | `containment.test.ts` (container shapes), `style-presets.test.ts` (`applyContainerToEl`)                       |
| Frame rule and nesting       | `containment.test.ts`                                                                                          |
| Copy, cut, duplicate, delete | `useClipboard.container-copy.test.tsx`, `useElementDuplication.test.tsx`, `useElementSelectionActions.test.ts` |
| Paint order                  | `layers.test.ts`                                                                                               |
| Menu                         | `EditorContextMenu.acts-as.test.tsx`, `ActsAsRows.test.tsx`                                                    |
| Rings and halo               | workbench `ContainerHoldOverlay.test.tsx`, `container-drop-preview.test.ts`                                    |
| Agents                       | `attributes.test.ts`, `element-format.test.ts`                                                                 |
| Scale                        | `containment.perf.test.ts`                                                                                     |

## Constants and configuration

| Constant         | Value | Where                      |
| ---------------- | ----- | -------------------------- |
| `RING_GAP_PX`    | 3     | `ContainerHoldOverlay.tsx` |
| `RING_RADIUS_PX` | 6     | `ContainerHoldOverlay.tsx` |
| `RING_ALPHA_PCT` | 45    | `ContainerHoldOverlay.tsx` |

## Defaults ledger

D221, D222, D223 in [DEFAULTS.md](DEFAULTS.md).

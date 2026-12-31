// Arrow-key nudge for the current selection (docs/specs/008-canvas/canvas-and-palette.md Move):
//
//   - Multi-selection wins; otherwise the single selectedId.
//   - 1px move per call: the keyboard hook decides the magnitude
//     (1px plain, 10px with Shift) by passing different (dx, dy).
//   - A run of presses coalesces into one undo step: the first
//     press takes a markCheckpoint, subsequent presses just `tick`
//     the present, and the burst closes after 500ms idle
//     or an undo (useBurstCheckpoint).
//   - Telemetry: one `Element / Changed / Nudge` per burst, never
//     per press.
//   - Boxed elements shift `x`/`y`; free arrow endpoints shift
//     `from`/`to`; pinned arrow ends run the auto-rebind
//     (rebindArrowAnchorsAfterMove, docs/specs/008-canvas/arrow-anchors.md)
//     when the autoRebindArrows pref is on (read through the live ref so the latest value applies
//     without re-mounting the listener).
//   - Suppressed in view-role sessions; the consumer also gates on
//     "is there a typing target focused" upstream.

import type { Selection } from '@liveworkspace/workbench/lib/selection-store';
import type { RefObject } from 'react';
import { useBurstCheckpoint } from '@liveworkspace/workbench/hooks/canvas/useBurstCheckpoint';
import {
  containerContents,
  lockedLayerElementIds,
  isBoxed,
  rebindArrowAnchorsAfterMove,
  withAttached,
  type Element,
  type Tab,
} from '@liveworkspace/document-model';
import { track } from '../../lib/telemetry';

type NudgeDeps = {
  isReadOnly: boolean;
  // Read on each press (docs/specs/008-canvas/blueprints/selection-store.md).
  readSelection: () => Selection;
  activeTab: Tab;
  // History coalescing helpers from useDocumentHistory: the first
  // press of a burst takes a checkpoint, subsequent presses tick.
  markCheckpoint: () => void;
  tick: (mapElements: (els: Element[]) => Element[]) => void;
  // Mutable mirror of the autoRebindArrows preference, kept in sync
  // with userPreferences upstream. Read through the ref so a flip
  // in Settings applies on the next press without re-mounting any
  // listener.
  autoRebindArrowsRef: RefObject<boolean>;
};

export function useNudgeSelection(deps: NudgeDeps): (dx: number, dy: number) => void {
  const openBurst = useBurstCheckpoint(deps.markCheckpoint);

  return (dx, dy) => {
    if (deps.isReadOnly) return;
    const { selectedId, multiSelectedIds } = deps.readSelection();
    const picked =
      multiSelectedIds.size > 0
        ? multiSelectedIds
        : selectedId !== null
          ? new Set([selectedId])
          : null;
    if (!picked || picked.size === 0) return;
    // A locked element stays where it is (docs/specs/008-canvas/canvas-and-palette.md "Locking"): selectable, never moved,
    // whether it is selected alone or swept up by Select All.
    // An element on a locked layer is held the same way (each product's layers spec), a container moved over it
    // included.
    const locked = lockedLayerElementIds(deps.activeTab.elements, deps.activeTab.layers);
    for (const el of deps.activeTab.elements) if (el.locked === true) locked.add(el.id);
    const unlocked = (set: ReadonlySet<string>) =>
      locked.size === 0 ? set : new Set([...set].filter((id) => !locked.has(id)));
    // What a drag-move carries, a nudge carries too (useBoxedDragHandlers): a frame what it holds
    // (`containerContents`), and a host its badges and step numbers (docs/specs/009-elements/badge.md).
    const els = deps.activeTab.elements;
    const ids = unlocked(withAttached(els, containerContents(els, unlocked(picked))));
    if (ids.size === 0) return;
    // The first press of a burst checkpoints, so undo returns to the pre-nudge state; the rest only tick.
    // Telemetry (docs/specs/017-telemetry/telemetry.md): one event per burst, not per press.
    // `type` is a preset, never user content.
    if (openBurst('nudge')) track('Element', 'Changed', 'Nudge');
    const movedBoxedIds = new Set(
      deps.activeTab.elements.filter((el) => ids.has(el.id) && isBoxed(el)).map((el) => el.id),
    );
    deps.tick((els) => {
      const moved = els.map((el) => {
        if (!ids.has(el.id)) return el;
        if (isBoxed(el)) return { ...el, x: el.x + dx, y: el.y + dy };
        if (el.type === 'arrow') {
          const from =
            el.from.kind === 'free'
              ? { ...el.from, x: el.from.x + dx, y: el.from.y + dy }
              : el.from;
          const to = el.to.kind === 'free' ? { ...el.to, x: el.to.x + dx, y: el.to.y + dy } : el.to;
          return { ...el, from, to };
        }
        return el;
      });
      return deps.autoRebindArrowsRef.current
        ? rebindArrowAnchorsAfterMove(moved, movedBoxedIds)
        : moved;
    });
  };
}

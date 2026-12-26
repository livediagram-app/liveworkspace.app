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
//   - Boxed elements shift `x`/`y`. A stored arrow never moves
//     (docs/specs/002-project-scope/not-in-livehuddle.md "The element engine").
//   - Suppressed in view-role sessions; the consumer also gates on
//     "is there a typing target focused" upstream.

import type { Selection } from '@liveworkspace/workbench/lib/selection-store';
import { useBurstCheckpoint } from '@liveworkspace/workbench/hooks/canvas/useBurstCheckpoint';
import {
  isBoxed,
  withAttachedDoors,
  withCarriedContents,
  type Element,
  type Tab,
} from '@livehuddle/document';
import { track } from '@/lib/telemetry';
import { keepInRooms } from '@/lib/space-3d/room-clamp';

type NudgeDeps = {
  isReadOnly: boolean;
  // Read on each press (docs/specs/008-canvas/blueprints/selection-store.md).
  readSelection: () => Selection;
  activeTab: Tab;
  // History coalescing helpers from useDocumentHistory: the first
  // press of a burst takes a checkpoint, subsequent presses tick.
  markCheckpoint: () => void;
  tick: (mapElements: (els: Element[]) => Element[]) => void;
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
    const ids = picked;
    // The first press of a burst checkpoints, so undo returns to the pre-nudge state; the rest only tick.
    // Telemetry (docs/specs/017-telemetry/telemetry.md): one event per burst, not per press.
    // `type` is a preset, never user content.
    if (openBurst('nudge')) track('Element', 'Changed', 'Nudge');
    deps.tick((els) => {
      // A nudged room carries the Doors and Windows on its walls, and what is in it, as a drag does
      // (docs/specs/009-elements/room-builder.md "It rides its room", office.md "A Room carries what is in it").
      const moving = withCarriedContents(els, withAttachedDoors(els, ids)).ids;
      const moved = els.map((el) =>
        moving.has(el.id) && isBoxed(el) ? { ...el, x: el.x + dx, y: el.y + dy } : el,
      );
      // Furniture nudged into a room's wall stops flush with it (docs/specs/009-elements/office.md "Furniture stays
      // inside its room"); what a nudged room carries moves with it, so only the picked pieces are kept in.
      return keepInRooms(moved, ids);
    });
  };
}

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
//   - On an event-storming board, up / down move a selection holding a
//     workshop note a whole LANE per press (laneAwareStep below).
//   - Suppressed in view-role sessions; the consumer also gates on
//     "is there a typing target focused" upstream.

import type { Selection } from '@liveworkspace/workbench/lib/selection-store';
import type { RefObject } from 'react';
import { useBurstCheckpoint } from '@liveworkspace/workbench/hooks/canvas/useBurstCheckpoint';
import {
  containerContents,
  isBoxed,
  isEventStormingNote,
  laneStepTop,
  lockedLayerElementIds,
  rebindArrowAnchorsAfterMove,
  withAttached,
  withMindSubtrees,
  type Element,
  type Tab,
} from '@livediagram/document';
import { track } from '@/lib/telemetry';

type NudgeDeps = {
  isReadOnly: boolean;
  // Read on each press (docs/specs/008-canvas/blueprints/selection-store.md).
  readSelection: () => Selection;
  activeTab: Tab;
  // An event-storming board: up / down move a workshop note a whole lane
  // (docs/specs/021-event-storming/event-storming.md "Always on a lane").
  laneBoard: boolean;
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

  return (pressDx, pressDy) => {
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
    // whether it is selected alone or swept up by Select All. So does one on a locked layer
    // (docs/specs/006-document/layers.md), a container nudged over it included.
    const locked = lockedLayerElementIds(deps.activeTab.elements, deps.activeTab.layers);
    for (const el of deps.activeTab.elements) if (el.locked === true) locked.add(el.id);
    // What a drag-move carries, a nudge carries too (useBoxedDragHandlers): a frame, lane or boundary
    // what it holds (docs/specs/009-elements/boundary.md), a mind node its subtree, and a host its
    // badges and step numbers (docs/specs/009-elements/badge.md).
    const els = deps.activeTab.elements;
    // A locked container stays put, and so does what it holds.
    const unlockedPicked =
      locked.size > 0 ? new Set([...picked].filter((id) => !locked.has(id))) : picked;
    const carried = withAttached(
      els,
      withMindSubtrees(els, containerContents(els, unlockedPicked)),
    );
    const ids = locked.size > 0 ? new Set([...carried].filter((id) => !locked.has(id))) : carried;
    if (ids.size === 0) return;
    // The lane step reads the selection itself, not what it carries: a frame nudged on a board is no note.
    const { dx, dy } = laneAwareStep(
      { ...deps, selectedId },
      new Set([...picked].filter((id) => ids.has(id))),
      pressDx,
      pressDy,
    );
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

// Up / down on an event-storming board move a selection holding a workshop
// note by that note's step to the next lane on that side, every member by the
// same delta, so the notes stay on their lanes. The anchor is the single
// selection when it is a workshop note, else the first one in document order.
function laneAwareStep(
  deps: Pick<NudgeDeps, 'laneBoard' | 'activeTab'> & { selectedId: string | null },
  ids: ReadonlySet<string>,
  dx: number,
  dy: number,
): { dx: number; dy: number } {
  if (!deps.laneBoard || dy === 0) return { dx, dy };
  const els = deps.activeTab.elements;
  const single = deps.selectedId ? els.find((el) => el.id === deps.selectedId) : undefined;
  const anchor =
    single && ids.has(single.id) && isEventStormingNote(single)
      ? single
      : els.find((el) => ids.has(el.id) && isEventStormingNote(el));
  if (!anchor || !isBoxed(anchor)) return { dx, dy };
  return { dx: 0, dy: laneStepTop(anchor, dy < 0 ? -1 : 1) - anchor.y };
}

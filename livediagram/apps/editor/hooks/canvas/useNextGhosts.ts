'use client';

// The next-item ghosts of the selected element (docs/specs/008-canvas/next-item-ghosts.md). Read by the grips layer,
// which draws them, and by the selection toolbar, which keeps clear of them: the slots are planned once per element
// list and selection (lib/ghost-slots.ts, which both share) and placed per zoom.

import { useDeferredValue, useMemo } from 'react';
import type { Element } from '@livediagram/document';
import { useSelectionOf } from '@liveworkspace/workbench/hooks/canvas/useSelectionStore';
import { useCoarsePointer } from '@liveworkspace/workbench/hooks/ui/useCoarsePointer';
import { selectionMoving, useCanvasGesture } from '@liveworkspace/workbench/lib/canvas-gesture';
import type { Selection } from '@liveworkspace/workbench/lib/selection-store';
import type { CanvasProps } from '@/components/canvas/Canvas.types';
import type { CanvasSelectionInput } from '@/hooks/canvas/useCanvasSelectionView';
import { elementsInertTool } from '@/lib/canvas-chrome';
import { sharedGhostSlots } from '@/lib/ghost-slots';
import { GHOST_TOUCH_PX, ghostsShown, placeGhosts, type NextGhost } from '@/lib/next-ghosts';

/** What the canvas says about who may add: the session's own adds, a Participant, the inert layers, and the tool in
 *  hand (Spotlight, Laser, the Magnifier and Isometric leave every element inert, ghosts too). */
export type GhostSession = Pick<CanvasProps, 'ghosts' | 'participantPalette' | 'layerInertIds'> &
  Partial<Pick<CanvasProps, 'canvasTool'>>;

const NO_GHOSTS: NextGhost[] = [];
const selectedOf = (s: Selection) => s.selectedId;
const multiCountOf = (s: Selection) => s.multiSelectedIds.size;

export function useNextGhosts(
  input: CanvasSelectionInput,
  elements: Element[],
  session: GhostSession,
  zoom: number,
): NextGhost[] {
  const selectedId = useSelectionOf(selectedOf);
  const multiSelectedCount = useSelectionOf(multiCountOf);
  const moving = selectionMoving(useCanvasGesture());
  const coarse = useCoarsePointer();
  const { ghosts, participantPalette, layerInertIds, canvasTool } = session;
  const selected = selectedId ? (elements.find((e) => e.id === selectedId) ?? null) : null;
  const shown =
    !!ghosts &&
    !(canvasTool && elementsInertTool(canvasTool)) &&
    ghostsShown({
      selected,
      multiSelectedCount,
      readOnly: input.readOnly,
      participant: participantPalette === true,
      tabLocked: input.tabLocked,
      isPaintMode: input.isPaintMode,
      elementMenuOpen: input.elementMenuOpen === true,
      esBoard: input.esBoard === true,
      inert: !!selectedId && layerInertIds.has(selectedId),
      moving,
      can: ghosts.can,
    });
  // Planned in a deferred render: the selection paints first, and a big map's planner (about 6 ms at 300 nodes,
  // 70 ms at 1,000) runs after it rather than inside the press. While the deferred values lag behind the
  // selection there are no ghosts, never another item's.
  const deferredElements = useDeferredValue(elements);
  const deferredId = useDeferredValue(selectedId);
  const slots =
    shown && selectedId && deferredId === selectedId
      ? sharedGhostSlots(deferredElements, selectedId, layerInertIds)
      : null;
  const hitPx = coarse ? GHOST_TOUCH_PX : 0;
  return useMemo(() => (slots ? placeGhosts(slots, zoom, hitPx) : NO_GHOSTS), [slots, zoom, hitPx]);
}

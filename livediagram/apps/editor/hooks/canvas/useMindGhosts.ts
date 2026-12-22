'use client';

// The ghost child and sibling of the selected mind node (docs/specs/009-elements/mind-node.md "Ghost child
// and sibling"; blueprint "Ghosts"). Read by the grips layer, which draws them, and by the selection
// toolbar, which keeps clear of them: the slots are planned once per element list and node (a WeakMap
// both share) and placed per zoom.

import { useDeferredValue, useMemo } from 'react';
import type { Element } from '@livediagram/document';
import { useSelectionOf } from '@liveworkspace/workbench/hooks/canvas/useSelectionStore';
import { useCoarsePointer } from '@liveworkspace/workbench/hooks/ui/useCoarsePointer';
import { selectionMoving, useCanvasGesture } from '@liveworkspace/workbench/lib/canvas-gesture';
import type { Selection } from '@liveworkspace/workbench/lib/selection-store';
import type { CanvasProps } from '@/components/canvas/Canvas.types';
import type { CanvasSelectionInput } from '@/hooks/canvas/useCanvasSelectionView';
import { elementsInertTool } from '@/lib/canvas-chrome';
import {
  MIND_GHOST_TOUCH_PX,
  mindGhostSlots,
  mindGhostsShown,
  placeMindGhosts,
  type MindGhost,
  type MindGhostSlots,
} from '@/lib/mind-ghosts';

/** What the canvas says about who may grow: the session's grower, a Participant, the inert layers, and the
 *  tool in hand (Spotlight, Laser, the Magnifier and Isometric leave every element inert, ghosts too). */
export type MindGhostGrowth = Pick<
  CanvasProps,
  'canGrowMindNode' | 'participantPalette' | 'layerInertIds'
> &
  Partial<Pick<CanvasProps, 'canvasTool'>>;

const NO_GHOSTS: MindGhost[] = [];
const selectedOf = (s: Selection) => s.selectedId;
const multiCountOf = (s: Selection) => s.multiSelectedIds.size;

// The last slots planned over each list: the grips layer and the toolbar ask for the same node of the
// same list in one frame, and the planner is the expensive part (blueprint "Performance and limits").
const planned = new WeakMap<readonly Element[], { nodeId: string; slots: MindGhostSlots | null }>();

export function sharedMindGhostSlots(elements: Element[], nodeId: string): MindGhostSlots | null {
  const last = planned.get(elements);
  if (last && last.nodeId === nodeId) return last.slots;
  const slots = mindGhostSlots(elements, nodeId);
  planned.set(elements, { nodeId, slots });
  return slots;
}

export function useMindGhosts(
  input: CanvasSelectionInput,
  elements: Element[],
  growth: MindGhostGrowth,
  zoom: number,
): MindGhost[] {
  const selectedId = useSelectionOf(selectedOf);
  const multiSelectedCount = useSelectionOf(multiCountOf);
  const moving = selectionMoving(useCanvasGesture());
  const coarse = useCoarsePointer();
  const { canGrowMindNode, participantPalette, layerInertIds, canvasTool } = growth;
  const selected = selectedId ? (elements.find((e) => e.id === selectedId) ?? null) : null;
  const shown =
    !!canGrowMindNode &&
    !(canvasTool && elementsInertTool(canvasTool)) &&
    mindGhostsShown({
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
      canGrow: canGrowMindNode,
    });
  // Planned in a deferred render (blueprint "Performance and limits"): the selection paints first, and a
  // big map's planner (about 6 ms at 300 nodes, 70 ms at 1,000) runs after it rather than inside the press.
  // While the deferred values lag behind the selection there are no ghosts, never another node's.
  const deferredElements = useDeferredValue(elements);
  const deferredId = useDeferredValue(selectedId);
  const slots =
    shown && selectedId && deferredId === selectedId
      ? sharedMindGhostSlots(deferredElements, selectedId)
      : null;
  const hitPx = coarse ? MIND_GHOST_TOUCH_PX : 0;
  return useMemo(
    () => (slots ? placeMindGhosts(slots, zoom, hitPx) : NO_GHOSTS),
    [slots, zoom, hitPx],
  );
}

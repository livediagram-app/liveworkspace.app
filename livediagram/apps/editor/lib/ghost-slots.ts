// Every diagram type with next-item ghosts (docs/specs/008-canvas/next-item-ghosts.md "Which diagrams have them"). A type
// joins by a line here: the look, the fade, the placement and the tap are shared.

import { isConceptShape, isFlowchartStep, isMindNode, type Element } from '@livediagram/document';
import { conceptGhostSlots } from '@/lib/concept-ghosts';
import { flowchartGhostSlots } from '@/lib/flowchart-ghosts';
import { mindGhostSlots } from '@/lib/mind-ghosts';
import type { GhostSlots } from '@/lib/next-ghosts';

type GhostKind = 'mind' | 'flowchart' | 'row';

const SLOTS: Record<
  GhostKind,
  (elements: Element[], id: string, inert: ReadonlySet<string>) => GhostSlots | null
> = {
  mind: mindGhostSlots,
  flowchart: flowchartGhostSlots,
  row: conceptGhostSlots,
};

/** The kind of diagram `el` belongs to, of those with ghosts; null for any other element. */
export function ghostKindOf(el: Element): GhostKind | null {
  if (el.type !== 'shape') return null;
  if (isConceptShape(el.shape)) return 'row';
  if (isMindNode(el)) return 'mind';
  return isFlowchartStep(el) ? 'flowchart' : null;
}

// The last slots planned over each list: the grips layer and the toolbar ask for the same item of the same list in
// one frame, and the planner is the expensive part.
const planned = new WeakMap<
  readonly Element[],
  { nodeId: string; inert: ReadonlySet<string>; slots: GhostSlots | null }
>();

/** The slots of `nodeId`'s ghosts, planned once per element list, item and set of inert ids. */
export function sharedGhostSlots(
  elements: Element[],
  nodeId: string,
  inert: ReadonlySet<string>,
): GhostSlots | null {
  const last = planned.get(elements);
  if (last && last.nodeId === nodeId && last.inert === inert) return last.slots;
  const el = elements.find((e) => e.id === nodeId);
  const kind = el ? ghostKindOf(el) : null;
  const slots = kind ? SLOTS[kind](elements, nodeId, inert) : null;
  planned.set(elements, { nodeId, inert, slots });
  return slots;
}

// What a tap on a next-item ghost calls (docs/specs/008-canvas/next-item-ghosts.md "Adding"): the growth its diagram
// already has from the keyboard or the "+", never a second one, so an add is that growth's one commit.

import type { Element, FlowchartGrowth, FlowchartStepType, Rect } from '@livediagram/document';
import { requestConceptRowEdit } from '@liveworkspace/workbench/lib/concept-row-edit';
import { conceptGrowth } from '@/lib/concept-ghosts';
import { ghostKindOf } from '@/lib/ghost-slots';
import type { NextGhost } from '@/lib/next-ghosts';

export type GhostActions = {
  /** Whether this session may add from `el`, an element of a diagram that has ghosts. */
  can: (el: Element) => boolean;
  /** Add what `ghost` offers from `id`; `edit` opens the new item's label (a tap on a touch screen). */
  add: (id: string, ghost: NextGhost, opts: { edit: boolean }) => void;
};

/** How a flowchart growth from a ghost differs from Tab's: the exit it takes, and its label opened on a touch. */
export type FlowchartGrowOptions = { exit?: 'Yes' | 'No'; edit?: boolean };

export function ghostActions(deps: {
  elements: () => readonly Element[];
  /** An Editor's session: a Participant grows maps and flowcharts, not a graphic's rows. */
  readOnly: boolean;
  /** Mind nodes and flowchart steps alike (growth-routing.ts). */
  canGrow: (id: string) => boolean;
  growMindNode: (id: string, kind: 'child' | 'sibling', opts?: { edit?: boolean }) => void;
  growFlowchartStep: (
    id: string,
    kind: FlowchartGrowth,
    type?: FlowchartStepType,
    opts?: FlowchartGrowOptions,
  ) => void;
  appendRow: (id: string, opts?: { grow?: boolean }) => void;
  scrollIntoView: (x: number, y: number, w: number, h: number) => void;
}): GhostActions {
  const reveal = (r: Rect) => deps.scrollIntoView(r.x, r.y, r.width, r.height);
  return {
    can: (el) => {
      const kind = ghostKindOf(el);
      if (kind === 'row') return !deps.readOnly;
      return kind !== null && deps.canGrow(el.id);
    },
    add: (id, ghost, { edit }) => {
      const { action } = ghost;
      if (action.type === 'mind') return deps.growMindNode(id, action.kind, { edit });
      if (action.type === 'flowchart')
        return deps.growFlowchartStep(id, 'next', action.step, { exit: action.exit, edit });
      const el = deps.elements().find((e) => e.id === id);
      if (el?.type !== 'shape') return;
      // A whole ghost is drawn where the graphic grows to; a chip says there is no room, so the row fits inside.
      const grow = ghost.form === 'node';
      requestConceptRowEdit(id, el.conceptRows?.length ?? 0);
      const growth = grow ? conceptGrowth(el) : null;
      deps.appendRow(id, { grow });
      if (!growth) return;
      // The new row, and as much again where its next ghost shows.
      const { x, y, width, height } = growth.rect;
      if (growth.side === 'below') reveal({ x, y, width, height: height * 2 });
      else if (growth.side === 'right') reveal({ x, y, width: width * 2, height });
      else reveal(growth.rect);
    },
  };
}

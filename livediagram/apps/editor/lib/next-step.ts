// Next Step (docs/specs/008-canvas/canvas-and-palette.md "Next Step"): from a selected shape or sticky note, a copy of
// it on one side joined to it by an arrow. Pure: which elements take one, which way the flow runs, and the copy and
// arrow to commit. The hook (hooks/canvas/useNextStep.ts) owns the commit, the selection and the telemetry.
import {
  isBoxed,
  isChipShape,
  isConceptShape,
  isContainerKind,
  isEntity,
  freshCopyFields,
  isFlowchartStep,
  isMindNode,
  isSankeyShape,
  isWebComponentShape,
  opensInlineLabelEditor,
  type Anchor,
  type ArrowElement,
  type BoxedElement,
  type Element,
} from '@livediagram/document';
import { quickAddPlacement } from '@liveworkspace/workbench/lib/quick-add-placement';
import type { QuickConnectDirection } from '@/lib/canvas';

// The least gap between a step and the next, so the arrow between them reads as an arrow: the quick-add default of
// 40 px left it a stub (Work Tracker 1640).
export const NEXT_STEP_MIN_GAP = 80;

// The source's anchor on each side, and the new step's anchor facing it.
const FROM_ANCHOR: Record<QuickConnectDirection, Anchor> = {
  right: 'e',
  below: 's',
  left: 'w',
  above: 'n',
};
const TO_ANCHOR: Record<QuickConnectDirection, Anchor> = {
  right: 'w',
  below: 'n',
  left: 'e',
  above: 's',
};

export type NextStepSource = BoxedElement & { type: 'shape' | 'sticky' };

// Whether `el` takes a next step: a shape that carries a label, or a sticky note. Everything with a growth of its own
// (a mind node, an org chart person, a flowchart step, an entity) or a ring of its own (a table, a concept graphic, a
// Sankey), and every element that is not a node of a flow (text, an image, an icon, a sticker, a frame or other
// container, a chip, a data or web component), keeps what it had.
export function takesNextStep(el: Element | undefined | null): el is NextStepSource {
  if (!el || !isBoxed(el)) return false;
  if (el.type === 'sticky') return true;
  if (el.type !== 'shape') return false;
  const kind = el.shape;
  return (
    opensInlineLabelEditor(kind) &&
    kind !== 'icon' &&
    !isConceptShape(kind) &&
    !isSankeyShape(kind) &&
    !isContainerKind(kind) &&
    !isChipShape(kind) &&
    !isWebComponentShape(kind) &&
    !isMindNode(el) &&
    !isFlowchartStep(el) &&
    !isEntity(el)
  );
}

const centre = (el: BoxedElement) => ({ x: el.x + el.width / 2, y: el.y + el.height / 2 });

// Which way the flow runs at `source`: along the arrow that leads into it (from its source's centre to this one's, by
// the larger axis), or to the right when nothing leads in. The newest such arrow wins, so a step added last sets it.
export function flowDirection(
  elements: readonly Element[],
  source: BoxedElement,
): QuickConnectDirection {
  for (let i = elements.length - 1; i >= 0; i--) {
    const a = elements[i]!;
    if (a.type !== 'arrow' || a.to.kind !== 'pinned' || a.to.elementId !== source.id) continue;
    if (a.from.kind !== 'pinned') continue;
    const fromId = a.from.elementId;
    const from = elements.find((e) => e.id === fromId);
    if (!from || !isBoxed(from) || from.id === source.id) continue;
    const s = centre(from);
    const t = centre(source);
    const dx = t.x - s.x;
    const dy = t.y - s.y;
    if (dx === 0 && dy === 0) continue;
    if (Math.abs(dx) >= Math.abs(dy)) return dx > 0 ? 'right' : 'left';
    return dy > 0 ? 'below' : 'above';
  }
  return 'right';
}

// The new step and its arrow. The step is the source's copy (kind, size, style, layer) with no label and no lock, so
// its editor opens ready for a name; the arrow runs from the source's anchor on that side to the step's facing one.
export function planNextStep(
  elements: readonly Element[],
  source: NextStepSource,
  direction: QuickConnectDirection,
  ids: { step: string; arrow: string },
): { step: NextStepSource; arrow: ArrowElement } {
  const { dx, dy } = quickAddPlacement({
    elements: elements as Element[],
    ids: new Set([source.id]),
    baseBounds: { x: source.x, y: source.y, width: source.width, height: source.height },
    direction,
    minGap: NEXT_STEP_MIN_GAP,
  });
  const { label: _label, richText: _richText, locked: _locked, ...rest } = source;
  const step = {
    ...rest,
    ...freshCopyFields(source),
    id: ids.step,
    // An empty label, not none: the editor that opens on it commits `label: ''`, and a step with no label field
    // would make that a change of its own, so the first undo after Escape took nothing visible back.
    label: '',
    x: source.x + dx,
    y: source.y + dy,
  } as NextStepSource;
  const arrow: ArrowElement = {
    id: ids.arrow,
    type: 'arrow',
    from: { kind: 'pinned', elementId: source.id, anchor: FROM_ANCHOR[direction] },
    to: { kind: 'pinned', elementId: step.id, anchor: TO_ANCHOR[direction] },
  };
  return { step, arrow };
}

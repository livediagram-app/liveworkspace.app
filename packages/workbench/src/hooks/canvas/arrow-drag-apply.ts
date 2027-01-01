// Applies one pointer-move tick of an ARROW-handle drag (docs/specs/008-canvas/canvas-and-palette.md, docs/specs/008-canvas/arrow-to-arrow.md).
//
// The arrow drag kinds, curve, elbow, label, bend, scale, translate, endpoint,
// are siblings: each takes the gesture's canvas-space delta, asks a
// `resolve*` helper for the new geometry, and writes it back through a
// single element mapper. Their bodies lived inline in `useEditorDrag`'s
// pointer-move listener, five branches deep inside a ~700-line effect,
// where the only thing separating arrow geometry from boxed move/resize
// bookkeeping was a `return`.
//
// Extracted so the arrow half of a move tick reads on its own. This is a
// behavioural no-op: the branch order, the guide gating (curve/elbow gate
// `scheduleGuides` on the alignment-guides preference themselves; endpoint
// hands the preference to its resolver and schedules whatever comes back),
// and endpoint-as-fall-through are all preserved exactly.
//
// Not a hook: no React state, no listeners, just the delta in, a mapper
// out through the caller's `tick`. Its callers own the checkpoint/log
// semantics that `tick` carries, and the once-per-gesture guard behind
// `onArrowConnected`.

import {
  applyArrowBend,
  otherArrowBends,
  type BendPlan,
} from '@liveworkspace/element-model/arrow-bend';
import { scaleFreeArrow } from '@liveworkspace/element-model/arrow-scale';
import type { ArrowElement, Element, Endpoint } from '@liveworkspace/element-model/element';
import type {
  AlignmentGuide,
  DistributionGuide,
} from '@liveworkspace/element-model/geometry-guides';
import { snapArrowPoint } from '@liveworkspace/element-model/geometry-snapping';
import { ALIGN_SNAP_THRESHOLD, type ArrowEnd, type SnapTarget } from '../../lib/canvas-snap';
import { resolveArrowControlFrame, resolveArrowLabelFrame } from './arrow-control-resolve';
import type { ArrowDragState } from './arrow-drag-state';
import { repinnedArrow } from './arrow-repin';

/** One frame of a dragged end: where the pointer is, and what it may snap to. */
export type EndpointDragFrame<E> = {
  cursor: { x: number; y: number };
  elements: E[];
  arrowId: string;
  end: ArrowEnd;
  noSnap: boolean;
  guidesOn: boolean;
};

/** Where that end goes. */
export type EndpointDragResult = {
  endpoint: Endpoint;
  guides: AlignmentGuide[];
  snapTargets: SnapTarget[];
  arrowConnected: boolean;
};

export type ArrowDragMoveArgs<E extends Element> = {
  // `boxed` is handled before this module is reached, so the caller has already narrowed it away.
  drag: ArrowDragState;
  // Canvas-space delta since the gesture started (screen pixels already
  // divided by the live zoom).
  dx: number;
  dy: number;
  // Cmd / Ctrl held: place freely, skipping the endpoint snap ladder.
  noSnap: boolean;
  // Shift held: a frame scale keeps the arrow's proportions.
  shiftHeld: boolean;
  // Mutable rather than readonly to match the `resolve*` helpers' existing
  // signatures; nothing here writes to it.
  elements: E[];
  // The alignment-guides preference (docs/specs/008-canvas/snap-override.md). Off means no guide lines.
  guidesOn: boolean;
  // The product's own snap ladder for an end (element anchor, arrow line, angle lock and alignment, with what only
  // it has: pages an end stays on, an entity's fields).
  resolveEndpoint: (frame: EndpointDragFrame<E>) => EndpointDragResult;
  tick: (mapper: (els: E[]) => E[]) => void;
  scheduleGuides: (align: AlignmentGuide[], dist?: DistributionGuide[]) => void;
  scheduleSnapTargets: (targets: SnapTarget[]) => void;
  // Fired when an endpoint lands on another arrow. The caller guards this
  // to once per gesture, it's a telemetry event, not a per-tick signal.
  onArrowConnected: () => void;
};

// The elements with one arrow's fields changed, every other element as it was.
const withArrow = <E extends Element>(
  els: E[],
  arrowId: string,
  change: (arrow: ArrowElement) => ArrowElement,
): E[] =>
  // The change keeps the arrow's own fields, so it is still the product's arrow.
  els.map((el) => (el.id === arrowId && el.type === 'arrow' ? (change(el) as E) : el));

export function applyArrowDragMove<E extends Element>(args: ArrowDragMoveArgs<E>): void {
  const {
    drag,
    dx,
    dy,
    noSnap,
    shiftHeld,
    elements,
    guidesOn,
    tick,
    scheduleGuides,
    scheduleSnapTargets,
    onArrowConnected,
    resolveEndpoint,
  } = args;

  if (drag.kind === 'arrow-curve') {
    // Snap + offset math live in resolveArrowControlFrame; the base
    // is the chord midpoint captured at gesture start.
    const pointIndex = drag.pointIndex;
    const { offsetDx, offsetDy, guides } = resolveArrowControlFrame({
      els: elements,
      arrowId: drag.arrowId,
      baseX: drag.startMidX,
      baseY: drag.startMidY,
      grabDx: drag.grabDx,
      grabDy: drag.grabDy,
      dx,
      dy,
      pointIndex,
      noSnap,
    });
    scheduleGuides(guidesOn ? guides : []);
    tick((els) =>
      withArrow(els, drag.arrowId, (el) => {
        // Multi-bend: write the dragged control point's slot; otherwise
        // the legacy single bow.
        if (pointIndex != null && el.curvePoints) {
          const next = el.curvePoints.slice();
          if (!next[pointIndex]) return el;
          next[pointIndex] = { dx: offsetDx, dy: offsetDy };
          return { ...el, curvePoints: next };
        }
        return { ...el, curveOffset: { dx: offsetDx, dy: offsetDy } };
      }),
    );
    return;
  }

  if (drag.kind === 'arrow-elbow') {
    // Same shape as arrow-curve, but based at the auto-elbow
    // position captured at gesture start.
    const { offsetDx, offsetDy, guides } = resolveArrowControlFrame({
      els: elements,
      arrowId: drag.arrowId,
      baseX: drag.startBaseX,
      baseY: drag.startBaseY,
      grabDx: drag.grabDx,
      grabDy: drag.grabDy,
      dx,
      dy,
      pointIndex: null,
      noSnap,
    });
    scheduleGuides(guidesOn ? guides : []);
    tick((els) =>
      withArrow(els, drag.arrowId, (el) => ({
        ...el,
        elbowOffset: { dx: offsetDx, dy: offsetDy },
      })),
    );
    return;
  }

  if (drag.kind === 'arrow-label') {
    // Projection lives in resolveArrowLabelFrame; null = arrow gone.
    const labelOffset = resolveArrowLabelFrame({
      els: elements,
      arrowId: drag.arrowId,
      startAnchorX: drag.startAnchorX,
      startAnchorY: drag.startAnchorY,
      dx,
      dy,
    });
    if (!labelOffset) return;
    tick((els) => withArrow(els, drag.arrowId, (el) => ({ ...el, labelOffset })));
    return;
  }

  if (drag.kind === 'arrow-bend') {
    // The plan was made at the press; this applies it to the total delta. An angled segment
    // slid sideways snaps that sideways position to other arrows' bends and to element edges and
    // centres (arrow-bending.md "Bends line up").
    const { delta, guides } =
      drag.plan.kind === 'slide' && !noSnap
        ? snapSlidSegment(drag.plan, { x: dx, y: dy }, drag.arrowId, elements)
        : { delta: { x: dx, y: dy }, guides: [] };
    if (drag.plan.kind === 'slide') scheduleGuides(guidesOn ? guides : []);
    const patch = applyArrowBend(drag.plan, delta);
    tick((els) => withArrow(els, drag.arrowId, (el) => ({ ...el, ...patch })));
    return;
  }

  if (drag.kind === 'arrow-scale') {
    const patch = scaleFreeArrow(drag.start, drag.box, drag.handle, { x: dx, y: dy }, shiftHeld);
    tick((els) => withArrow(els, drag.arrowId, (el) => ({ ...el, ...patch })));
    return;
  }

  if (drag.kind === 'arrow-translate') {
    // Shift both free endpoints by the same canvas delta from
    // their captured start positions. No anchor / angle snap:
    // the user explicitly chose a fully-floating arrow.
    tick((els) =>
      withArrow(els, drag.arrowId, (el) => ({
        ...el,
        from: { kind: 'free', x: drag.startFromX + dx, y: drag.startFromY + dy },
        to: { kind: 'free', x: drag.startToX + dx, y: drag.startToY + dy },
      })),
    );
    return;
  }

  // arrow-endpoint: the snap ladder (element anchor > arrow line >
  // angle lock + alignment) lives in the product's resolver; this
  // handler just feeds it the frame and applies the result.
  const cursor = { x: drag.startCanvasX + dx, y: drag.startCanvasY + dy };
  const { endpoint, guides, snapTargets, arrowConnected } = resolveEndpoint({
    cursor,
    elements,
    arrowId: drag.arrowId,
    end: drag.end,
    noSnap,
    guidesOn,
  });
  scheduleSnapTargets(snapTargets);
  scheduleGuides(guides);
  if (arrowConnected) onArrowConnected();
  tick((els) => withArrow(els, drag.arrowId, (el) => repinnedArrow(el, drag.end, endpoint)));
}

// A slid angled segment (an `arrow-bend` slide plan) snapped sideways: its midpoint after the
// delta is snapped against other arrows' bends and element edges / centres, and only the sideways
// part of the snap is kept (the segment does not move along itself). Its guides are the sideways
// axis's only: a horizontal segment lines up on a y, a vertical one on an x.
function snapSlidSegment(
  plan: Extract<BendPlan, { kind: 'slide' }>,
  delta: { x: number; y: number },
  arrowId: string,
  elements: Element[],
): { delta: { x: number; y: number }; guides: AlignmentGuide[] } {
  const a = plan.route[plan.segment]!;
  const b = plan.route[plan.segment + 1]!;
  const mid = { x: (a.x + b.x) / 2 + delta.x, y: (a.y + b.y) / 2 + delta.y };
  const arrow = elements.find((el) => el.id === arrowId);
  const exclude = new Set<string>();
  if (arrow?.type === 'arrow') {
    if (arrow.from.kind === 'pinned') exclude.add(arrow.from.elementId);
    if (arrow.to.kind === 'pinned') exclude.add(arrow.to.elementId);
  }
  const { point, guides } = snapArrowPoint(
    mid,
    otherArrowBends(arrowId, elements),
    elements,
    ALIGN_SNAP_THRESHOLD,
    exclude,
  );
  // The sideways axis: across a horizontal segment it is y, across a vertical one x.
  const horizontal = Math.abs(plan.dir.x) >= Math.abs(plan.dir.y);
  return {
    delta: horizontal
      ? { x: delta.x, y: delta.y + (point.y - mid.y) }
      : { x: delta.x + (point.x - mid.x), y: delta.y },
    guides: guides.filter((g) => g.axis === (horizontal ? 'y' : 'x')),
  };
}

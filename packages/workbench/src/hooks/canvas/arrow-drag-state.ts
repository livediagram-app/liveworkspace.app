// The arrow half of every editor's drag state (each lib/canvas's DragState adds its boxed half): what a press on an
// arrow's line, end, handle or label captured, for the move ticks (arrow-drag-apply) to work from.
import type { BendPlan } from '@liveworkspace/element-model/arrow-bend';
import type { FrameHandle } from '@liveworkspace/element-model/arrow-scale';
import type { Anchor, ArrowElement } from '@liveworkspace/element-model/element';
import type { ArrowEnd } from '../../lib/canvas-snap';

/** `A` is the product's own arrow. */
export type ArrowDragState<A extends ArrowElement = ArrowElement> =
  | {
      kind: 'arrow-endpoint';
      arrowId: string;
      end: ArrowEnd;
      startClientX: number;
      startClientY: number;
      startCanvasX: number;
      startCanvasY: number;
      // Quick-connect "click to place": the gesture started from a click
      // (not a press-drag). `clickToPlace` means we're still waiting on the
      // first pointer-up to decide, a real drag commits as usual, a plain
      // click flips to `following`, where the endpoint trails the cursor and
      // the NEXT click places it. Absent for normal anchor drags.
      clickToPlace?: boolean;
      following?: boolean;
      // Where the pointer actually went DOWN, for the click-vs-drag test.
      // Distinct from startClient* in click-to-place mode, where startClient
      // is anchored to the element's anchor (not the far-out ring button).
      pressClientX?: number;
      pressClientY?: number;
      // Touch quick-connect (docs/specs/008-canvas/canvas-and-palette.md). A finger can't drag the + ring the way
      // a mouse can, so the touch gesture enters a REAL drag (drag to a target
      // and it connects) but a plain tap has to mean something too. This
      // carries the source anchor so the pointer-up can attach the far end to
      // whatever sits on that side, falling back to a short free stub.
      tapPlace?: { anchor: Anchor; sourceId: string; placeOutPx: number };
      // True when the user is repositioning an EXISTING arrow's endpoint,
      // as opposed to drawing a new arrow (which alone gets the draw-time
      // collision curve and the modifier hint).
      reposition?: boolean;
    }
  | {
      // Bending an arrow by dragging its line (docs/specs/008-canvas/arrow-bending.md): the plan is made
      // once at the press, each move applies it to the total delta.
      kind: 'arrow-bend';
      arrowId: string;
      startClientX: number;
      startClientY: number;
      plan: BendPlan;
    }
  | {
      // Scaling a free arrow from its frame handles (docs/specs/008-canvas/arrow-bending.md): the
      // opposite side stays put; start snapshot + total delta each move.
      kind: 'arrow-scale';
      arrowId: string;
      handle: FrameHandle;
      startClientX: number;
      startClientY: number;
      box: { x: number; y: number; width: number; height: number };
      start: A;
    }
  | {
      // Whole-arrow translation. Only fires for arrows with both
      // endpoints `kind: 'free'` (pinned endpoints stay anchored to
      // their elements, so there's nothing to drag).
      kind: 'arrow-translate';
      arrowId: string;
      startClientX: number;
      startClientY: number;
      startFromX: number;
      startFromY: number;
      startToX: number;
      startToY: number;
    }
  | {
      // Curve-handle drag: the user grabbed the small handle that
      // sits on a curved arrow's quadratic Bezier control point and
      // is moving it. We capture the chord midpoint + the existing
      // offset at gesture start so the on-move handler can compute
      // a fresh offset from the current pointer position regardless
      // of where the user originally grabbed.
      kind: 'arrow-curve';
      arrowId: string;
      startClientX: number;
      startClientY: number;
      // Chord midpoint at the start of the drag, in canvas coords.
      // Captured here rather than recomputed on every move so the
      // gesture survives the endpoints moving mid-drag (eg. another
      // user nudges a connected element).
      startMidX: number;
      startMidY: number;
      // Pointer-to-control offset captured at the moment the user
      // grabbed the handle. Lets the move handler compute the new
      // control point as `pointer + (control - pointer at start)`,
      // so the handle stays exactly under the cursor.
      grabDx: number;
      grabDy: number;
      // Index into the arrow's `curvePoints` when dragging a specific
      // control point of a multi-bend curve. Undefined = the legacy single
      // `curveOffset` bow handle.
      pointIndex?: number;
    }
  | {
      // Elbow-handle drag: same shape as arrow-curve but for angled
      // arrows. The user grabbed the elbow point and is dragging it
      // to bend the arrow's right-angle break somewhere else. We
      // capture the auto-elbow position (the corner the arrow would
      // draw without offset) + the pointer-to-elbow grab offset so
      // the elbow tracks the cursor with a stable grab handle.
      kind: 'arrow-elbow';
      arrowId: string;
      startClientX: number;
      startClientY: number;
      // Auto-computed elbow corner at the start of the gesture, in
      // canvas coords. The new elbowOffset is computed as
      // `(currentElbow - startBaseElbow)` so the gesture survives
      // endpoint moves the same way arrow-curve does.
      startBaseX: number;
      startBaseY: number;
      grabDx: number;
      grabDy: number;
    }
  | {
      // Label drag: the user grabbed an arrow's text label and is
      // sliding it along the line / to either side. We capture the
      // pointer start in client coords + the label's anchor point at
      // grab time so the move handler reconstructs the dragged point
      // (anchor + pointer delta) and projects it back onto the line.
      kind: 'arrow-label';
      arrowId: string;
      startClientX: number;
      startClientY: number;
      // The label's anchor point (canvas coords) when the drag began,
      // so the new placement tracks `anchor + delta` projected onto
      // the line, the label stays under the cursor.
      startAnchorX: number;
      startAnchorY: number;
    };

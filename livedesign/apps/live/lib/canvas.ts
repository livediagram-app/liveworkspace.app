import {
  isBoxed,
  isContainer,
  isFixedSizeShape,
  type ArrowElement,
  type BoxedElement,
  type Element,
  isContainerKind,
  isChipShape,
  isConceptShape,
  isSelfDrawingShape,
} from '@livedesign/design';
import type { ArrowDragState } from '@liveworkspace/workbench/hooks/canvas/arrow-drag-state';

// The snap thresholds, the arrow end and the icon drop side every editor shares
// (@liveworkspace/workbench/lib/canvas-snap.ts), re-exported so importers keep resolving.
export {
  iconDropSide,
  type ArrowEnd,
  type QuickConnectKind,
  SNAP_THRESHOLD,
  ALIGN_SNAP_THRESHOLD,
  ARROW_SNAP_REVEAL_PX,
  ARROW_SNAP_THRESHOLD_PX,
} from '@liveworkspace/workbench/lib/canvas-snap';

// Convert a pointer's screen coords into canvas coords: shift by the canvas
// element's top-left, then divide by zoom (the canvas transform is
// `scale(zoom) translate(offset)`, so this inverts the scale). The result is
// pre-pan; callers that need fully world-space coords subtract the pan offset
// themselves. Centralises the transform that was inlined at every pointer
// handler in Canvas.tsx.
export function pointerToCanvas(
  clientX: number,
  clientY: number,
  rect: DOMRect,
  zoom: number,
): { x: number; y: number } {
  return { x: (clientX - rect.left) / zoom, y: (clientY - rect.top) / zoom };
}

// Size a newly-added boxed element. It inherits the currently-selected
// boxed element's width / height (so adding elements one after another
// keeps a consistent size), falling back to the factory default when
// nothing boxed is selected. Circles + diamonds are forced square — a
// non-square inherited size would squash them. Used by the combined add
// gesture's tap branch (useShapeDrawing.commitDraw).
export function inheritedSizeFor(
  base: BoxedElement,
  selected: Element | null | undefined,
): { width: number; height: number } {
  // Annotations are a fixed marker size (docs/specs/009-elements/annotations.md): never inherit the
  // selection's dimensions, so a marker added while a big shape is selected
  // doesn't balloon. It stays its intrinsic 44×44.
  if (base.type === 'annotation') return { width: base.width, height: base.height };
  // A table drops as its 3 x 3 grid at 360 x 150 (docs/specs/008-canvas/canvas-and-palette.md Table): its size is its
  // grid's, not the selection's.
  if (base.type === 'table') return { width: base.width, height: base.height };
  // Same for a fixed-size kind (a badge fits its text). Inheriting whatever box happened to be selected — a wide
  // banner, a thin rail — hands you something that doesn't read as the thing you asked for, and for a fixed-size
  // element it is simply not resizable afterwards.
  if (base.type === 'shape' && isFixedSizeShape(base.shape)) {
    return { width: base.width, height: base.height };
  }
  // And the kinds drawn to their own proportions or placed around other things: a step number (a disc), a container
  // (a stack: a box to put things in) and a concept graphic. A step tapped while a 300 x 150 card is selected came out a 300 x 150 "disc".
  if (
    base.type === 'shape' &&
    (isChipShape(base.shape) ||
      isContainerKind(base.shape) ||
      isConceptShape(base.shape) ||
      // A chart, a meter, a rating, a timeline rail, a legend, a sticker: each draws its own content to its own
      // proportions. A progress bar tapped while a legend was selected came out a 200 x 170 blob.
      isSelfDrawingShape(base.shape))
  ) {
    return { width: base.width, height: base.height };
  }
  // A CONTAINER never donates its size. A frame or a stack is a big
  // backdrop you put things in, so a square added while one is selected came
  // out 900x200 — the size of the frame, which is never what anyone meant. The
  // rule reads the other way round from the guards above: those are about what
  // the NEW element is, this is about what the selected one is.
  // The same holds for a self-drawing donor: a square added while a rating or a progress bar was selected came out as
  // thin as the bar.
  const donor = selected && isBoxed(selected) ? selected : null;
  // A table's size is its rows': a square tapped while a table was selected came out 360 x 150.
  const keepsOwnSize =
    donor?.type === 'table' ||
    (donor?.type === 'shape' && (isContainerKind(donor.shape) || isSelfDrawingShape(donor.shape)));
  const inherit = keepsOwnSize ? null : donor;
  let width = inherit?.width ?? base.width;
  let height = inherit?.height ?? base.height;
  // A circle, a diamond and a star are 1:1: squared up from the larger side, never squashed (a star tapped while a
  // flat process step was selected came out 160 x 56).
  if (
    base.type === 'shape' &&
    (base.shape === 'circle' || base.shape === 'diamond' || base.shape === 'star')
  ) {
    const side = Math.max(width, height);
    width = side;
    height = side;
  }
  return { width, height };
}

// Stable reorder that puts frames FIRST (lowest paint / z-order): a frame
// is a section backdrop that must sit behind its contents so they stay
// visible + clickable (docs/specs/008-canvas/canvas-and-palette.md). Both the on-canvas render layer and the
// exporters route element lists through this, so frame ordering is one
// rule in one place and never depends on array position. Returns the input
// array unchanged when there are no frames (cheap no-op).
export function framesFirst<T extends Element>(elements: T[]): T[] {
  if (!elements.some(isContainer)) return elements;
  return [...elements.filter(isContainer), ...elements.filter((el) => !isContainer(el))];
}

// Resize geometry (nextBounds / union scaling / corner lookups), DragMode +
// MIN_SIZE / ShapeBounds live in resize-geometry.ts; re-exported so
// importers keep resolving.
import type { DragMode, ShapeBounds } from '@liveworkspace/workbench/lib/resize-geometry';

export {
  constrainedBounds,
  cornerOf,
  leadingAxis,
  MIN_SIZE,
  minUniformScale,
  nextBounds,
  snapLeadingAxis,
  snapModeOf,
  unionResizeMember,
  type DragMode,
  type ShapeBounds,
} from '@liveworkspace/workbench/lib/resize-geometry';

// Quick add + connect (docs/specs/008-canvas/canvas-and-palette.md): the side of a selected element a
// quick-action targets, and which action the radial ring fired. 'duplicate'
// clones the source; 'text' drops a label to the side.
export type { QuickConnectDirection } from '@liveworkspace/workbench/lib/quick-connect';

// Viewport zoom bounds, shared by the +/- buttons and the pinch / wheel zoom
// (@liveworkspace/workbench/lib/zoom-range.ts).
import { createListeners } from '@liveworkspace/workbench/lib/listeners';
import { ZOOM_MAX, ZOOM_MIN } from '@liveworkspace/workbench/lib/zoom-range';
export { ZOOM_MAX, ZOOM_MIN };

// While a photo page is in focus the ceiling rises (docs/specs/031-photo/photo-pages.md "Navigating"):
// its sheet can be a quarter of its pixels across, so ZOOM_MAX alone could leave a photo pixel under two
// screen px. Raised to what puts PHOTO_PIXEL_ZOOM_MAX screen px on a photo px, by the photo editor.
export const PHOTO_PIXEL_ZOOM_MAX = 32;
let raisedCeiling: number | null = null;
const ceilingListeners = createListeners();
/** Hears the ceiling rise and come back down (hooks/canvas/useZoomMax). */
export const onZoomCeiling = ceilingListeners.subscribe;

/** How far the canvas may zoom in now. */
export function zoomMax(): number {
  return raisedCeiling === null ? ZOOM_MAX : Math.max(ZOOM_MAX, raisedCeiling);
}

/** Whether a photo page has raised the ceiling (Alt and the wheel zoom there too). */
export function zoomCeilingRaised(): boolean {
  return raisedCeiling !== null;
}

/** The ceiling raised (a photo page in focus), or back to ZOOM_MAX with null. */
export function raiseZoomCeiling(next: number | null): void {
  if (raisedCeiling === next) return;
  raisedCeiling = next;
  ceilingListeners.notify();
}

// Discriminated union covering every in-flight drag the canvas can be
// holding. Each variant carries the start-of-gesture state the
// pointer-move handler needs to project the current cursor delta into
// canvas coordinates.
export type DragState =
  | {
      kind: 'boxed';
      primaryId: string;
      mode: DragMode;
      startClientX: number;
      startClientY: number;
      // Every selected element's start bounds (keyed by id) so a
      // multi-select move/resize can update each one without losing
      // its original position.
      startBounds: Map<string, ShapeBounds>;
      // Free arrow endpoints (keyed by arrow id) captured at grab time, for
      // arrows pulled into a frame-section move: their free ends translate
      // with the section (pinned ends rebind). Empty for a normal drag.
      startArrowEnds: Map<
        string,
        { from?: { x: number; y: number }; to?: { x: number; y: number } }
      >;
      // The full element array as it stood at grab time (a reference to the
      // then-current immutable array, so this is cheap). The shift-duplicate
      // identity swap (docs/specs/008-canvas/shift-drag-duplicate.md) restores the dragged elements AND every arrow
      // connected to them from here when it parks the originals — a plain
      // position park would keep the anchor faces the auto-rebind pass
      // re-picked while the originals were still the ones moving, visibly
      // shifting arrows on shapes that never moved.
      startElements: Element[];
      aspectLocked: boolean;
    }
  | ArrowDragState<ArrowElement>;

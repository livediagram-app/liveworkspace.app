import {
  SHAPE_DETAIL_STROKE_PX,
  SHAPE_KINDS,
  shapeGeometry,
  type ShapeKind,
  type ShapePart,
  type ShapePartRole,
} from '@liveplanner/project';
import type { CSSProperties, SVGAttributes } from 'react';

// Shape-shape SVG primitives, used by both BoxedElementView (the
// canvas-rendered element) and Canvas (the in-progress draw
// preview). Lifted out of BoxedElementView.tsx (was 1159 lines) so
// the element-view file is scoped to selection / drag / overlay
// composition and these two presentational primitives can be
// imported by anything that needs to paint a shape outline at any
// rect size.

// Shapes that draw themselves via an inner SVG overlay rather than
// relying on the wrapper's border / background. The CSS-rendered
// set are the ones where a border + border-radius produces the
// right geometry at any aspect ratio without distortion:
//   - square: rounded rectangle
//   - circle: border-radius 50% (forced 1:1 so it stays a circle)
//   - stadium: border-radius 9999px, always semicircular ends
//   - browser: rounded rectangle frame (the HTML BrowserChrome strip
//     paints the address bar on top). It MUST be CSS so the corner
//     radius is a real pixel radius: an SVG rect rx in the stretched
//     0..100 viewBox warps into big asymmetric arcs on a wide box,
//     and the user's border-radius control would do nothing.
export function isSvgRenderedShape(kind: ShapeKind): boolean {
  // An unknown / off-vocabulary kind (e.g. a stray "rectangle" from an external
  // source — the ShapeSvgOverlay has no case for it and would draw nothing) is
  // routed to the plain HTML box path instead, so it renders a square box rather
  // than an invisible node. Valid kinds keep their existing routing.
  if (!SHAPE_KINDS.has(kind)) return false;
  return (
    kind !== 'square' &&
    kind !== 'circle' &&
    kind !== 'stadium' &&
    kind !== 'browser' &&
    // This predicate is allow-BY-DEFAULT, so a new CSS-drawn kind left off it renders as a transparent nothing.
    kind !== 'session-button' &&
    kind !== 'picker' &&
    // A comment pin (docs/specs/012-collaboration/comment-pin.md) draws its own bubble; the wrapper box behind it
    // must not also paint a square.
    kind !== 'comment-pin' &&
    // An action panel (docs/specs/012-collaboration/action-panel.md) is the same card, for an assigned action.
    kind !== 'action-card' &&
    // The Plan board, card and view (docs/specs/026-plan/plan-board.md, plan-views.md) paint their own surfaces.
    kind !== 'plan-board' &&
    kind !== 'plan-card' &&
    kind !== 'plan-view' &&
    // The Sheet (docs/specs/029-sheets/sheet.md) paints its own grid.
    kind !== 'plan-sheet'
  );
}

export function ShapeSvgOverlay({
  shape,
  fill,
  stroke,
  strokeWidth = 2,
  strokeDasharray,
  aspect = 1.6,
  figure,
}: {
  shape: ShapeKind;
  fill: string;
  stroke: string;
  strokeWidth?: number;
  // SVG dasharray string when the user picked a dashed / dotted
  // border style; undefined for solid (the default, omits the attr).
  strokeDasharray?: string;
  // Element width / height. The svg uses preserveAspectRatio="none",
  // so a fixed viewBox inset renders unevenly once the box is
  // stretched. The laptop bezel reads this to keep its margin even in
  // screen pixels on all four sides (see laptopGeometry in the table).
  // Defaults to a typical landscape ratio for callers that don't pass it.
  aspect?: number;
  // An actor's figure rect in element px (actor-figure.ts in @liveplanner/project), clear of its
  // name; absent fills the box.
  figure?: { x: number; y: number; width: number; height: number };
}) {
  // The geometry lives in the shared table (@liveplanner/project
  // shape-geometry.ts), the same data the headless export draws from, so
  // the canvas and an exported image can't disagree about a silhouette.
  // Browser is NOT in it: it is a CSS-rendered rounded rectangle (see
  // isSvgRenderedShape) with the HTML BrowserChrome strip on top.
  const geometry = shapeGeometry(shape, aspect);
  // Each part's paint by its role. The user's dash rides every outline; the thin detail chrome
  // (bezels, keys, creases) keeps its own solid stroke, which reads correctly: a dotted phone still
  // has a solid screen edge.
  const dash = strokeDasharray;
  const paint: Record<ShapePartRole, SVGAttributes<SVGElement>> = {
    main: {
      fill,
      stroke,
      strokeWidth,
      strokeDasharray: dash,
      vectorEffect: 'non-scaling-stroke',
      strokeLinejoin: 'round',
    },
    outline: {
      fill,
      stroke,
      strokeWidth,
      strokeDasharray: dash,
      vectorEffect: 'non-scaling-stroke',
    },
    detail: {
      fill: 'none',
      stroke,
      strokeWidth: SHAPE_DETAIL_STROKE_PX,
      vectorEffect: 'non-scaling-stroke',
      strokeLinejoin: 'round',
    },
    limb: {
      fill: 'none',
      stroke,
      strokeWidth,
      strokeDasharray: dash,
      strokeLinecap: 'round',
      strokeLinejoin: 'round',
      vectorEffect: 'non-scaling-stroke',
    },
    head: {},
  };
  paint.head = { ...paint.limb, fill };
  return (
    <svg
      className="pointer-events-none absolute inset-0 h-full w-full overflow-visible"
      viewBox={geometry?.viewBox ?? '0 0 100 100'}
      preserveAspectRatio={geometry?.preserveAspectRatio ?? 'none'}
      style={
        figure
          ? { left: figure.x, top: figure.y, width: figure.width, height: figure.height }
          : geometry?.strokeInside
            ? strokeInsideBox(strokeWidth)
            : undefined
      }
      aria-hidden
    >
      {geometry?.parts.map((part, i) => (
        <ShapePartSvg key={i} part={part} paint={paint[part.role]} />
      ))}
    </svg>
  );
}

// The svg box inset by half the stroke, so the outline's outer edge lands on
// the element's edge like a CSS border (the geometry's strokeInside).
function strokeInsideBox(strokeWidth: number): CSSProperties {
  return {
    left: strokeWidth / 2,
    top: strokeWidth / 2,
    width: `calc(100% - ${strokeWidth}px)`,
    height: `calc(100% - ${strokeWidth}px)`,
  };
}

// One table part as its SVG element.
function ShapePartSvg({ part, paint }: { part: ShapePart; paint: SVGAttributes<SVGElement> }) {
  switch (part.tag) {
    case 'path':
      return <path d={part.d} {...paint} />;
    case 'polygon':
      return <polygon points={part.points} {...paint} />;
    case 'rect':
      return (
        <rect
          x={part.x}
          y={part.y}
          width={part.width}
          height={part.height}
          rx={part.rx}
          {...paint}
        />
      );
    case 'ellipse':
      return <ellipse cx={part.cx} cy={part.cy} rx={part.rx} ry={part.ry} {...paint} />;
    case 'circle':
      return <circle cx={part.cx} cy={part.cy} r={part.r} {...paint} />;
  }
}

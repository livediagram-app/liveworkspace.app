// Headless SVG emitters for the shape silhouettes and freehand sketches the
// generic renderer used to flatten into plain rectangles. The silhouettes
// come from the shared geometry table (shape-geometry.ts), the same data the
// editor's ShapeSvgOverlay draws from, mapped into the element box
// (svg-shape-fit.ts) with the same fit the canvas uses (stretched for most,
// `meet` for the proportional actor), so they match it at any aspect ratio
// without a scaled stroke. A silhouette changes in the table, never here.
import { BORDER_DASH_ARRAY, BORDER_STROKE_PX } from '@liveworkspace/model-core/border-style';
import { actorFigureRect } from '@liveworkspace/element-model/actor-figure';
import { finishBorderStroke, type Finish } from '@liveworkspace/element-model/finish';
import type { BoxedElement, FreehandElement } from './index';
import { r2, xmlEscape } from '@liveworkspace/element-model/svg-render-primitives';
import { shapeRoleAttrs as roleAttrs } from '@liveworkspace/element-model/svg-shape-role';
import { boxFit, fitShapePart } from '@liveworkspace/element-model/svg-shape-fit';
import { catmullRomToBezierPath } from './polyline';
import {
  freehandPenStroke,
  isPenStroke,
  penStrokePath,
} from '@liveworkspace/element-model/pen-stroke';
import {
  freehandCanvasPoints,
  freehandStrokePoints,
} from '@liveworkspace/element-model/freehand-points';
import {
  isPolygonOutline,
  polygonStrokePx,
} from '@liveworkspace/element-model/drawn-outline-finish';
import {
  BROWSER_CHROME,
  browserChromeLayout,
  shapeGeometry,
  type ShapePart,
} from '@liveworkspace/element-model/shape-geometry';

// The kinds this module draws: every kind in the geometry table except the
// diamond, which svgBoxed draws as a native polygon at element coordinates
// (from the same table points, see scaledPolygonPoints). square / circle /
// stadium / browser render natively too (plain rects / ellipses); the
// self-drawing data shapes (progress / rail / rating / charts) and icons are
// handled elsewhere.
export function hasShapeSilhouette(kind: string): boolean {
  return kind !== 'diamond' && shapeGeometry(kind) !== null;
}

// One table part as markup, in its viewBox space.
function svgShapePart(
  part: ShapePart,
  fill: string,
  stroke: string,
  strokeWidth: number,
  dash?: string,
): string {
  const paint = roleAttrs(part.role, fill, stroke, strokeWidth, dash);
  switch (part.tag) {
    case 'path':
      return `<path d="${part.d}"${paint}/>`;
    case 'polygon':
      return `<polygon points="${part.points}"${paint}/>`;
    case 'rect':
      return (
        `<rect x="${r2(part.x)}" y="${r2(part.y)}" width="${r2(part.width)}" height="${r2(part.height)}"` +
        `${part.rx !== undefined ? ` rx="${r2(part.rx)}"` : ''}` +
        `${part.ry !== undefined ? ` ry="${r2(part.ry)}"` : ''}${paint}/>`
      );
    case 'ellipse':
      return `<ellipse cx="${r2(part.cx)}" cy="${r2(part.cy)}" rx="${r2(part.rx)}" ry="${r2(part.ry)}"${paint}/>`;
    case 'circle':
      return `<circle cx="${r2(part.cx)}" cy="${r2(part.cy)}" r="${r2(part.r)}"${paint}/>`;
  }
}

// A table polygon's 0..100 points mapped into an element box, for the kinds
// drawn natively at element coordinates rather than as a nested <svg>.
export function scaledPolygonPoints(
  points: string,
  x: number,
  y: number,
  width: number,
  height: number,
): string {
  return points
    .split(' ')
    .map((pt) => {
      const [px, py] = pt.split(',').map(Number) as [number, number];
      return `${r2(x + (px / 100) * width)},${r2(y + (py / 100) * height)}`;
    })
    .join(' ');
}

// A shape's silhouette as a nested <svg> over the element box, or null when
// the kind renders natively. `fill` / `stroke` are the element's resolved
// colours; the border presets ride along like the editor.
export function svgShapeSilhouette(
  el: BoxedElement & { type: 'shape' },
  fill: string,
  stroke: string,
  finish: Finish = 'flexible',
): string | null {
  if (!hasShapeSilhouette(el.shape)) return null;
  const geometry = shapeGeometry(el.shape, el.height > 0 ? el.width / el.height : 1);
  if (!geometry) return null;
  const strokeWidth = BORDER_STROKE_PX[finishBorderStroke(el.strokeWidth, finish)] || 2;
  const dash = BORDER_DASH_ARRAY[el.strokeStyle ?? 'solid'] ?? undefined;
  // Mapped into the box rather than nested in a stretched <svg>, so no
  // renderer scales the stroke (svg-shape-fit.ts).
  // A stroke-inside silhouette lands in the box inset by half the stroke, so
  // its outline stays inside the box like the canvas overlay's.
  const inset = geometry.strokeInside ? strokeWidth / 2 : 0;
  // An actor's figure has its own rect, clear of its name (actor-figure.ts).
  const area =
    el.shape === 'actor' ? actorFigureRect(el) : { x: 0, y: 0, width: el.width, height: el.height };
  const fit = boxFit(geometry, {
    x: el.x + area.x + inset,
    y: el.y + area.y + inset,
    width: Math.max(0, area.width - 2 * inset),
    height: Math.max(0, area.height - 2 * inset),
  });
  return `<g data-silhouette="${el.shape}">${geometry.parts
    .map((part) => svgShapePart(fitShapePart(part, fit), fill, stroke, strokeWidth, dash))
    .join('')}</g>`;
}

// A freehand sketch's real path (normalised points scaled to the box), drawn
// the way FreehandSvg draws it on the canvas: a pen stroke through the same
// Catmull-Rom smoothing, a polygon-tool path (docs/specs/008-canvas/finish.md "Polygons") with its straight
// edges, and nothing for a lone point. Closed paths fill like the canvas;
// open ones render stroke-only.
export function svgFreehandShape(
  el: FreehandElement,
  stroke: string,
  fill: string,
  finish: Finish = 'flexible',
): string {
  if (freehandStrokePoints(el).count < 2) return '';
  // A whiteboard pen stroke (docs/specs/006-project/stroke-points.md): the filled
  // perfect-freehand outline FreehandSvg draws, from the same function (pen-stroke.ts).
  if (isPenStroke(el)) {
    const ink = penStrokePath(freehandPenStroke(el, { x: el.x, y: el.y }), r2);
    return `<path d="${ink}" fill="${xmlEscape(stroke)}" stroke="none"/>`;
  }
  const pts = freehandCanvasPoints(el);
  const d = el.straightEdges
    ? pts.map((p, i) => `${i === 0 ? 'M' : 'L'} ${r2(p.x)} ${r2(p.y)}`).join(' ') +
      (el.closed ? ' Z' : '')
    : catmullRomToBezierPath(pts, el.closed, r2);
  // Highlighter recipe (docs/specs/006-project/stroke-points.md): the marker owns width + translucency
  // (a fixed wide round stroke, multiply blend, never filled); the
  // border presets don't apply. Mirrors FreehandSvg in the editor so
  // thumbnails / MCP renders match the canvas.
  if (el.pen === 'highlighter') {
    return (
      `<path d="${d}" fill="none" stroke="${xmlEscape(stroke)}" stroke-width="${r2(el.penWidth ?? 14)}"` +
      ` stroke-opacity="0.45" style="mix-blend-mode:multiply"` +
      ` stroke-linecap="round" stroke-linejoin="round"/>`
    );
  }
  // A recorded pen width (a whiteboard pen, docs/specs/007-editor/editor-modes.md) wins over the preset; a
  // Polygon-tool outline's unset width follows its finish (Professional's Thin).
  const strokeWidth = isPolygonOutline(el)
    ? polygonStrokePx(el, finish)
    : (el.penWidth ??
      (BORDER_STROKE_PX[
        (el as { strokeWidth?: keyof typeof BORDER_STROKE_PX }).strokeWidth ?? 'medium'
      ] ||
        2));
  const dash =
    BORDER_DASH_ARRAY[
      (el as { strokeStyle?: keyof typeof BORDER_DASH_ARRAY }).strokeStyle ?? 'solid'
    ] ?? undefined;
  const fillAttr = el.closed && fill !== 'transparent' ? xmlEscape(fill) : 'none';
  return (
    `<path d="${d}" fill="${fillAttr}" stroke="${xmlEscape(stroke)}" stroke-width="${strokeWidth}"` +
    `${dash ? ` stroke-dasharray="${dash}"` : ''} stroke-linecap="round" stroke-linejoin="round"/>`
  );
}

// A browser frame's chrome (docs/specs/008-canvas/canvas-and-palette.md Devices): the fixed-height strip pinned to
// the top, its three window dots, the nav glyphs and the URL pill. Fixed pixel
// geometry from the shared table (BROWSER_CHROME), laid out the way the
// canvas's flex strip lays it out, so it doesn't deform with the box's aspect.
export function svgBrowserChrome(el: BoxedElement, stroke: string): string {
  const c = BROWSER_CHROME;
  const at = browserChromeLayout();
  const h = Math.min(c.heightPx, el.height);
  const color = xmlEscape(stroke);
  const midY = el.y + h / 2;
  const dots = at.dotX
    .map(
      (dx) =>
        `<circle cx="${r2(el.x + dx + c.dotPx / 2)}" cy="${r2(midY)}" r="${c.dotPx / 2}" fill="${color}"/>`,
    )
    .join('');
  const line = ` fill="none" stroke="${color}" stroke-width="${c.nav.strokeWidth}" stroke-linecap="round" stroke-linejoin="round"`;
  // The nav group, on its own viewBox grid, sized and centred like the canvas.
  const nav =
    `<svg x="${r2(el.x + at.navX)}" y="${r2(midY - c.nav.heightPx / 2)}" width="${c.nav.widthPx}" height="${c.nav.heightPx}" viewBox="${c.nav.viewBox}" overflow="visible">` +
    c.nav.paths.map((d) => `<path d="${d}"${line}/>`).join('') +
    `</svg>`;
  const pillX = el.x + at.pillX;
  const pillW = Math.max(0, el.x + el.width - c.padXPx - pillX);
  const pill =
    pillW > 8
      ? `<rect x="${r2(pillX)}" y="${r2(midY - c.pillHeightPx / 2)}" width="${r2(pillW)}" height="${c.pillHeightPx}" rx="${c.pillHeightPx / 2}" fill="none" stroke="${color}" stroke-width="1"/>`
      : '';
  const divider = `<path d="M ${r2(el.x)} ${r2(el.y + h)} L ${r2(el.x + el.width)} ${r2(el.y + h)}" stroke="${color}" stroke-width="1"/>`;
  return dots + nav + pill + divider;
}

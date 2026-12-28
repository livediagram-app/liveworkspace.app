// The Shape tools (docs/specs/031-photo/photo-tools.md "Shapes"): Rectangle, Ellipse and Line, a
// drag drawn within the selection into the active pixel layer or its mask (or a new layer), filled with the
// foreground colour and stroked with the background's. Shift keeps the shape, Alt draws from the
// centre.
import {
  blendOnto,
  colourRaster,
  combineMasks,
  ellipseMasks,
  lineMask,
  lumaByte,
  maskBounds,
  rectangleMasks,
  type Mask8,
  type PhotoLayer,
} from '@livedesign/photo-engine';
import {
  alphaLocked,
  newPixelLayer,
  paintTarget,
  rgbOf,
  targetOffset,
  type PhotoPoint,
  type ToolCtx,
} from './tool-context';
import type { ToolHandler } from './tool-handler';

type ShapeKind = 'rectangle' | 'ellipse' | 'line';

const SHAPE_NAMES: Record<ShapeKind, string> = {
  rectangle: 'Rectangle',
  ellipse: 'Ellipse',
  line: 'Line',
};

type P = { x: number; y: number };

/** The drag's two corners (or the line's ends) with Shift and Alt applied. */
export function shapeEnds(kind: ShapeKind, start: P, p: PhotoPoint): { a: P; b: P } {
  let dx = p.x - start.x;
  let dy = p.y - start.y;
  if (p.shift) {
    if (kind === 'line') {
      const step = Math.PI / 4;
      const angle = Math.round(Math.atan2(dy, dx) / step) * step;
      const len = Math.hypot(dx, dy);
      dx = Math.cos(angle) * len;
      dy = Math.sin(angle) * len;
    } else {
      const side = Math.max(Math.abs(dx), Math.abs(dy));
      dx = Math.sign(dx || 1) * side;
      dy = Math.sign(dy || 1) * side;
    }
  }
  if (p.alt && kind !== 'line')
    return { a: { x: start.x - dx, y: start.y - dy }, b: { x: start.x + dx, y: start.y + dy } };
  return { a: start, b: { x: start.x + dx, y: start.y + dy } };
}

/** The shape's fill and stroke masks, in photo coordinates. */
function masksOf(
  ctx: ToolCtx,
  kind: ShapeKind,
  a: P,
  b: P,
): { fill: Mask8 | null; stroke: Mask8 | null } {
  const o = ctx.state().options.shape;
  const strokeWidth = o.stroke ? o.strokeWidth : 0;
  if (kind === 'line')
    return {
      fill: lineMask(a, b, {
        width: o.strokeWidth,
        startArrow: o.startArrow,
        endArrow: o.endArrow,
        antiAlias: o.antiAlias,
      }),
      stroke: null,
    };
  const lo = { x: Math.min(a.x, b.x), y: Math.min(a.y, b.y) };
  const hi = { x: Math.max(a.x, b.x), y: Math.max(a.y, b.y) };
  const m =
    kind === 'rectangle'
      ? rectangleMasks(lo, hi, { radius: o.radius, strokeWidth, antiAlias: o.antiAlias })
      : ellipseMasks(lo, hi, { strokeWidth, antiAlias: o.antiAlias });
  return { fill: o.fill ? m.fill : null, stroke: m.stroke };
}

export function shapeTool(kind: ShapeKind, ctx: ToolCtx): ToolHandler {
  let start: P | null = null;
  let ends: { a: P; b: P } | null = null;
  return {
    cursor: 'crosshair',
    down(p) {
      start = { x: p.x, y: p.y };
      ends = { a: start, b: start };
      ctx.setOverlay({ kind: 'shape', shape: kind, from: start, to: start });
      return true;
    },
    move(p) {
      if (!start) return;
      ends = shapeEnds(kind, start, p);
      ctx.setOverlay({ kind: 'shape', shape: kind, from: ends.a, to: ends.b });
    },
    up(p) {
      ctx.setOverlay({ kind: 'none' });
      if (!start) return;
      ends = shapeEnds(kind, start, p);
      start = null;
      const { a, b } = ends;
      if (Math.abs(b.x - a.x) < 1 && Math.abs(b.y - a.y) < 1) return;
      // A box or ellipse dragged flat (no height or no width) has nothing to draw: nothing happens, no message.
      if (kind !== 'line' && (Math.abs(b.x - a.x) < 1 || Math.abs(b.y - a.y) < 1)) return;
      const st = ctx.state();
      const o = st.options.shape;
      if (kind !== 'line' && !o.fill && !o.stroke) {
        ctx.toast('Turn on Fill or Stroke to draw a shape.');
        return;
      }
      // A line takes the foreground colour; a box fills with it and strokes with the background's.
      const s = ctx.session;
      const sel = s.selection;
      // Within the selection, as every tool; one drawn wholly outside it draws nothing.
      const within = (m: Mask8 | null) => {
        const kept = m && sel ? combineMasks(sel, m, 'intersect') : m;
        return kept && maskBounds(kept) ? kept : null;
      };
      const masks = masksOf(ctx, kind, a, b);
      const fill = within(masks.fill);
      const stroke = within(masks.stroke);
      if (!fill && !stroke) return;
      // Into the active pixel layer, or its mask when that is the target; a layer of its own only when Draw Into
      // Active Layer is off.
      const made = o.intoActive ? null : newPixelLayer(ctx, SHAPE_NAMES[kind]);
      const t = o.intoActive
        ? paintTarget(ctx)
        : made && { layer: made as PhotoLayer, target: 'layer' as const };
      if (!t) return;
      const { layer: into, target } = t;
      const raster = s.raster(into.id, target);
      const at = targetOffset(into, target);
      const paint = (m: Mask8 | null, hex: string) => {
        if (!m) return;
        const rect = { x: m.x, y: m.y, width: m.width, height: m.height };
        // On a mask, the colour's grey: black hides, white shows.
        const rgb = rgbOf(hex);
        const grey = lumaByte(...rgb);
        const local = {
          x: rect.x - at.x,
          y: rect.y - at.y,
          width: rect.width,
          height: rect.height,
        };
        const dst = raster.read(local);
        const before = alphaLocked(into) ? dst.data.slice() : null;
        const src = colourRaster(rect, target === 'mask' ? [grey, grey, grey] : rgb);
        blendOnto(dst, rect, src, rect, 'normal', 1, m);
        // Locked transparency keeps each pixel's alpha.
        if (before) for (let i = 3; i < dst.data.length; i += 4) dst.data[i] = before[i]!;
        raster.write(dst, local.x, local.y);
      };
      paint(fill, st.foreground);
      paint(stroke, st.background);
      s.changed();
      s.commitPixels(SHAPE_NAMES[kind], [{ layerId: into.id, target }]);
    },
    key(key) {
      if (key !== 'Escape' || !start) return false;
      start = null;
      ctx.setOverlay({ kind: 'none' });
      return true;
    },
    cancel() {
      start = null;
      ctx.setOverlay({ kind: 'none' });
    },
  };
}

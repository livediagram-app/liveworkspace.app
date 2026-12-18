// A line-art glyph acting as a shape (livediagram/docs/specs/004-interface-design/iconography.md "Acts as a shape"):
// its own ink box, so the drawing fills its element edge to edge with no grid margin, and which of its primitives are
// closed outlines that take a fill. Pure and data-free, shared by the canvas (IconGlyph) and the export (the icon
// resolvers' `shape` art, drawn by svgIconShape), so both draw the same thing.
import { primsBounds, type Bounds } from './ink';
import { iconPrimMarkup } from './markup';
import type { IconPrim } from './types';

// The least extent, in glyph units, of an ink box on either axis: a glyph flat on one axis (a straight line) still
// gets a box with room to stretch into, centred on its ink (defaults ledger D74).
export const MIN_SHAPE_EXTENT = 1;

const DRAW_COMMANDS = 'LlHhVvCcSsQqTtAa';

/** Whether every subpath of a path closes with Z. One left-to-right scan of the command letters (an exponent's `e` is
 *  no command), never a backtracking regex: linear in the string, whatever it holds. */
export function pathIsClosed(d: string): boolean {
  let open = false;
  let closedOne = false;
  for (let i = 0; i < d.length; i++) {
    const c = d[i]!;
    if (c === 'Z' || c === 'z') {
      open = false;
      closedOne = true;
    } else if (c === 'M' || c === 'm') {
      // A move after drawn segments leaves that subpath open.
      if (open) return false;
    } else if (DRAW_COMMANDS.includes(c)) {
      open = true;
    }
  }
  return closedOne && !open;
}

/** Whether a primitive is a closed outline, so it takes the fill in Shape mode: rect, circle, ellipse, polygon, and a
 *  path whose every subpath closes. Lines, polylines, open paths and text take none. */
const closedCache = new WeakMap<IconPrim, boolean>();

export function primIsClosed(p: IconPrim): boolean {
  if (p.t !== 'path') return closedKind(p);
  // A catalogue prim is one object for the page's life, so its path is scanned once, not per render.
  let closed = closedCache.get(p);
  if (closed === undefined) {
    closed = pathIsClosed(p.d);
    closedCache.set(p, closed);
  }
  return closed;
}

function closedKind(p: Exclude<IconPrim, { t: 'path' }>): boolean {
  switch (p.t) {
    case 'rect':
    case 'circle':
    case 'ellipse':
    case 'polygon':
      return true;
    case 'line':
    case 'polyline':
    case 'text':
      return false;
  }
}

const boundsCache = new WeakMap<readonly IconPrim[], Bounds | null>();

function widen(min: number, max: number): [number, number] {
  if (max - min >= MIN_SHAPE_EXTENT) return [min, max];
  const mid = (min + max) / 2;
  return [mid - MIN_SHAPE_EXTENT / 2, mid + MIN_SHAPE_EXTENT / 2];
}

/** The glyph's ink box (its geometry, stroke not included) for Shape mode, or null when it has none: no geometry, or
 *  a text glyph (an emoji draws in its font and has no outline to fill). Computed once per prim list. */
export function iconShapeBounds(prims: readonly IconPrim[]): Bounds | null {
  const hit = boundsCache.get(prims);
  if (hit !== undefined) return hit;
  let out: Bounds | null = null;
  if (!prims.some((p) => p.t === 'text')) {
    const b = primsBounds(prims);
    if (b && [b.minX, b.minY, b.maxX, b.maxY].every(Number.isFinite)) {
      const [minX, maxX] = widen(b.minX, b.maxX);
      const [minY, maxY] = widen(b.minY, b.maxY);
      out = { minX, minY, maxX, maxY };
    }
  }
  boundsCache.set(prims, out);
  return out;
}

const r = (n: number) => String(Math.round(n * 1000) / 1000);

/** The ink box as an SVG viewBox ("minX minY width height"), or null with no Shape mode for the glyph. */
const viewBoxCache = new WeakMap<readonly IconPrim[], string | null>();

export function iconShapeViewBox(prims: readonly IconPrim[]): string | null {
  let out = viewBoxCache.get(prims);
  if (out === undefined) {
    const b = iconShapeBounds(prims);
    out = b ? `${r(b.minX)} ${r(b.minY)} ${r(b.maxX - b.minX)} ${r(b.maxY - b.minY)}` : null;
    viewBoxCache.set(prims, out);
  }
  return out;
}

const markupCache = new WeakMap<readonly IconPrim[], string>();

/** The glyph's primitives for Shape mode: the wrapper paints the fill, and each open primitive opts out of it with
 *  `fill="none"`, so only closed outlines fill. Computed once per prim list. */
export function iconShapeMarkup(prims: readonly IconPrim[]): string {
  let out = markupCache.get(prims);
  if (out === undefined) {
    out = prims
      .map((p) => {
        const m = iconPrimMarkup(p);
        return primIsClosed(p) ? m : m.replace(/\/>$/, ' fill="none"/>');
      })
      .join('');
    markupCache.set(prims, out);
  }
  return out;
}

/** Shape-mode art for an export resolver, or undefined for a glyph with no Shape mode. */
export function iconShapeArt(
  prims: readonly IconPrim[],
): { viewBox: string; markup: string } | undefined {
  const viewBox = iconShapeViewBox(prims);
  return viewBox ? { viewBox, markup: iconShapeMarkup(prims) } : undefined;
}

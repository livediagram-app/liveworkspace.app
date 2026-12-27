// Floating pixels (docs/specs/031-photo/photo-tools.md "Moving and transforming"): the selection's
// pixels lifted off a layer (or the whole layer's, with no selection), carried by a move or a
// transform, and put down onto the same layer as one edit. The layer is shown without them while
// they float; a cancel puts the layer back as it was.
import {
  blendOnto,
  chain,
  createMask,
  maskBounds,
  transformRaster,
  TiledRaster,
  translate,
  type Mask8,
  type Matrix,
  type PixelLayer,
  type Raster,
  type Rect,
} from '@livedesign/photo-engine';
import type { PhotoSession } from '../session';
import { cutFill, cutPixel } from '../layer-pixels';
import { offsetOf, targetOffset, type ToolOverlay } from './tool-context';

export type Lifted = {
  layerId: string;
  // The lifted picture and where its top-left sat in the photo.
  raster: Raster;
  // The same as it is shown on its way: without what a mask carried with it hides.
  seen: Raster;
  // The layer's own opacity, shown at it.
  opacity: number;
  x: number;
  y: number;
  // The selection it was lifted by (photo px), carried with it; null for a whole layer.
  selection: Mask8 | null;
  // The layer's pixels before the lift, for a cancel.
  before: TiledRaster;
};

const intersect = (a: Rect, b: Rect): Rect | null => {
  const x = Math.max(a.x, b.x);
  const y = Math.max(a.y, b.y);
  const x1 = Math.min(a.x + a.width, b.x + b.width);
  const y1 = Math.min(a.y + a.height, b.y + b.height);
  return x1 > x && y1 > y ? { x, y, width: x1 - x, height: y1 - y } : null;
};

/** The selection's pixels of a pixel layer lifted off it (the layer keeps what the selection only
 *  partly covers, in part). A layer with locked transparency keeps its alpha: the background colour shows where
 *  they were, as Clear leaves it. Null when nothing is there to lift. */
export function lift(
  s: PhotoSession,
  layer: PixelLayer,
  selection: Mask8 | null,
  background: string,
): Lifted | null {
  const raster = s.raster(layer.id);
  const before = raster.clone();
  const o = offsetOf(layer);
  const tb = raster.contentBounds();
  if (!tb) return null;
  const extent = { x: tb.x + o.x, y: tb.y + o.y, width: tb.width, height: tb.height };
  const area = selection ? maskBounds(selection) : extent;
  const rect = area ? intersect(area, extent) : null;
  if (!rect) return null;
  const local = { x: rect.x - o.x, y: rect.y - o.y, width: rect.width, height: rect.height };
  const pic = raster.read(local);
  let any = false;
  if (selection) {
    const left = raster.read(local);
    const fill = cutFill(layer, background);
    for (let y = 0; y < rect.height; y++)
      for (let x = 0; x < rect.width; x++) {
        const mx = rect.x + x - selection.x;
        const my = rect.y + y - selection.y;
        const m =
          mx < 0 || my < 0 || mx >= selection.width || my >= selection.height
            ? 0
            : selection.data[my * selection.width + mx]!;
        const i = (y * rect.width + x) * 4 + 3;
        const a = pic.data[i]!;
        pic.data[i] = (a * m) / 255;
        cutPixel(left.data, i - 3, m, fill);
        if (pic.data[i]) any = true;
      }
    if (!any) return null;
    raster.write(left, local.x, local.y);
  } else {
    for (let i = 3; i < pic.data.length; i += 4) if (pic.data[i]) any = true;
    if (!any) return null;
    raster.write(
      { width: rect.width, height: rect.height, data: new Uint8ClampedArray(pic.data.length) },
      local.x,
      local.y,
    );
  }
  s.changed();
  return {
    layerId: layer.id,
    raster: pic,
    seen: selection ? pic : masked(s, layer, pic, rect),
    opacity: layer.opacity ?? 1,
    x: rect.x,
    y: rect.y,
    selection,
    before,
  };
}

const carriesMask = (layer: PixelLayer): boolean => !!layer.mask && layer.mask.linked !== false;

/** `pic` (at `rect` of the photo) through the layer's linked mask, as the canvas draws it; `pic` itself with none. */
function masked(s: PhotoSession, layer: PixelLayer, pic: Raster, rect: Rect): Raster {
  if (!carriesMask(layer) || layer.mask?.enabled === false) return pic;
  const o = targetOffset(layer, 'mask');
  const shows = s
    .raster(layer.id, 'mask')
    .readChannel({ ...rect, x: rect.x - o.x, y: rect.y - o.y });
  const data = new Uint8ClampedArray(pic.data);
  for (let i = 0; i < shows.length; i++) data[i * 4 + 3] = (data[i * 4 + 3]! * shows[i]!) / 255;
  return { ...pic, data };
}

/** The floating pixels as the overlay draws them, moved by `matrix`. */
export const floatOf = (t: Lifted, matrix: Matrix): ToolOverlay => ({
  kind: 'float',
  raster: t.seen,
  opacity: t.opacity,
  x: t.x,
  y: t.y,
  matrix,
});

/** A mask carried through `t` (photo px to photo px). */
function transformMask(m: Mask8, t: Matrix): Mask8 | null {
  const grey = new Uint8ClampedArray(m.width * m.height * 4);
  for (let i = 0; i < m.data.length; i++) {
    grey[i * 4] = 255;
    grey[i * 4 + 3] = m.data[i]!;
  }
  const out = transformRaster(
    { width: m.width, height: m.height, data: grey },
    chain(translate(m.x, m.y), t),
    'bilinear',
  );
  if (!out) return null;
  const next = createMask({
    x: out.x,
    y: out.y,
    width: out.raster.width,
    height: out.raster.height,
  });
  for (let i = 0; i < next.data.length; i++) next.data[i] = out.raster.data[i * 4 + 3]!;
  return next;
}

/** A linked mask carried with its layer's picture through `t`: what it hides stays hidden. False when it hides
 *  nothing. */
function carryMask(s: PhotoSession, layer: PixelLayer, t: Matrix): boolean {
  const raster = s.raster(layer.id, 'mask');
  const b = raster.contentBounds();
  if (!b) return false;
  const o = targetOffset(layer, 'mask');
  // By what it hides, so beyond its own tiles it stays white.
  const hides = raster.readChannel(b);
  for (let i = 0; i < hides.length; i++) hides[i] = 255 - hides[i]!;
  const m = { x: b.x + o.x, y: b.y + o.y, width: b.width, height: b.height };
  const moved = transformMask({ ...m, data: hides }, t);
  const next = new TiledRaster(1, 255);
  if (moved)
    next.writeChannel(
      { x: moved.x - o.x, y: moved.y - o.y, width: moved.width, height: moved.height },
      moved.data.map((v) => 255 - v),
    );
  s.replacePixels(layer.id, 'mask', next);
  return true;
}

/** The floating pixels put down through `matrix` (a transform of the photo's px, the identity where
 *  they were lifted), one edit; the selection goes with them, and a whole layer's linked mask with it. Selected pixels put down on a layer with locked
 *  transparency change its colour alone. */
export function putDown(
  s: PhotoSession,
  lifted: Lifted,
  matrix: Matrix,
  label: string,
  how: 'bicubic' | 'bilinear' | 'nearest' = 'bicubic',
): void {
  const layer = s.layer(lifted.layerId);
  if (!layer || layer.layerKind !== 'pixel') return;
  const isMove =
    matrix[0] === 1 &&
    matrix[1] === 0 &&
    matrix[3] === 0 &&
    matrix[4] === 1 &&
    !matrix[6] &&
    !matrix[7];
  const dx = matrix[2];
  const dy = matrix[5];
  // A whole-pixel move copies; anything else resamples once from the lifted pixels.
  const placed =
    isMove && Number.isInteger(dx) && Number.isInteger(dy)
      ? { raster: lifted.raster, x: lifted.x + dx, y: lifted.y + dy }
      : transformRaster(lifted.raster, chain(translate(lifted.x, lifted.y), matrix), how);
  const raster = s.raster(layer.id);
  const o = offsetOf(layer);
  if (placed) {
    const rect = {
      x: placed.x,
      y: placed.y,
      width: placed.raster.width,
      height: placed.raster.height,
    };
    const local = { x: rect.x - o.x, y: rect.y - o.y, width: rect.width, height: rect.height };
    const dst = raster.read(local);
    const alpha =
      lifted.selection && layer.locks?.transparency ? raster.readChannel(local, 3) : null;
    blendOnto(dst, rect, placed.raster, rect, 'normal', 1);
    if (alpha) for (let i = 0; i < alpha.length; i++) dst.data[i * 4 + 3] = alpha[i]!;
    raster.write(dst, local.x, local.y);
  }
  if (lifted.selection) {
    s.lastSelection = s.selection;
    s.selection = isMove
      ? {
          ...lifted.selection,
          x: lifted.selection.x + Math.round(dx),
          y: lifted.selection.y + Math.round(dy),
        }
      : transformMask(lifted.selection, matrix);
  }
  const carried = !lifted.selection && carriesMask(layer) && carryMask(s, layer, matrix);
  s.changed();
  s.commitPixels(label, [
    { layerId: layer.id, target: 'layer' },
    ...(carried ? [{ layerId: layer.id, target: 'mask' as const }] : []),
  ]);
}

/** The lift undone: the layer as it was. */
export function dropLift(s: PhotoSession, lifted: Lifted): void {
  s.restorePixels(lifted.layerId, 'layer', lifted.before);
}

// What the layer operations share (layer-ops.ts, layer-merges.ts): a layer's extent and offset, a pixel layer
// made from a composite, the one edit that adds a new layer, and the sibling under a layer.

import {
  addLayer,
  descendantIds,
  hexToBytes,
  maskOver,
  PHOTO_MAX_LAYERS,
  siblingsOf,
  TiledRaster,
  type Photo,
  type PhotoLayer,
  type PixelLayer,
  type Raster,
  type Rect,
} from '@livedesign/photo-engine';
import type { PhotoSession } from './session';
import { shakeLock } from './lock-shake';
import { textBox } from './text-raster';

/** Why a photo takes no `more` layers, if it does not (photo-pages.md "Limits"): past the cap a stored photo
 *  is read without its bottom ones. */
export const layersFull = (photo: Photo, more = 1): string | null =>
  photo.layers.length + more > PHOTO_MAX_LAYERS
    ? `A photo holds up to ${PHOTO_MAX_LAYERS} layers.`
    : null;

/** Why an operation may not change a layer's pixels, if it may not: they are locked. */
export function pixelsLocked(layer: PhotoLayer): string | null {
  if (!layer.locks?.pixels && !layer.locks?.all) return null;
  shakeLock(layer.id);
  return `${layer.name} is locked.`;
}

/** Why a layer's settings may not change, if they may not: Lock All holds them all but its visibility and name. */
export function settingsLocked(layer: PhotoLayer | undefined): string | null {
  if (!layer?.locks?.all) return null;
  shakeLock(layer.id);
  return `${layer.name} is locked.`;
}

/** Why a layer's pixels, or its mask's, may not change, if they may not. */
export const targetLocked = (layer: PhotoLayer, target: 'layer' | 'mask'): string | null =>
  target === 'layer' ? pixelsLocked(layer) : settingsLocked(layer);

export const idsOf = (p: Photo) => p.layers.map((l) => l.id);
export const offsetOf = (l: PhotoLayer) =>
  l.layerKind === 'pixel' ? (l.offset ?? { x: 0, y: 0 }) : { x: 0, y: 0 };
export const photoRect = (p: Photo): Rect => ({ x: 0, y: 0, width: p.width, height: p.height });

export function union(a: Rect | null, b: Rect | null): Rect | null {
  if (!a) return b;
  if (!b) return a;
  const x = Math.min(a.x, b.x);
  const y = Math.min(a.y, b.y);
  return {
    x,
    y,
    width: Math.max(a.x + a.width, b.x + b.width) - x,
    height: Math.max(a.y + a.height, b.y + b.height) - y,
  };
}

/** Where a layer's content lies in the photo: a pixel layer's tiles, a text layer's box, the photo for
 *  the rest (a group: what its layers cover). */
export function extentOf(s: PhotoSession, layer: PhotoLayer): Rect | null {
  if (layer.layerKind === 'pixel') {
    const b = s.raster(layer.id).contentBounds();
    const o = offsetOf(layer);
    return b ? { x: b.x + o.x, y: b.y + o.y, width: b.width, height: b.height } : null;
  }
  if (layer.layerKind === 'text') return textBox(layer);
  if (layer.layerKind === 'group')
    return descendantIds(s.photo.layers, layer.id).reduce<Rect | null>((acc, id) => {
      const l = s.layer(id);
      return l && l.layerKind !== 'adjustment' ? union(acc, extentOf(s, l)) : acc;
    }, null);
  return photoRect(s.photo);
}

/** A layer as it is drawn alone: no blend, opacity, mask, clip or group, but its effects kept. */
export const plain = (l: PhotoLayer): PhotoLayer => {
  const { opacity: _o, blend: _b, mask: _m, clip: _c, parent: _p, visible: _v, ...rest } = l;
  void [_o, _b, _m, _c, _p, _v];
  return rest;
};

/** A pixel layer with these pixels (photo coordinates at `x`, `y`), the session holding them. */
export function pixelLayerOf(
  s: PhotoSession,
  base: Partial<PixelLayer> & { id: string; name: string },
  pic: Raster,
  x: number,
  y: number,
): PixelLayer {
  s.replacePixels(base.id, 'layer', TiledRaster.fromRaster(pic));
  return {
    ...base,
    layerKind: 'pixel',
    pixels: { tiles: {} },
    ...(x || y ? { offset: { x, y } } : {}),
  };
}

/** The stack change added once: a commit applies it to the latest photo, maybe after a preview did. */
export const once = (id: string, edit: (p: Photo) => Photo) => (p: Photo) =>
  p.layers.some((l) => l.id === id) ? p : edit(p);

/** A new layer with pixels committed as one edit, previewed at once. */
export function commitNewLayer(
  s: PhotoSession,
  label: string,
  layer: PixelLayer,
  above: string | undefined,
  also: { layerId: string; target: 'layer' | 'mask' }[] = [],
): void {
  const add = once(layer.id, (p) => addLayer(p, layer, above));
  s.preview(add(s.photo));
  s.active = layer.id;
  s.target = 'layer';
  s.commitPixels(label, [{ layerId: layer.id, target: 'layer' }, ...also], add);
}

/** The sibling directly under a layer. */
export function layerBelow(photo: Photo, id: string): PhotoLayer | undefined {
  const layer = photo.layers.find((l) => l.id === id);
  if (!layer) return undefined;
  const siblings = siblingsOf(photo.layers, layer.parent);
  return siblings[siblings.findIndex((l) => l.id === id) - 1];
}

/** A layer's settings without what only a text or fill layer has. */
export function plainKeepSettings(l: PhotoLayer): Omit<PhotoLayer, 'layerKind'> {
  const { text: _t, fill: _f, ...rest } = l as PhotoLayer & { text?: unknown; fill?: unknown };
  void [_t, _f];
  return rest;
}

/** `next` mixed into `now` by `share` (0 to 255 a pixel), by alpha, so a see-through pixel brings no colour into a soft
 *  edge; `keepAlpha` (locked transparency) changes colour alone. */
export function mixByAlpha(
  now: Raster,
  next: Raster,
  share: Uint8Array | null,
  keepAlpha: boolean,
): void {
  const d = now.data;
  const e = next.data;
  for (let i = 0; i < d.length; i += 4) {
    const k = share ? share[i / 4]! / 255 : 1;
    if (k <= 0) continue;
    const was = d[i + 3]! * (1 - k);
    const add = e[i + 3]! * k;
    const alpha = was + add;
    if (alpha > 0)
      for (let c = 0; c < 3; c++) d[i + c] = (d[i + c]! * was + e[i + c]! * add) / alpha;
    if (!keepAlpha) d[i + 3] = alpha;
  }
}

/** Mixes `next` into a pixel layer by `share` (0 to 255 a pixel), where `at` says it lies (layer px). It mixes into
 *  the pixels the layer has now, so a slow result never puts back what changed beside it while it ran. False when
 *  the layer has gone. */
export function mixPixels(
  s: PhotoSession,
  layerId: string,
  at: { x: number; y: number },
  next: Raster,
  share: Uint8Array,
): boolean {
  const layer = s.layer(layerId);
  if (layer?.layerKind !== 'pixel') return false;
  const raster = s.raster(layerId);
  const now = raster.read({ x: at.x, y: at.y, width: next.width, height: next.height });
  mixByAlpha(now, next, share, !!layer.locks?.transparency);
  raster.write(now, at.x, at.y);
  s.changed();
  return true;
}

/** One pixel (its red at `i`) cut by a share `m` (0 to 255): see-through by it, or, where the layer's transparency is
 *  locked, the background colour `fill` by it. */
export function cutPixel(
  data: Uint8ClampedArray,
  i: number,
  m: number,
  fill: ArrayLike<number> | null,
): void {
  if (!fill) data[i + 3] = (data[i + 3]! * (255 - m)) / 255;
  else for (let c = 0; c < 3; c++) data[i + c] = (data[i + c]! * (255 - m) + fill[c]! * m) / 255;
}

/** The colour a cut leaves on a layer: none (see-through), or the background's where its transparency is locked. */
export const cutFill = (layer: PhotoLayer, background: string) =>
  layer.locks?.transparency ? hexToBytes(background) : null;

/** How much of each pixel of `rect` (photo px) is selected, 0 to 255: all of it with no selection. */
export function selectedShare(s: PhotoSession, rect: Rect): Uint8Array {
  return s.selection
    ? maskOver(s.selection, rect).data
    : new Uint8Array(rect.width * rect.height).fill(255);
}

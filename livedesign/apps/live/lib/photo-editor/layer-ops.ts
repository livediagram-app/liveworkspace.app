// The layer operations (docs/specs/031-photo/photo-layers.md "Layer operations"): each one edit,
// named in History by its name. Those that make pixels (merges, rasterizing, a placed picture, a
// layer via copy) composite on this thread and commit the new tiles with the stack change.
import {
  addLayer,
  ancestorIds,
  ADJUSTMENTS,
  compositePhoto,
  duplicateLayers,
  effectsMargin,
  groupLayers,
  groupTooDeep,
  hasEffects,
  moveLayer,
  newLayerId,
  listedLayers,
  nextLayerName,
  PHOTO_MAX_GROUP_DEPTH,
  removeLayers,
  resizeRaster,
  setLayer,
  siblingsOf,
  stepLayer,
  TiledRaster,
  tooDeepFor,
  ungroup,
  type AdjustmentId,
  type FillLayer,
  type Photo,
  type PhotoLayer,
  type PixelLayer,
  type Raster,
} from '@livedesign/photo-engine';
import type { PhotoSession } from './session';
import { rasterizeText } from './text-raster';
import { selectionMaskRaster } from './selection-mask';
import {
  cutFill,
  cutPixel,
  idsOf,
  offsetOf,
  photoRect,
  extentOf,
  plain,
  pixelLayerOf,
  once,
  commitNewLayer,
  layersFull,
  pixelsLocked,
  settingsLocked,
  plainKeepSettings,
} from './layer-pixels';
export {
  STILL_MERGING,
  mergeDown,
  mergeVisible,
  mergeLayers,
  flattenDiscards,
  flatten,
} from './layer-merges';
export { extentOf, layersFull } from './layer-pixels';

export function newLayer(s: PhotoSession): string | null {
  const full = layersFull(s.photo);
  if (full) return full;
  const layer: PixelLayer = {
    id: newLayerId(idsOf(s.photo)),
    name: nextLayerName('Layer', s.photo.layers),
    layerKind: 'pixel',
    pixels: { tiles: {} },
  };
  s.commitStack(addLayer(s.photo, layer, s.active ?? undefined), 'New Layer');
  s.active = layer.id;
  return null;
}

/** What a group, or a layer dropped into one, that would nest past the most allowed is refused with. */
export const TOO_DEEP = `Groups nest up to ${PHOTO_MAX_GROUP_DEPTH} deep.`;

export function newGroup(s: PhotoSession, ids: readonly string[]): string | null {
  const full = layersFull(s.photo);
  if (full) return full;
  const chosen = ids.length ? ids : s.active ? [s.active] : [];
  if (groupTooDeep(s.photo, chosen)) return TOO_DEEP;
  const made = chosen.length
    ? groupLayers(s.photo, chosen, nextLayerName('Group', s.photo.layers))
    : undefined;
  if (made) {
    s.commitStack(made.photo, 'Group');
    s.active = made.group;
    return null;
  }
  const group: PhotoLayer = {
    id: newLayerId(idsOf(s.photo)),
    name: nextLayerName('Group', s.photo.layers),
    layerKind: 'group',
  };
  s.commitStack(addLayer(s.photo, group, s.active ?? undefined), 'New Group');
  s.active = group.id;
  return null;
}

/** A layer dropped above or below another, or into a group (the Layers tab's drag); why not, when groups would nest too
 *  deep. */
export function dropLayer(
  s: PhotoSession,
  id: string,
  targetId: string,
  at: 'above' | 'below' | 'into',
): string | null {
  const to =
    at === 'into' ? { into: targetId } : at === 'above' ? { above: targetId } : { below: targetId };
  if (tooDeepFor(s.photo, id, to)) return TOO_DEEP;
  s.commitStack(moveLayer(s.photo, id, to), 'Move Layer');
  return null;
}

export function ungroupLayer(s: PhotoSession, id: string): void {
  if (s.layer(id)?.layerKind !== 'group') return;
  s.commitStack(ungroup(s.photo, id), 'Ungroup');
}

/** Copies layers; why not, when the photo is full. A copy that waits for a stroke may find it full only then: `say`
 *  hears that. */
export function duplicate(
  s: PhotoSession,
  ids: readonly string[],
  say?: (refused: string) => void,
): string | null {
  if (!ids.length) return null;
  const { photo, copies } = duplicateLayers(s.photo, ids);
  const full = layersFull(s.photo, photo.layers.length - s.photo.layers.length);
  if (full) return full;
  // A stroke still being saved is not in the photo's tiles yet: the copy waits for it, or it would lack it.
  if (s.saving) {
    void s.settled().then(() => {
      const refused = duplicate(s, ids, say);
      if (refused) say?.(refused);
    });
    return null;
  }
  s.commitStack(photo, 'Duplicate Layer');
  s.active = copies.at(-1) ?? s.active;
  return null;
}

export function deleteLayers(s: PhotoSession, ids: readonly string[]): string | null {
  if (!ids.length) return null;
  const next = removeLayers(s.photo, ids);
  if (!next.layers.length) return 'A photo keeps at least one layer: add another first.';
  // A group goes with its layers, so one of theirs held by Lock All holds it too.
  const left = new Set(next.layers.map((l) => l.id));
  const locked = settingsLocked(s.photo.layers.find((l) => l.locks?.all && !left.has(l.id)));
  if (locked) return locked;
  s.commitStack(next, ids.length > 1 ? 'Delete Layers' : 'Delete Layer');
  return null;
}

type ArrangeHow = 'forward' | 'backward' | 'front' | 'back';
const ARRANGE_LABEL: Record<ArrangeHow, string> = {
  forward: 'Bring Forward',
  backward: 'Send Backward',
  front: 'Bring to Front',
  back: 'Send to Back',
};

/** The active layer moved among its siblings: one place up or down, or to the top or bottom of its
 *  group (or of the stack). */
export function arrangeLayer(s: PhotoSession, how: ArrangeHow): void {
  const layer = s.layer(s.active);
  if (!layer) return;
  let next: Photo;
  if (how === 'forward' || how === 'backward')
    next = stepLayer(s.photo, layer.id, how === 'forward' ? 1 : -1);
  else {
    const siblings = siblingsOf(s.photo.layers, layer.parent);
    const end = how === 'front' ? siblings.at(-1) : siblings[0];
    next =
      end && end.id !== layer.id
        ? moveLayer(s.photo, layer.id, how === 'front' ? { above: end.id } : { below: end.id })
        : s.photo;
  }
  if (next !== s.photo) s.commitStack(next, ARRANGE_LABEL[how]);
}

/** The layer above (`1`) or below (`-1`) the active one made active, the others let go. */
export function stepActive(s: PhotoSession, by: 1 | -1): void {
  // As the list shows them: a folded group's layers are stepped over, and one of them active steps from its group.
  const all = s.photo.layers;
  const listed = listedLayers(all).map((r) => r.layer.id);
  const from = [s.active, ...(s.active ? ancestorIds(all, s.active) : [])].find(
    (id) => id && listed.includes(id),
  );
  const next = s.layer((from ? listed[listed.indexOf(from) - by] : listed[0]) ?? null);
  if (!next) return;
  s.chosen = new Set();
  s.choose(next.id, 'layer');
}

/** Rasterize: a text or fill layer into its pixels, keeping its settings, mask and effects. */
export function rasterize(s: PhotoSession, id: string): string | null {
  const layer = s.layer(id);
  if (!layer || (layer.layerKind !== 'text' && layer.layerKind !== 'fill'))
    return 'Only a text or fill layer can be rasterized.';
  const locked = pixelsLocked(layer);
  if (locked) return locked;
  const rect = extentOf(s, layer)!;
  const { effects: _e, ...bare } = plain(layer) as PhotoLayer & { effects?: unknown };
  void _e;
  const pic = compositePhoto({ ...s.photo, layers: [bare] }, s.lookup(), rect, {
    text: rasterizeText,
  });
  s.replacePixels(id, 'layer', TiledRaster.fromRaster(pic, rect.x, rect.y));
  s.commitPixels('Rasterize', [{ layerId: id, target: 'layer' }], (p) => ({
    ...p,
    layers: p.layers.map((l) =>
      l.id === id && l.layerKind !== 'pixel'
        ? { ...plainKeepSettings(l), layerKind: 'pixel' as const, pixels: { tiles: {} } }
        : l,
    ),
  }));
  return null;
}

/** Rasterize Effects: a pixel layer's effects drawn into its pixels, the effects gone. One edit. */
export function rasterizeEffects(s: PhotoSession, id: string): string | null {
  const layer = s.layer(id);
  if (!layer || layer.layerKind !== 'pixel' || !hasEffects(layer.effects))
    return 'This layer has no effects to rasterize.';
  const locked = pixelsLocked(layer);
  if (locked) return locked;
  const b = extentOf(s, layer);
  if (!b) return 'This layer has no pixels for its effects.';
  const m = effectsMargin(layer.effects);
  const rect = { x: b.x - m, y: b.y - m, width: b.width + m * 2, height: b.height + m * 2 };
  const pic = compositePhoto({ ...s.photo, layers: [plain(layer)] }, s.lookup(), rect, {
    text: rasterizeText,
  });
  const o = offsetOf(layer);
  s.replacePixels(id, 'layer', TiledRaster.fromRaster(pic, rect.x - o.x, rect.y - o.y));
  s.commitPixels('Rasterize Effects', [{ layerId: id, target: 'layer', dropSource: true }], (p) =>
    setLayer(p, id, { effects: undefined }),
  );
  return null;
}

/** Layer Via Copy / Cut: the selection's pixels of the active layer into a new layer above (Cut
 *  leaves them transparent, or the background colour where the layer's transparency is locked). */
export function layerVia(s: PhotoSession, cut: boolean, background: string): string | null {
  const layer = s.layer(s.active);
  if (!layer || layer.layerKind !== 'pixel') return 'Choose a pixel layer to copy from.';
  if (cut) {
    // Cut changes the layer's pixels (whatever the target): refused on a locked or hidden layer, as
    // Delete is.
    if (layer.visible === false) return `${layer.name} is hidden. Show it to change it.`;
    const locked = pixelsLocked(layer);
    if (locked) return locked;
  }
  const full = layersFull(s.photo);
  if (full) return full;
  const rect = s.selection
    ? { x: s.selection.x, y: s.selection.y, width: s.selection.width, height: s.selection.height }
    : extentOf(s, layer);
  if (!rect) return 'Nothing to copy: the layer is empty.';
  const o = offsetOf(layer);
  const raster = s.raster(layer.id);
  const local = { x: rect.x - o.x, y: rect.y - o.y, width: rect.width, height: rect.height };
  const pic = raster.read(local);
  const left = cut ? raster.read(local) : null;
  const fill = cutFill(layer, background);
  const sel = s.selection;
  if (sel)
    for (let i = 0; i < sel.data.length; i++) {
      const m = sel.data[i]!;
      pic.data[i * 4 + 3] = (pic.data[i * 4 + 3]! * m) / 255;
      if (left) cutPixel(left.data, i * 4, m, fill);
    }
  else if (left) for (let i = 0; i < left.data.length; i += 4) cutPixel(left.data, i, 255, fill);
  if (left) raster.write(left, local.x, local.y);
  const id = newLayerId(idsOf(s.photo));
  const made = pixelLayerOf(
    s,
    { id, name: nextLayerName('Layer', s.photo.layers) },
    pic,
    rect.x,
    rect.y,
  );
  commitNewLayer(
    s,
    cut ? 'Layer Via Cut' : 'Layer Via Copy',
    made,
    layer.id,
    cut ? [{ layerId: layer.id, target: 'layer' }] : [],
  );
  return null;
}

/** A picture dropped, pasted or placed: a new pixel layer above the active one, centred (or where it
 *  was copied, `at`), scaled down to fit the photo when larger. Answers the new layer's id. */
export function placePicture(
  s: PhotoSession,
  pic: Raster,
  name: string,
  at?: { x: number; y: number },
  label = 'Place Picture',
): string {
  const { width: W, height: H } = s.photo;
  let fitted = pic;
  if (!at && (pic.width > W || pic.height > H)) {
    const k = Math.min(W / pic.width, H / pic.height);
    fitted = resizeRaster(
      pic,
      Math.max(1, Math.round(pic.width * k)),
      Math.max(1, Math.round(pic.height * k)),
      'bicubic',
    );
  }
  const x = at?.x ?? Math.round((W - fitted.width) / 2);
  const y = at?.y ?? Math.round((H - fitted.height) / 2);
  const id = newLayerId(idsOf(s.photo));
  const layer = pixelLayerOf(s, { id, name: nextLayerName(name, s.photo.layers) }, fitted, x, y);
  commitNewLayer(s, label, layer, s.active ?? undefined);
  return id;
}

/** A new adjustment layer above the active one (clipped to it with `clip`). */
export function newAdjustmentLayer(s: PhotoSession, id: AdjustmentId, clip = false): string {
  const def = ADJUSTMENTS[id];
  const layer: PhotoLayer = {
    id: newLayerId(idsOf(s.photo)),
    name: nextLayerName(def.name, s.photo.layers),
    layerKind: 'adjustment',
    adjustment: { id, params: structuredClone(def.defaults) },
    ...(clip ? { clip: true as const } : {}),
  };
  // Masked by the selection when there is one (photo-adjustments.md "The Adjust tab"): the layer and its
  // mask one edit.
  if (s.selection) {
    s.replacePixels(layer.id, 'mask', selectionMaskRaster(s.selection, photoRect(s.photo)));
    const add = once(layer.id, (p) =>
      addLayer(p, { ...layer, mask: { pixels: { tiles: {} } } }, s.active ?? undefined),
    );
    s.preview(add(s.photo));
    s.active = layer.id;
    s.commitPixels(def.name, [{ layerId: layer.id, target: 'mask' }], add);
    return layer.id;
  }
  s.commitStack(addLayer(s.photo, layer, s.active ?? undefined), def.name);
  s.active = layer.id;
  return layer.id;
}

/** A new fill layer above the active one. */
export function newFillLayer(s: PhotoSession, fill: FillLayer['fill']): string {
  const stem = fill.kind === 'solid' ? 'Colour Fill' : 'Gradient Fill';
  const layer: FillLayer = {
    id: newLayerId(idsOf(s.photo)),
    name: nextLayerName(stem, s.photo.layers),
    layerKind: 'fill',
    fill,
  };
  s.commitStack(addLayer(s.photo, layer, s.active ?? undefined), stem);
  s.active = layer.id;
  return layer.id;
}

/** Create / Release Clipping Mask. */
export function toggleClip(s: PhotoSession, id: string): string | null {
  const layer = s.layer(id);
  if (!layer) return null;
  const locked = settingsLocked(layer);
  if (locked) return locked;
  s.commitStack(
    setLayer(s.photo, id, { clip: layer.clip ? undefined : true }),
    layer.clip ? 'Release Clipping Mask' : 'Create Clipping Mask',
  );
  return null;
}

// The gallery picture an element places (docs/specs/009-elements/quote.md "The slots", images.md): an image's, and a
// quote's portrait photo. Every reader that gathers a tab's pictures (exports, thumbnails, offline copies, the
// reference index's client mirror) asks this rather than `type === 'image'`, so a quote's photo is kept, embedded and
// taken offline exactly as an image's is.

import type { Element } from './index';

/** The picture `el` places, or null. */
export function elementImageId(el: Element): string | null {
  if (el.type === 'image') return el.imageId;
  if (el.type === 'shape' && el.shape === 'quote' && typeof el.imageId === 'string' && el.imageId)
    return el.imageId;
  return null;
}

/** Every picture `elements` place, in order, each once. */
export function elementsImageIds(elements: readonly Element[]): string[] {
  const ids = new Set<string>();
  for (const el of elements) {
    const id = elementImageId(el);
    if (id) ids.add(id);
  }
  return [...ids];
}

/** The picture an image's cut-out was made from (liveworkspace/docs/specs/011-workbench/remove-background.md), or null. */
export function elementOriginalImageId(el: Element): string | null {
  return el.type === 'image' && typeof el.originalImageId === 'string' && el.originalImageId
    ? el.originalImageId
    : null;
}

/** Every picture `elements` hold, each once: the ones they place, then the originals Restore Original can put back.
 *  An offline copy embeds them all, and a delete offers them all (images.md "Deleting an unused picture"). Readers
 *  that draw (exports, thumbnails) read `elementsImageIds`: an original is never drawn. */
export function elementsHeldImageIds(elements: readonly Element[]): string[] {
  const ids = new Set(elementsImageIds(elements));
  for (const el of elements) {
    const original = elementOriginalImageId(el);
    if (original) ids.add(original);
  }
  return [...ids];
}

/** `el` with its pictures swapped through `mapping` (an offline copy's gallery id to data: URI, and back): the one it
 *  places and an image's original. */
export function withMappedImageId<E extends Element>(
  el: E,
  mapping: ReadonlyMap<string, string>,
): E {
  const id = elementImageId(el);
  if (!id) return el;
  const next = mapping.get(id);
  const original = elementOriginalImageId(el);
  const nextOriginal = original ? mapping.get(original) : undefined;
  if ((!next || next === id) && (!nextOriginal || nextOriginal === original)) return el;
  return {
    ...el,
    ...(next && next !== id ? { imageId: next } : {}),
    ...(nextOriginal && nextOriginal !== original ? { originalImageId: nextOriginal } : {}),
  };
}

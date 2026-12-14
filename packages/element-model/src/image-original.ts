// The picture a cut-out was made from (liveworkspace/docs/specs/011-workbench/remove-background.md "The field"): an
// image element's `originalImageId`, which Remove Background sets and Restore Original puts back. Read structurally,
// so every product's element union passes in as it is. Like `imageId` it is a gallery id or, in an Offline item, a
// `data:` URI: an offline copy embeds it, Sync uploads it, and a delete offers it (each app's images.md).

type MaybeCutout = { type: string; originalImageId?: unknown };

/** The picture an image's cut-out was made from, or null. */
export function originalImageIdOf(el: MaybeCutout): string | null {
  return el.type === 'image' && typeof el.originalImageId === 'string' && el.originalImageId
    ? el.originalImageId
    : null;
}

/** The originals the cut-outs among `elements` can restore, each once. */
export function originalImageIds(elements: readonly MaybeCutout[]): string[] {
  const ids = new Set<string>();
  for (const el of elements) {
    const id = originalImageIdOf(el);
    if (id) ids.add(id);
  }
  return [...ids];
}

/** `el` with its original swapped through `mapping` (an offline copy's gallery id to its data: URI, and back). */
export function withMappedOriginalImageId<E extends MaybeCutout>(
  el: E,
  mapping: ReadonlyMap<string, string>,
): E {
  const id = originalImageIdOf(el);
  const next = id ? mapping.get(id) : undefined;
  return next && next !== id ? { ...el, originalImageId: next } : el;
}

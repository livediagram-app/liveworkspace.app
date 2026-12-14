// What a reference to a gallery image is, in every product's api (each product's docs/specs/009-elements/images.md,
// "Reference index"): a top-level `type: 'image'` element whose `imageId` names a gallery row (or a `type: 'shape'`
// one carrying a photo in `imageId`, livedocuments' quote portrait, docs/specs/009-elements/quote.md), or a top-level
// Page whose `background.fill` is a picture (`kind: 'image'`) naming one
// (docs/specs/007-editor/pages-mode.md "Image backgrounds"), or a tab's top-level `cover` whose `imageId` names one
// (liveknowledge's docs/specs/030-knowledgebase/page-surface.md "The cover"). A product without pages or covers hands
// in none. An image element's `originalImageId`, the picture a cut-out was made from, is one too.
// The SQL twin of this extractor lives in each api's db/image-refs.ts; a parity test
// holds the two to one corpus, because a reference either one misses is an
// image the retention sweep would reap.

import { isGalleryImageId } from '@liveworkspace/media';

// What a gallery id is lives with the media contract (@liveworkspace/media gallery-id.ts), so an editor's placement
// claims read ids by the same rule; still importable from here for the apps' reference index.
export { IMAGE_REF_ID_MAX_LENGTH, isGalleryImageId } from '@liveworkspace/media';

// A page's picture id, when its background is one.
function pageImageId(page: unknown): unknown {
  if (typeof page !== 'object' || page === null) return undefined;
  const background = (page as { background?: unknown }).background;
  if (typeof background !== 'object' || background === null) return undefined;
  const fill = (background as { fill?: unknown }).fill;
  if (typeof fill !== 'object' || fill === null) return undefined;
  const { kind, imageId } = fill as { kind?: unknown; imageId?: unknown };
  return kind === 'image' ? imageId : undefined;
}

// Distinct, in document order: the elements' images, then the pages' pictures, then the cover's. Takes `unknown`
// because the copy path hands it whatever a stored body parsed to.
export function imageRefIds(elements: unknown, pages?: unknown, cover?: unknown): string[] {
  const ids = new Set<string>();
  if (Array.isArray(elements)) {
    for (const el of elements) {
      if (typeof el !== 'object' || el === null) continue;
      const { type, imageId, originalImageId } = el as {
        type?: unknown;
        imageId?: unknown;
        originalImageId?: unknown;
      };
      if ((type === 'image' || type === 'shape') && isGalleryImageId(imageId)) ids.add(imageId);
      // The picture a cut-out was made from (liveworkspace/docs/specs/011-workbench/remove-background.md): kept while
      // Restore Original can put it back.
      if (type === 'image' && isGalleryImageId(originalImageId)) ids.add(originalImageId);
    }
  }
  if (Array.isArray(pages)) {
    for (const page of pages) {
      const imageId = pageImageId(page);
      if (isGalleryImageId(imageId)) ids.add(imageId);
    }
  }
  if (typeof cover === 'object' && cover !== null) {
    const { imageId } = cover as { imageId?: unknown };
    if (isGalleryImageId(imageId)) ids.add(imageId);
  }
  return [...ids];
}

const IMAGE_ID_IN_TEXT = /"(?:imageId|originalImageId)"\s*:\s*"((?:[^"\\]|\\.)*)"/g;

// For a body that won't parse: every string after an "imageId" (or an "originalImageId") key counts,
// image element or not. Over-counting keeps bytes; under-counting loses them. A body with an original always has an
// "imageId" too (the cut-out), so the prechecks below still hold.
export function imageRefIdsFromText(data: string): string[] {
  const ids = new Set<string>();
  for (const match of data.matchAll(IMAGE_ID_IN_TEXT)) {
    const id = match[1];
    if (isGalleryImageId(id)) ids.add(id);
  }
  return [...ids];
}

// A body with no "imageId" key text places no image, so it skips the parse.
export function imageRefIdsFromData(data: string): string[] {
  if (!data.includes('"imageId"')) return [];
  let parsed: unknown;
  try {
    parsed = JSON.parse(data);
  } catch {
    return imageRefIdsFromText(data);
  }
  if (typeof parsed !== 'object' || parsed === null) return [];
  const body = parsed as { elements?: unknown; pages?: unknown; cover?: unknown };
  return imageRefIds(body.elements, body.pages, body.cover);
}

// ---------- A tab-scoped writer's placements ----------------------------------------------------------------------
// Each product's docs/specs/009-elements/images.md "A tab-scoped writer places only its own pictures": the byte read
// serves a tab-scoped link the images its tab places, so a scoped save that names an image only another tab places
// would make it its tab's. Its save keeps an image its tab already places or one the writer uploaded; the rest go.

type ImageBody = { elements: unknown; pages?: unknown; cover?: unknown };

/**
 * The image ids a tab-scoped writer's save names that it may not place: not in the stored tab (`stored`), and not the
 * writer's own upload. Owners are asked (`ownersOf`, the product's `image_owners` cache over the media service) only
 * for ids new to the tab, so a save placing nothing new costs no read.
 */
export async function foreignImageIds(args: {
  body: ImageBody;
  stored: ImageBody | null;
  ownersOf: (ids: readonly string[]) => Promise<Map<string, string>>;
  writer: () => Promise<string>;
}): Promise<Set<string>> {
  const held = new Set(
    args.stored ? imageRefIds(args.stored.elements, args.stored.pages, args.stored.cover) : [],
  );
  const fresh = imageRefIds(args.body.elements, args.body.pages, args.body.cover).filter(
    (id) => !held.has(id),
  );
  if (fresh.length === 0) return new Set();
  const [owners, writer] = await Promise.all([args.ownersOf(fresh), args.writer()]);
  return new Set(fresh.filter((id) => (owners.get(id) ?? '') !== writer || writer === ''));
}

/**
 * A body without the images in `drop`: an image element naming one goes; a shape's photo, a cut-out's original, a
 * page's picture fill and the cover lose the field. Anything else is kept as it is.
 */
export function withoutImageIds<B extends ImageBody>(body: B, drop: ReadonlySet<string>): B {
  if (drop.size === 0) return body;
  const out: B = { ...body };
  if (Array.isArray(body.elements)) {
    out.elements = body.elements.flatMap((el: unknown) => {
      if (typeof el !== 'object' || el === null) return [el];
      const { type, imageId, originalImageId } = el as Record<string, unknown>;
      if (type === 'image' && typeof imageId === 'string' && drop.has(imageId)) return [];
      const next = { ...(el as Record<string, unknown>) };
      if (type === 'shape' && typeof imageId === 'string' && drop.has(imageId)) delete next.imageId;
      if (type === 'image' && typeof originalImageId === 'string' && drop.has(originalImageId)) {
        delete next.originalImageId;
      }
      return [next];
    });
  }
  if (Array.isArray(body.pages)) {
    out.pages = body.pages.map((page: unknown) => {
      const imageId = pageImageId(page);
      if (typeof imageId !== 'string' || !drop.has(imageId)) return page;
      const p = page as { background: Record<string, unknown> };
      const { fill: _fill, ...background } = p.background;
      void _fill;
      return { ...p, background };
    });
  }
  if (typeof body.cover === 'object' && body.cover !== null) {
    const { imageId } = body.cover as { imageId?: unknown };
    if (typeof imageId === 'string' && drop.has(imageId)) delete out.cover;
  }
  return out;
}

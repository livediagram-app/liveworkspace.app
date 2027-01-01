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

import { isGalleryImageId, isOwnPicture, type GalleryTeamClaim } from '@liveworkspace/media';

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

export type ImageBody = { elements: unknown; pages?: unknown; cover?: unknown };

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
  // The writer's teams, as their token names them: which space's gallery is their own (isOwnPicture).
  teams: readonly GalleryTeamClaim[] | null;
}): Promise<Set<string>> {
  const held = new Set(
    args.stored ? imageRefIds(args.stored.elements, args.stored.pages, args.stored.cover) : [],
  );
  const fresh = imageRefIds(args.body.elements, args.body.pages, args.body.cover).filter(
    (id) => !held.has(id),
  );
  if (fresh.length === 0) return new Set();
  const [owners, writer] = await Promise.all([args.ownersOf(fresh), args.writer()]);
  return new Set(fresh.filter((id) => !isOwnPicture(owners.get(id), writer, args.teams)));
}

/** The answer to a tab-scoped changeset or revert naming a picture beyond its tab: it lands whole or not at all. */
export function foreignImageRefusal(): {
  status: 403;
  body: { error: 'foreign_image'; message: string };
} {
  return {
    status: 403,
    body: {
      error: 'foreign_image',
      message:
        'a link to one tab can place only a picture its tab already shows or one you uploaded, not another tab’s',
    },
  };
}

/**
 * A body without the images in `drop`: an image element naming one goes; a shape's photo, a cut-out's original, a
 * page's picture fill and the cover lose the field. Anything else is kept as it is.
 */
export function withoutImageIds<B extends ImageBody>(body: B, drop: ReadonlySet<string>): B {
  if (drop.size === 0) return body;
  // Set membership answers false for anything not a string, so no field needs its type checked first.
  const dropped = (id: unknown) => drop.has(id as string);
  const out: B = { ...body };
  if (Array.isArray(body.elements)) {
    out.elements = body.elements.flatMap((el: unknown) => {
      const e = (el ?? {}) as Record<string, unknown>;
      if (e.type === 'image' && dropped(e.imageId)) return [];
      if (!dropped(e.imageId) && !dropped(e.originalImageId)) return [el];
      // A shape loses its photo; a cut-out keeps its own picture and loses only the original.
      const next = { ...e };
      if (dropped(e.imageId)) delete next.imageId;
      if (dropped(e.originalImageId)) delete next.originalImageId;
      return [next];
    });
  }
  if (Array.isArray(body.pages)) {
    out.pages = body.pages.map((page: unknown) => {
      if (!dropped(pageImageId(page))) return page;
      const p = page as { background: Record<string, unknown> };
      const { fill: _fill, ...background } = p.background;
      void _fill;
      return { ...p, background };
    });
  }
  if (dropped((body.cover as { imageId?: unknown } | null | undefined)?.imageId)) delete out.cover;
  return out;
}

// ---------- A tab-scoped session's room ops -----------------------------------------------------------------------
// The room half of the rule above: a scoped Editor's op relays to every peer, and an unscoped peer on the same tab
// applies it and saves it as its own, so the save's check never sees the scoped writer. The room cannot tell who
// uploaded a picture (no real identity reaches it), so it drops a scoped op naming a picture the item already knows
// (placed on another of its tabs, or granted) that the op's tab does not place. An id the item does not know yet
// relays: the writer's fresh upload, whose own save the check above then judges. That last case is the limit: an id
// unknown to the item that is not the writer's still reaches a peer's save.

// The picture ids an op names wherever a body places one (imageRefIds): an element of an `el` add or update, an
// `el` patch's fields, a whole `tab` op's elements, pages and cover, and a `tab-meta` patch's pages and cover.
// Every imageId and originalImageId counts, whatever the element's type: over-reading only asks about more ids.
export function imageIdsNamedByOp(op: unknown): string[] {
  if (typeof op !== 'object' || op === null) return [];
  const o = op as { kind?: unknown; op?: unknown; tab?: unknown; patch?: unknown };
  const ids = new Set<string>();
  const noteElement = (el: unknown) => {
    if (typeof el !== 'object' || el === null) return;
    const { imageId, originalImageId } = el as { imageId?: unknown; originalImageId?: unknown };
    if (isGalleryImageId(imageId)) ids.add(imageId);
    if (isGalleryImageId(originalImageId)) ids.add(originalImageId);
  };
  const noteBody = (body: unknown) => {
    if (typeof body !== 'object' || body === null) return;
    const { elements, pages, cover } = body as ImageBody;
    if (Array.isArray(elements)) for (const el of elements) noteElement(el);
    for (const id of imageRefIds([], pages, cover)) ids.add(id);
  };
  if (o.kind === 'el' && typeof o.op === 'object' && o.op !== null) {
    const inner = o.op as { element?: unknown; set?: unknown };
    noteElement(inner.element);
    noteElement(inner.set);
  } else if (o.kind === 'tab') noteBody(o.tab);
  else if (o.kind === 'tab-meta') noteBody(o.patch);
  return [...ids];
}

/** The slice of a Durable Object's SQL the room check reads: `image_refs` and `image_grants`. */
export type ImageRoomSql = {
  exec(query: string, ...bindings: unknown[]): { toArray(): unknown[] };
};

/**
 * Whether any of `ids` is a picture the item knows (placed on some tab, or granted) that `tabScope` does not place:
 * one indexed read, asked only for a scoped op naming a picture.
 */
export function namesForeignImage(
  sql: ImageRoomSql,
  tabScope: string,
  ids: readonly string[],
): boolean {
  if (ids.length === 0) return false;
  return (
    sql
      .exec(
        `SELECT 1 AS hit FROM json_each(?) AS asked
          WHERE (EXISTS (SELECT 1 FROM image_refs WHERE image_id = asked.value)
                 OR EXISTS (SELECT 1 FROM image_grants WHERE image_id = asked.value))
            AND NOT EXISTS (SELECT 1 FROM image_refs WHERE tab_id = ? AND image_id = asked.value)
          LIMIT 1`,
        JSON.stringify(ids),
        tabScope,
      )
      .toArray().length > 0
  );
}

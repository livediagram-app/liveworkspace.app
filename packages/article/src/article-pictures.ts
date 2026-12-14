// Gallery pictures in an article's writing, as an agent's Markdown names them (liveknowledge/docs/specs/024-agents/
// knowledgebase-for-agents.md "Pictures in a page's Markdown"; livedocuments/docs/specs/024-agents/pages-for-agents.md
// "Pictures in an article's Markdown"). A picture is an object zone holding one image element and nothing else, read
// and written `![alt](<gallery id>)`. Which elements a zone holds, and where a page stands, are each product's layout
// (its document package's zoneCanvasRect, zoneMemberIds and layOutPages): the product passes them in. Pure.
import {
  ARTICLE_ZONE_MAX,
  ARTICLE_ZONE_MIN,
  type ArticleBlock,
  type ArticleFlow,
  type ArticleZoneBlock,
} from './article-flow';
import { articleToMarkdown, type ArticlePictureReader } from './article-markdown-io';
import {
  isGalleryPictureSrc,
  markdownPictures,
  pictureMarkdown,
  type MarkdownPicture,
} from './article-markdown-pictures';

/** What the picture code reads of an element: any product's element is one. */
export type PictureElementLike = {
  id: string;
  type: string;
  imageId?: unknown;
  alt?: unknown;
  naturalWidth?: unknown;
  naturalHeight?: unknown;
};

/** The picture a zone holds: the image element, its gallery id and its description. */
export type ZonePicture = { elementId: string; imageId: string; alt: string };

/** A gallery picture's size in pixels, by its id. */
export type PictureSizes = ReadonlyMap<string, { width: number; height: number }>;

/** The gallery ids the Markdown names (outside code) that no image element shows yet, each once, in order. */
export function newPictureIds(
  markdown: string,
  elements: readonly PictureElementLike[] = [],
): string[] {
  if (!markdown.includes('![')) return [];
  const shown = new Set(
    elements.flatMap((el) =>
      el.type === 'image' && typeof el.imageId === 'string' ? [el.imageId] : [],
    ),
  );
  const ids = markdownPictures(markdown, isGalleryPictureSrc).map((p) => p.src);
  return [...new Set(ids)].filter((id) => !shown.has(id));
}

/**
 * The zones of `flow` that hold one gallery picture and nothing else, by zone id. `membersOf` answers the ids of the
 * elements a zone holds (null for a zone with no place).
 */
export function zonePicturesOf(
  flow: ArticleFlow,
  elements: readonly PictureElementLike[],
  membersOf: (zone: ArticleZoneBlock) => ReadonlySet<string> | null,
): Map<string, ZonePicture> {
  const out = new Map<string, ZonePicture>();
  for (const zone of flow.blocks) {
    if (zone.type !== 'zone') continue;
    const members = membersOf(zone);
    if (members?.size !== 1) continue;
    const [id] = members;
    const el = elements.find((e) => e.id === id);
    if (el?.type !== 'image' || typeof el.imageId !== 'string' || !isGalleryPictureSrc(el.imageId))
      continue;
    out.set(zone.id, {
      elementId: el.id,
      imageId: el.imageId,
      alt: typeof el.alt === 'string' ? el.alt : '',
    });
  }
  return out;
}

/** The article's writing as Markdown, each zone of `pictures` written `![alt](<gallery id>)`. */
export function articleMarkdownWithZonePictures(
  flow: ArticleFlow,
  pictures: ReadonlyMap<string, ZonePicture>,
): string {
  if (pictures.size === 0) return articleToMarkdown(flow);
  return articleToMarkdown(flow, {
    zone: (zone) => {
      const picture = pictures.get(zone.id);
      return picture ? pictureMarkdown({ alt: picture.alt, src: picture.imageId }) : null;
    },
  });
}

// Parking: clear of the page and of each other (a zone is at most ARTICLE_ZONE_MAX on a side), as an import parks.
const PARK_X = -(ARTICLE_ZONE_MAX + 400);
const PARK_PITCH = ARTICLE_ZONE_MAX + 200;

const clampSide = (v: number) =>
  Math.round(Math.min(ARTICLE_ZONE_MAX, Math.max(ARTICLE_ZONE_MIN, v)));

/** The zone a picture takes: its own size, scaled down to the text's width and a zone's tallest, never grown. */
export function pictureZoneSize(
  picture: { width: number; height: number },
  textWidth: number,
): { width: number; height: number } {
  const scale = Math.min(1, textWidth / picture.width, ARTICLE_ZONE_MAX / picture.height);
  return { width: clampSide(picture.width * scale), height: clampSide(picture.height * scale) };
}

/** A picture to place: its gallery id, natural size and description. */
export type PlacedPicture = { imageId: string; width: number; height: number; alt?: string };

/** The image element a picture zone holds, in the shape every product's image element takes. */
export type PictureImageElement = {
  id: string;
  type: 'image';
  x: number;
  y: number;
  width: number;
  height: number;
  imageId: string;
  naturalWidth: number;
  naturalHeight: number;
  alt?: string;
  aspectLocked: true;
};

/**
 * A picture's zone block and its image element, parked beside the page (`page`: its id and where it stands on the
 * canvas) in slot `slot`, so no two zones of one write overlap: where the writing puts a zone is only known once it is
 * laid out (an import parks its pictures the same way, and the editor's first layout settles them).
 */
export function parkedPictureZone(
  page: { id: string; rect: { x: number; y: number } },
  textWidth: number,
  picture: PlacedPicture,
  ids: { block: string; element: string },
  slot: number,
): { zone: ArticleZoneBlock; image: PictureImageElement } {
  const size = pictureZoneSize(picture, textWidth);
  const at = { page: page.id, x: PARK_X, y: slot * PARK_PITCH };
  return {
    zone: { id: ids.block, type: 'zone', zone: 'object', align: 'left', ...size, at },
    image: {
      id: ids.element,
      type: 'image',
      x: page.rect.x + at.x,
      y: page.rect.y + at.y,
      ...size,
      imageId: picture.imageId,
      naturalWidth: picture.width,
      naturalHeight: picture.height,
      ...(picture.alt ? { alt: picture.alt } : {}),
      aspectLocked: true,
    },
  };
}

// The size the page already knows a picture at: an image element showing it, with its natural size.
function sizeShown(
  elements: readonly PictureElementLike[],
  imageId: string,
): { width: number; height: number } | undefined {
  for (const el of elements) {
    if (el.type !== 'image' || el.imageId !== imageId) continue;
    const { naturalWidth: width, naturalHeight: height } = el;
    if (typeof width === 'number' && typeof height === 'number' && width > 0 && height > 0)
      return { width, height };
  }
  return undefined;
}

export type PictureReading<T> = {
  reader: ArticlePictureReader;
  /** The tab with the new pictures' elements added. */
  tab: () => T;
  /** The first gallery id no size was found for; null when every picture was placed. */
  missing: () => string | null;
  /** The zones made, in order. */
  made: string[];
  /** The kept pictures' descriptions, by element id. */
  alts: Map<string, string>;
  /** A parking slot no zone of this write holds. */
  nextSlot: () => number;
};

/**
 * The reader of an agent's write: each `![alt](<gallery id>)` becomes a picture zone. With `shown` (a rewrite: the
 * zones that hold one picture), a picture the article already shows keeps its zone (its size, crop and place), in
 * the order the Markdown names it, its description set to the alt; any other takes a new zone `place` makes in the
 * next parking slot, sized from `sizes` (the api's read of the caller's gallery) or from the same picture elsewhere on
 * the tab. An id neither knows is left as words and named by `missing`, for the caller to refuse.
 */
export function articlePictureReader<T extends { elements: readonly PictureElementLike[] }>(opts: {
  tab: T;
  doc: ArticleFlow;
  sizes: PictureSizes;
  shown: ReadonlyMap<string, ZonePicture>;
  place: (
    tab: T,
    picture: PlacedPicture,
    block: string,
    slot: number,
  ) => { zone: ArticleZoneBlock; tab: T };
}): PictureReading<T> {
  const { doc, sizes, shown, place } = opts;
  let current = opts.tab;
  let missing: string | null = null;
  const byImage = new Map<string, string[]>();
  for (const [zone, picture] of shown)
    byImage.set(picture.imageId, [...(byImage.get(picture.imageId) ?? []), zone]);
  const zoneById = new Map(doc.blocks.map((b) => [b.id, b] as const));
  const made: string[] = [];
  const alts = new Map<string, string>();
  let slot = doc.blocks.filter((b) => b.type === 'zone').length;
  const block = (picture: MarkdownPicture, fresh: () => string): ArticleBlock | null => {
    const kept = byImage.get(picture.src)?.shift();
    if (kept) {
      alts.set(shown.get(kept)!.elementId, picture.alt);
      return zoneById.get(kept)!;
    }
    const size = sizes.get(picture.src) ?? sizeShown(current.elements, picture.src);
    if (!size) {
      missing ??= picture.src;
      return null;
    }
    const placed = place(
      current,
      { imageId: picture.src, ...size, ...(picture.alt ? { alt: picture.alt } : {}) },
      fresh(),
      slot++,
    );
    current = placed.tab;
    made.push(placed.zone.id);
    return placed.zone;
  };
  return {
    reader: { takes: isGalleryPictureSrc, block },
    tab: () => current,
    missing: () => missing,
    made,
    alts,
    nextSlot: () => slot++,
  };
}

/** The elements with each kept picture's description set to what the Markdown says (none for an empty alt). */
export function withPictureAlts<E extends PictureElementLike>(
  elements: readonly E[],
  alts: ReadonlyMap<string, string>,
): readonly E[] {
  if (alts.size === 0) return elements;
  let changed = false;
  const next = elements.map((el): E => {
    const alt = alts.get(el.id)?.trim();
    if (alt === undefined || el.type !== 'image' || (el.alt ?? '') === alt) return el;
    changed = true;
    if (alt) return { ...el, alt };
    const { alt: _gone, ...rest } = el;
    return rest as E;
  });
  return changed ? next : elements;
}

/** The picture refusal an agent's write answers when `missing` names an id: the same words in every product. */
export const pictureNotInGalleryMessage = (id: string): string =>
  `imageId ${JSON.stringify(id)} is not in your image gallery: list_images lists the pictures you can place, ` +
  "or write the picture's https URL for the tool to upload.";

// The pictures of an agent's write (docs/specs/024-agents/knowledgebase-for-agents.md "Pictures in a page's
// Markdown"): each `![alt](<gallery id>)` the article reader meets becomes a picture zone. In a rewrite, a picture the
// page already shows in a zone of its own keeps that zone (its size, crop and place), its description set to the alt
// (an append adds to the writing, so its pictures are new ones); any other
// takes a new zone parked as an append's picture is (section.ts), sized from `sizes` (the api's read of the caller's
// gallery) or from the same picture elsewhere on the page. An id neither knows is refused by the caller. Pure.
import {
  isGalleryPictureSrc,
  zonePictures,
  type ArticleBlock,
  type ArticleFlow,
  type ArticlePictureReader,
  type Element,
  type Tab,
  type ZonePicture,
} from '@liveknowledge/document';
import { pictureZone } from './section';

/** A gallery picture's size in pixels, by its id. */
export type PagePictureSizes = ReadonlyMap<string, { width: number; height: number }>;

type PictureReading = {
  reader: ArticlePictureReader;
  /** The tab with the new pictures' elements added. */
  tab: () => Tab;
  /** The first gallery id no size was found for; null when every picture was placed. */
  missing: () => string | null;
  /** The zones made, in order. */
  made: string[];
  /** The kept pictures' descriptions, by element id. */
  alts: Map<string, string>;
  /** A parking slot no zone of this write holds. */
  nextSlot: () => number;
};

// The size the page already knows a picture at: an image element showing it, with its natural size.
function sizeOnPage(tab: Tab, imageId: string): { width: number; height: number } | undefined {
  for (const el of tab.elements) {
    if (el.type !== 'image' || el.imageId !== imageId) continue;
    const { naturalWidth: width, naturalHeight: height } = el;
    if (typeof width === 'number' && typeof height === 'number' && width > 0 && height > 0)
      return { width, height };
  }
  return undefined;
}

export function pictureReader(
  tab: Tab,
  flow: string,
  doc: ArticleFlow,
  sizes: PagePictureSizes,
  { keep }: { keep: boolean },
): PictureReading {
  let current = tab;
  let missing: string | null = null;
  const shown = keep ? zonePictures(tab, doc) : new Map<string, ZonePicture>();
  // The zones showing each picture, to be kept in the order the Markdown names it.
  const byImage = new Map<string, string[]>();
  for (const [zone, picture] of shown)
    byImage.set(picture.imageId, [...(byImage.get(picture.imageId) ?? []), zone]);
  const zoneById = new Map(doc.blocks.map((b) => [b.id, b] as const));
  const made: string[] = [];
  const alts = new Map<string, string>();
  let slot = doc.blocks.filter((b) => b.type === 'zone').length;
  const block = (picture: { alt: string; src: string }, fresh: () => string) => {
    const kept = byImage.get(picture.src)?.shift();
    if (kept) {
      alts.set(shown.get(kept)!.elementId, picture.alt);
      return zoneById.get(kept) as ArticleBlock;
    }
    const size = sizes.get(picture.src) ?? sizeOnPage(current, picture.src);
    if (!size) {
      missing ??= picture.src;
      return null;
    }
    const placed = pictureZone(
      current,
      flow,
      doc,
      { imageId: picture.src, ...size, ...(picture.alt ? { alt: picture.alt } : {}) },
      { block: fresh },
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

/** The tab with each kept picture's description set to what the Markdown says (none for an empty alt). */
export function withPictureAlts(tab: Tab, alts: ReadonlyMap<string, string>): Tab {
  if (alts.size === 0) return tab;
  let changed = false;
  const elements = tab.elements.map((el): Element => {
    const alt = alts.get(el.id)?.trim();
    if (alt === undefined || el.type !== 'image' || (el.alt ?? '') === alt) return el;
    changed = true;
    if (alt) return { ...el, alt };
    const { alt: _gone, ...rest } = el;
    return rest;
  });
  return changed ? { ...tab, elements } : tab;
}

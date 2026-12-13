// The pictures of an agent's article write (docs/specs/024-agents/pages-for-agents.md "Pictures in an article's
// Markdown"): @liveworkspace/article's articlePictureReader over this app's page layout. Each `![alt](<gallery id>)`
// the article reader meets becomes a picture zone, parked beside the article's first page as an import parks its
// pictures, for the editor's first layout to settle; in a rewrite, a picture the article already shows in a zone of
// its own keeps that zone. Pure.
import {
  articleMarginPx,
  articlePictureReader,
  layOutPages,
  pageDimensions,
  pagesOf,
  parkedPictureZone,
  withPictureAlts as withElementAlts,
  zonePictures,
  type ArticleFlow,
  type Element,
  type ImageElement,
  type PictureReading,
  type PictureSizes,
  type Tab,
} from '@livedocuments/document';

export function pictureReader(
  tab: Tab,
  flow: string,
  doc: ArticleFlow,
  sizes: PictureSizes,
  { keep, element }: { keep: boolean; element?: () => string },
): PictureReading<Tab> {
  return articlePictureReader({
    tab,
    doc,
    sizes,
    // An append adds to the writing, so its pictures are new ones.
    shown: keep ? zonePictures(tab, doc) : new Map(),
    place: (current, picture, block, slot) => {
      const laid = layOutPages(pagesOf(current));
      const page = laid.find((p) => p.flow === flow) ?? laid[0]!;
      const textWidth = pageDimensions(page).width - 2 * articleMarginPx(doc.style);
      const { zone, image } = parkedPictureZone(
        page,
        textWidth,
        picture,
        { block, element: element?.() ?? crypto.randomUUID() },
        slot,
      );
      const elements: Element[] = [...current.elements, image as ImageElement];
      return { zone, tab: { ...current, elements } };
    },
  });
}

/** The tab with each kept picture's description set to what the Markdown says (none for an empty alt). */
export function withPictureAlts(tab: Tab, alts: ReadonlyMap<string, string>): Tab {
  const elements = withElementAlts(tab.elements, alts);
  return elements === tab.elements ? tab : { ...tab, elements: [...elements] };
}

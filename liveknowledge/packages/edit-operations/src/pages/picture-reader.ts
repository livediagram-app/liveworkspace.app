// The pictures of an agent's write (docs/specs/024-agents/knowledgebase-for-agents.md "Pictures in a page's
// Markdown"): @liveworkspace/article's articlePictureReader over this app's page layout. Each `![alt](<gallery id>)`
// the article reader meets becomes a picture zone, parked as an append's picture is (section.ts) and settled by the
// write; in a rewrite, a picture the page already shows in a zone of its own keeps that zone. Pure.
import {
  articlePictureReader,
  withPictureAlts as withElementAlts,
  zonePictures,
  type ArticleFlow,
  type PictureReading,
  type PictureSizes,
  type Tab,
} from '@liveknowledge/document';
import { pictureZone } from './section';

/** A gallery picture's size in pixels, by its id. */
export type PagePictureSizes = PictureSizes;

export function pictureReader(
  tab: Tab,
  flow: string,
  doc: ArticleFlow,
  sizes: PagePictureSizes,
  { keep }: { keep: boolean },
): PictureReading<Tab> {
  return articlePictureReader({
    tab,
    doc,
    sizes,
    // An append adds to the writing, so its pictures are new ones.
    shown: keep ? zonePictures(tab, doc) : new Map(),
    place: (current, picture, block, slot) =>
      pictureZone(current, flow, doc, picture, { block: () => block }, slot),
  });
}

/** The tab with each kept picture's description set to what the Markdown says (none for an empty alt). */
export function withPictureAlts(tab: Tab, alts: ReadonlyMap<string, string>): Tab {
  const elements = withElementAlts(tab.elements, alts);
  return elements === tab.elements ? tab : { ...tab, elements: [...elements] };
}

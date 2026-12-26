// An append's place and picture (liveworkspace/docs/specs/004-index/send-to-knowledge.md "The section"; this app's
// docs/specs/013-workspace/send-to-knowledge.md): where the blocks written under a heading go, and the picture placed
// after them, as an object zone holding an image element. Where the writing puts a zone is only known once the editor
// lays it out, so the zone is made parked as an import's pictures are (office-import build-article.ts), its image
// exactly there, and once the writing is in, placed where the layout estimate puts it on a continuous page
// (withPictureZonePlaced), so a Viewer reads it in place before any Editor lays the page out. Pure.
import type { ArticleWritePicture } from '@liveknowledge/api-schema';
import {
  articleMarginPx,
  layOutPages,
  nextArticleBlockId,
  pageDimensions,
  pagesOf,
  parkedPictureZone,
  parseInline,
  pictureZoneSize,
  withPictureZonePlaced,
  withoutClosingHashes,
  type ArticleBlock,
  type ArticleFlow,
  type ArticleZoneBlock,
  type Element,
  type Tab,
} from '@liveknowledge/document';

const HEADING_LEVEL = { h1: 1, h2: 2, h3: 3 } as const;

/** The zone a picture takes (@liveworkspace/article article-pictures). */
export { pictureZoneSize };

/** A block's heading level, 1 to 3; null for any other block. */
export function headingLevel(block: ArticleBlock): 1 | 2 | 3 | null {
  if (block.type !== 'paragraph' || !block.style) return null;
  return block.style in HEADING_LEVEL
    ? HEADING_LEVEL[block.style as keyof typeof HEADING_LEVEL]
    : null;
}

/** A block's words, as the person reads them. */
export const blockText = (block: ArticleBlock): string =>
  'runs' in block ? block.runs.map((r) => r.text).join('') : '';

const key = (s: string) => s.toLowerCase().replace(/\s+/g, ' ').trim();

/** The line a write's Markdown marks its picture's place with: `[picture]` on a line of its own. */
export const PICTURE_MARK = '[picture]';

/** Whether a written block is the picture's mark. */
export const isPictureMark = (block: ArticleBlock): boolean =>
  block.type === 'paragraph' && !block.style && blockText(block).trim() === PICTURE_MARK;

/** The article's headings, in order: what a picker offers to write under. */
export function articleHeadings(
  flow: ArticleFlow,
): { id: string; level: 1 | 2 | 3; text: string }[] {
  return flow.blocks.flatMap((b) => {
    const level = headingLevel(b);
    const text = blockText(b).trim();
    return level && text ? [{ id: b.id, level, text }] : [];
  });
}

/**
 * Where blocks written under `after` go: the index just past the end of that heading's part (before the next heading
 * of the same or a higher level, else the end). `after` is the heading's block id, else its words (the first heading
 * that reads so, case and spacing aside), or the Markdown line that writes it. Null when no heading matches.
 */
export function sectionEndOf(blocks: readonly ArticleBlock[], after: string): number | null {
  let at = blocks.findIndex((b) => b.id === after && headingLevel(b) !== null);
  if (at < 0) {
    // Its words, or the line read_page shows it as (`## 1\. Set Up`): the Markdown escapes some of its characters.
    const read = parseInline(withoutClosingHashes(after.replace(/^#{1,6}\s+/, '')));
    const wants = [after, read.map((r) => r.text).join('')].map(key);
    for (const want of wants) {
      if (at >= 0) break;
      at = blocks.findIndex((b) => headingLevel(b) !== null && key(blockText(b)) === want);
    }
  }
  if (at < 0) return null;
  const level = headingLevel(blocks[at]!)!;
  for (let i = at + 1; i < blocks.length; i++) {
    const next = headingLevel(blocks[i]!);
    if (next !== null && next <= level) return i;
  }
  return blocks.length;
}

/**
 * The picture's zone block (to sit among the written blocks) and the tab with its image element added, parked beside
 * the article's first page in a slot no other zone of the article holds (`slot`, when one write places several).
 */
export function pictureZone(
  tab: Tab,
  flow: string,
  doc: ArticleFlow,
  picture: ArticleWritePicture,
  ids: { block?: () => string; element?: () => string } = {},
  slot = doc.blocks.filter((b) => b.type === 'zone').length,
): { zone: ArticleZoneBlock; tab: Tab } {
  const laid = layOutPages(pagesOf(tab));
  const page = laid.find((p) => p.flow === flow) ?? laid[0]!;
  const textWidth = pageDimensions(page).width - 2 * articleMarginPx(doc.style);
  const { zone, image } = parkedPictureZone(
    page,
    textWidth,
    picture,
    {
      block: ids.block?.() ?? nextArticleBlockId(),
      element: ids.element?.() ?? crypto.randomUUID(),
    },
    slot,
  );
  const elements: Element[] = [...tab.elements, image];
  return { zone, tab: { ...tab, elements } };
}

/** Where the writing puts a picture's zone (`@liveknowledge/document`, shared with the imports). */
export { withPictureZonePlaced };

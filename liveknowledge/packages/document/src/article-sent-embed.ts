// What a send made, embedded back under its words (docs/specs/030-knowledgebase/links-and-embeds.md "What a send
// made", Work Tracker 1619): a second send of the same words to the same file adds no second embed when the block
// after them already embeds it. Pure.
import { articlesOf } from '@liveworkspace/article/article-flow';
import { zoneCanvasRect, zoneMemberIds } from './article-zones';
import { liveEmbedOf } from './live-embed-of';
import { layOutPages, pagesOf } from './page';
import type { Tab } from './index';

/** Whether the block after `blockId` in the article `flow` is a zone holding a live embed of the item `itemId`. */
export function sentEmbedBelow(
  tab: Pick<Tab, 'elements'> & { pages?: unknown; articles?: unknown },
  flow: string,
  blockId: string,
  itemId: string,
): boolean {
  const blocks = articlesOf(tab)[flow]?.blocks ?? [];
  const at = blocks.findIndex((b) => b.id === blockId);
  const next = at >= 0 ? blocks[at + 1] : undefined;
  if (next?.type !== 'zone') return false;
  const rect = zoneCanvasRect(
    layOutPages(pagesOf(tab)).filter((p) => p.flow === flow),
    next,
  );
  if (!rect) return false;
  const members = zoneMemberIds(tab.elements, rect);
  return tab.elements.some((el) => members.has(el.id) && liveEmbedOf(el)?.itemId === itemId);
}

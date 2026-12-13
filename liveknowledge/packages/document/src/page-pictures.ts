// A page's pictures as an agent's Markdown names them (docs/specs/024-agents/knowledgebase-for-agents.md "Pictures in a
// page's Markdown"): `![alt](<gallery id>)` for each zone of the writing that holds one picture and nothing else, read
// and written with @liveworkspace/article's article-pictures over this package's layout. Pure.
import type { ArticleFlow } from '@liveworkspace/article/article-flow';
import {
  articleMarkdownWithZonePictures,
  zonePicturesOf,
  type ZonePicture,
} from '@liveworkspace/article/article-pictures';
import { zoneCanvasRect, zoneMemberIds } from './article-zones';
import { layOutPages, pagesOf } from './page';
import type { Tab } from './index';

/** The zones of the article `flow` that hold one gallery picture and nothing else, by zone id. */
export function zonePictures(
  tab: Pick<Tab, 'elements' | 'pages'>,
  flow: ArticleFlow,
): Map<string, ZonePicture> {
  if (!flow.blocks.some((b) => b.type === 'zone')) return new Map();
  const laid = layOutPages(pagesOf(tab));
  return zonePicturesOf(flow, tab.elements, (zone) => {
    const rect = zoneCanvasRect(laid, zone);
    return rect ? zoneMemberIds(tab.elements, rect) : null;
  });
}

/** The article's writing as Markdown, each zone holding one picture written `![alt](<gallery id>)`. */
export function articleMarkdownWithPictures(
  tab: Pick<Tab, 'elements' | 'pages'>,
  flow: ArticleFlow,
): string {
  return articleMarkdownWithZonePictures(flow, zonePictures(tab, flow));
}

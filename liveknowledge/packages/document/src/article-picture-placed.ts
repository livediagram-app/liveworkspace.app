// A picture zone placed where the writing puts it, without a browser to lay the page out (an import's pictures, an
// agent's write): from the layout estimate on a continuous page, so a page opened in read mode (a locked lens that
// writes nothing, docs/specs/030-knowledgebase/blueprints/continuous-page.md "Who settles it, and when"), a Viewer, an
// embed and a published page all show the picture in its box before any Editor lays the page out. Pure.
import { articlesOf } from '@liveworkspace/article/article-flow';
import { estimateArticle } from './article-layout-estimate';
import { articleMarginPx } from './article-style';
import { withZonesSettled } from './article-zones';
import { layOutPages, pagesOf } from './page';
import { isContinuousPage } from './page-sizes';
import type { Tab } from './tab-type';

/**
 * The tab with the zones `zoneIds` of the article `flow` (and the pictures in them) moved from their parking places to where
 * the writing puts it: the zone's top as the layout estimate sets it (estimateArticle's zoneTops, margins collapsing
 * as the stylesheet's do), at the column's left, on the editor's half-pixel grid, so the editor's first layout finds
 * it already settled. A paper page, or a zone the article does not hold, keeps its parking place for the editor's
 * first layout to settle.
 */
export function withPictureZonePlaced(
  tab: Tab,
  flow: string,
  zoneIds: string | readonly string[],
): Tab {
  const ids = typeof zoneIds === 'string' ? [zoneIds] : zoneIds;
  const doc = articlesOf(tab)[flow];
  const laid = layOutPages(pagesOf(tab));
  const page = laid.find((p) => p.flow === flow);
  if (ids.length === 0 || !doc || !page || !isContinuousPage(page)) return tab;
  // One estimate for them all: each zone's top is read from the same layout.
  const tops = estimateArticle(tab, flow, laid, '#000000').zoneTops;
  const x = articleMarginPx(doc.style);
  const settled = ids.flatMap((id) => {
    const top = tops?.get(id);
    return top === undefined ? [] : [{ id, index: 0, x, y: Math.round(top * 2) / 2 }];
  });
  return settled.length ? withZonesSettled(tab, flow, settled) : tab;
}

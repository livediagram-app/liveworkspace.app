// What a send made, written to the page as stored while it is drawn through the narrow view
// (docs/specs/030-knowledgebase/links-and-embeds.md "What a send made"; blueprints/page-surface.md "The narrow view").
// The narrow view lowers every change back to the stored page and keeps each stored zone where it stood, so a settle
// measured in this window never reaches the stored page, and the new zone would keep this window's place, over the
// stored zones below it. Reading (no draft to write into), the embed is written to the stored page directly instead: the
// new zone placed by the nearest zone above it (its stored place less its drawn one), and every later zone with its
// elements, and the page, moved down by what the zone takes. Pure.
import {
  articlesOf,
  isContinuousPage,
  layOutPages,
  pagesOf,
  withArticlePageHeight,
  withElementsIntoZone,
  withElementsMoved,
  zoneCanvasRect,
  zoneMemberIds,
  type zonePlanFor,
  type ArticleBlock,
  type ArticleZoneBlock,
  type Element,
  type Tab,
} from '@liveknowledge/document';
import { articleTextBox } from '@/lib/article/article-flow-geometry';

/** Where the writing put the zone in this window: its id, page index and spot, every zone as drawn now (with its
 *  drawn height), and how much the writing grew, canvas px. */
export type DrawnLanding = {
  id: string;
  index: number;
  x: number;
  y: number;
  zones: readonly { id: string; index: number; x: number; y: number; height: number }[];
  grown: number;
};

/** The embed for a text width: the element and the zone plan it stands in. */
export type MakeEmbed = (
  textWidth: number,
  textHeight: number,
) => { el: Element; plan: ReturnType<typeof zonePlanFor> };

/**
 * The stored tab with the send's embed under `blockId`: its zone after that block at a stored place, every later zone
 * on its page and their elements moved down by the zone and its room, the continuous page as much taller. The same
 * tab when the article, the block or its page is gone.
 */
export function withSentEmbedStored(
  real: Tab,
  flow: string,
  blockId: string,
  landed: DrawnLanding,
  make: MakeEmbed,
): Tab {
  const doc = articlesOf(real)[flow];
  const laid = layOutPages(pagesOf(real));
  const pages = laid.filter((p) => p.flow === flow);
  const page = pages[landed.index] ?? pages[0];
  const at = doc ? doc.blocks.findIndex((b) => b.id === blockId) : -1;
  if (!doc || !page || at < 0) return real;
  const box = articleTextBox(laid, flow, doc.style);
  const { el, plan } = make(box.width, box.height);
  const drawn = new Map(landed.zones.map((z) => [z.id, z]));
  const isZone = (
    b: ArticleBlock,
  ): b is ArticleZoneBlock & { at: NonNullable<ArticleZoneBlock['at']> } =>
    b.type === 'zone' && b.at !== undefined && b.at.page === page.id;
  // The nearest zone above, drawn and stored: how far this window's places stand from the stored ones there.
  const above = doc.blocks
    .slice(0, at + 1)
    .filter(isZone)
    .reverse()
    .find((b) => drawn.has(b.id));
  const shown = above ? drawn.get(above.id)! : null;
  const dx = above && shown ? above.at.x - shown.x : 0;
  const dy = above && shown ? above.at.y - shown.y : 0;
  // The room the zone takes beyond its own height: its margins, as drawn here.
  const own = drawn.get(landed.id);
  const room = Math.max(0, landed.grown - (own ? own.height : plan.height));
  const place = { page: page.id, x: landed.x + dx, y: Math.max(0, landed.y + dy) };
  const zone: ArticleZoneBlock = {
    id: landed.id,
    type: 'zone',
    zone: plan.zone,
    align: 'left',
    width: plan.width,
    height: plan.height,
    roomAbove: true,
    at: place,
  };
  // Everything below moves down by what the zone takes, and never less than keeps the first of them clear of it.
  const later = doc.blocks.slice(at + 1).filter(isZone);
  const first = later[0];
  const shift = Math.max(plan.height + room, first ? place.y + plan.height + room - first.at.y : 0);
  const ids = new Set<string>();
  for (const b of later) {
    const rect = zoneCanvasRect(pages, b);
    if (rect) for (const id of zoneMemberIds(real.elements, rect)) ids.add(id);
  }
  const moved = new Set(later.map((b) => b.id));
  const blocks: ArticleBlock[] = [];
  doc.blocks.forEach((b, i) => {
    blocks.push(moved.has(b.id) && isZone(b) ? { ...b, at: { ...b.at, y: b.at.y + shift } } : b);
    if (i === at) blocks.push(zone);
  });
  const rect = {
    x: page.rect.x + place.x,
    y: page.rect.y + place.y,
    width: plan.width,
    height: plan.height,
  };
  const elements = withElementsIntoZone(
    [...withElementsMoved(real.elements, ids, 0, shift), el],
    new Set([el.id]),
    plan,
    rect,
  );
  const next: Tab = {
    ...real,
    elements,
    articles: {
      ...(real.articles as Record<string, unknown>),
      [flow]: { ...doc, blocks },
    } as Tab['articles'],
  };
  const stored = pagesOf(next).find((p) => p.flow === flow);
  const height = stored && isContinuousPage(stored) ? stored.fit?.height : undefined;
  return height === undefined ? next : withArticlePageHeight(next, flow, height + shift);
}

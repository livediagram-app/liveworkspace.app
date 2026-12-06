// A page's writing when its editor is not mounted: it is drawn where it shows away from the canvas (an export, a
// thumbnail, the Map) from the headless estimate an export of a document that is
// not open uses (estimateArticle). Cached per stored writing object and page place: a card's estimate is made again
// only when its own writing, its place or the theme changes. In the browser its lines break where the card's editor
// would break them, each word measured by a canvas (canvas-text-measure.ts); a web font that loads makes it again.
import { canvasTextMeasure, measureGeneration } from './canvas-text-measure';
import {
  estimateArticle,
  getBuiltInTheme,
  laidOutPagesOf,
  themeAccent,
  type ArticleDrawOp,
  type LaidOutPage,
  type Tab,
} from '@liveknowledge/document';

type Entry = { key: string; ops: ReadonlyMap<string, ArticleDrawOp[]> };
const cache = new WeakMap<object, Entry>();

const rawFlow = (source: object, flow: string): object | undefined => {
  const articles = (source as { articles?: unknown }).articles;
  if (!articles || typeof articles !== 'object') return undefined;
  const raw = (articles as Record<string, unknown>)[flow];
  return raw && typeof raw === 'object' ? raw : undefined;
};

/** The estimated writing on `page` (its text operations at its place on the canvas), or undefined when it has none.
 *  `source` is the tab, or anything holding its `articles` (the Map's writing); `pages` its laid-out pages when the
 *  caller has them (else read off a tab, or the page alone). */
export function estimatedPageOps(
  source: object,
  page: LaidOutPage,
  pages?: readonly LaidOutPage[],
): ArticleDrawOp[] | undefined {
  const flow = page.flow;
  if (!flow) return undefined;
  const raw = rawFlow(source, flow);
  if (!raw) return undefined;
  const theme = (source as Partial<Tab>).theme;
  const r = page.rect;
  const key = `${r.x},${r.y},${r.width},${r.height}:${theme ?? ''}:${measureGeneration()}`;
  const hit = cache.get(raw);
  if (hit && hit.key === key) return hit.ops.get(page.id);
  const own =
    pages ?? ('pages' in source && 'elements' in source ? laidOutPagesOf(source as Tab) : [page]);
  const accent = themeAccent(getBuiltInTheme(theme, 'light'));
  const { ops } = estimateArticle(source, flow, own, accent, canvasTextMeasure());
  cache.set(raw, { key, ops });
  return ops.get(page.id);
}

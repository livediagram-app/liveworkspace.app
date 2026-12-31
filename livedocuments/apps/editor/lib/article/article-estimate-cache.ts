// A page's writing when its editor is not mounted (docs/specs/007-editor/flashcards.md "Long stacks stay quick"): a
// long flashcard stack mounts only the writing near the card in front, so the other cards are drawn where they show
// away from the canvas (an export, a thumbnail, the Map) from the headless estimate an export of a document that is
// not open uses (estimateArticle). Cached per stored writing object and page place: a card's estimate is made again
// only when its own writing, its place, its paper or the theme changes. In the browser its lines break where the card's editor
// would break them, each word measured by a canvas (canvas-text-measure.ts); a web font that loads makes it again.
import {
  canvasTextMeasure,
  measureGeneration,
} from '@liveworkspace/document-editor/lib/article/canvas-text-measure';
import {
  estimateArticle,
  estimatedWidth,
  getBuiltInTheme,
  laidOutPagesOf,
  pageFillTone,
  themeAccent,
  type ArticleDrawOp,
  type LaidOutPage,
  type Tab,
} from '@livedocuments/document';

// What the estimate of one article was made for: the theme and the faces measured, and each of its pages.
type Entry = {
  key: string;
  pages: ReadonlyMap<string, string>;
  ops: ReadonlyMap<string, ArticleDrawOp[]>;
};
const cache = new WeakMap<object, Entry>();

// A page's place and its paper, which inks the writing on it.
const pageKey = (page: LaidOutPage): string => {
  const r = page.rect;
  const fill = page.background?.fill;
  return `${r.x},${r.y},${r.width},${r.height}:${fill ? pageFillTone(fill) : ''}`;
};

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
  const key = `${theme ?? ''}:${measureGeneration()}`;
  const hit = cache.get(raw);
  if (hit && hit.key === key && hit.pages.get(page.id) === pageKey(page))
    return hit.ops.get(page.id);
  const own =
    pages ?? ('pages' in source && 'elements' in source ? laidOutPagesOf(source as Tab) : [page]);
  const accent = themeAccent(getBuiltInTheme(theme, 'light'));
  // Its header, footer and page number are drawn by the caller (article-export.ts), which knows the document's name.
  const { ops } = estimateArticle(source, flow, own, accent, canvasTextMeasure(), false);
  const made = own.flatMap((p) => (p.flow === flow ? [[p.id, pageKey(p)] as const] : []));
  cache.set(raw, { key, pages: new Map(made), ops });
  return ops.get(page.id);
}

/** Estimated writing as soft bars, one per line, as the editor's own bars (snapshotBars) draw it. */
export function estimatedBars(ops: readonly ArticleDrawOp[], ink: string): ArticleDrawOp[] {
  const out: ArticleDrawOp[] = [];
  for (const op of ops) {
    if (op.k !== 'text' || !op.text.trim()) continue;
    const lineHeight = op.size * 1.3;
    const top = op.y - op.size;
    const width = estimatedWidth(op.text, op.size, Number(op.weight) >= 600);
    const x = op.anchor === 'end' ? op.x - width : op.anchor === 'middle' ? op.x - width / 2 : op.x;
    out.push({
      k: 'rect',
      x,
      y: top + lineHeight * 0.25,
      w: width,
      h: lineHeight * 0.5,
      fill: ink,
      r: 2,
    });
  }
  return out;
}

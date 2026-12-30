// The `pages` view (docs/specs/024-agents/pages-for-agents.md "Reading: the pages view"): a tab's pages in row order,
// each with its rectangle and the refs of what is on it; each article with its writing as the Markdown write_article
// takes, so read, edit, write back round-trips; and the layouts each kind on the tab offers. Kept to the budget like
// every view: whole lines in order, then what was left out. How a page is read, sized and laid out is the product's
// (`PagesViewRules`), as its page model is.
import {
  cutText,
  articlesOf,
  type ArticleFlow,
  type Element,
  type Tab,
} from '@liveworkspace/document-model';
import type { Elision, ViewDoor, ViewHeader } from '../tab-views';
import { fitLines, fitOf, type ViewLine, type ViewResult } from '../budget';
import { headerLine, viewHeader } from './header';
import type { ViewModel } from './model';
import type { PagedTab } from './rules';
import { isObject } from '../fields';
import { outlineLine } from './outline';
import { shownFields } from './show';
import { cellText, jsonString } from '../text';
import { depthFirst } from './tree';

type PagesOptions = { budget?: number; door?: ViewDoor };

const PAGE = { one: 'page line', many: 'page lines' };
const WRITING = { one: 'line of writing', many: 'lines of writing' };
const LAYOUTS = { one: 'layout line', many: 'layout lines' };
const ELEMENT = { one: 'element line', many: 'element lines' };

// The kinds laid out from a layout; article pages and flashcards are written.
const LAID_OUT_KINDS = ['infographic', 'slide'] as const;
type LaidOutKind = (typeof LAID_OUT_KINDS)[number];

// What the view reads of a page's and an article's summary.
type PageLine = {
  place: number;
  id: string;
  name: string | null;
  kind: string;
  rect: { x: number; y: number; width: number; height: number };
  background: string | null;
  locked: boolean;
  flow: string | null;
  design?: string;
};
type ArticleLine = {
  flow: string;
  title: string;
  pages: number[];
  blocks: number;
  words: number;
  look: string | null;
};

export type PagesViewRules<P extends PageLine, A extends ArticleLine, More extends object> = {
  pageSummaries(tab: Tab): readonly P[];
  articleSummaries(tab: Tab): readonly A[];
  // The ids of what is on each page, looked up page by page.
  idsOnPages(tab: PagedTab): (pageId: string) => Iterable<string>;
  sizeName(page: P): string;
  readabilityWords(article: A): string | null;
  markdownOf(tab: Tab, article: ArticleFlow): string;
  layoutsFor(kind: LaidOutKind): readonly { id: string; label: string }[];
  // What the product's tab says of all its pages, as a line and in the JSON.
  tabFacts?: (tab: PagedTab) => { line: string; json: More } | null | undefined;
};

// The most characters one item list prints, and the items it shows (a layout's lists are short).
const ITEMS_LINE_MAX = 240;

// The text of one item of a list field: its words and numbers, in field order, escaped as a table's cells are, so no
// words can start a line of the view or read as another item (blueprint document-views.md "I4").
const itemText = (item: unknown): string =>
  isObject(item)
    ? Object.values(item)
        .filter(
          (v): v is string | number =>
            (typeof v === 'string' && v.trim() !== '') || typeof v === 'number',
        )
        .map((v) => cellText(String(v)))
        .join(' / ')
    : typeof item === 'string' || typeof item === 'number'
      ? cellText(String(item))
      : '';

/** What an element's lists hold (process steps, stats, timeline points, chart data), one line each under
 *  its outline line: the content a layout's sample is replaced in, which the outline only counts. */
export function itemLines(el: Element): string[] {
  const out: string[] = [];
  for (const [key, value] of Object.entries(shownFields(el).fields)) {
    if (!Array.isArray(value) || value.length === 0) continue;
    const items = value.map(itemText).filter(Boolean);
    if (items.length === 0) continue;
    const line = `    ${key}: ${items.join(' | ')}`;
    out.push(line.length > ITEMS_LINE_MAX ? `${cutText(line, ITEMS_LINE_MAX - 1)}…` : line);
  }
  return out;
}

export type PagesViewJson<P, A, More extends object> = {
  header: ViewHeader;
  pagesMode: boolean;
  pages: (P & { refs: string[] })[];
  articles: (A & { markdown: string })[];
  layouts: { kind: LaidOutKind; layouts: { id: string; label: string }[] }[];
  elision: Elision;
} & Partial<More>;

export function createPagesView<P extends PageLine, A extends ArticleLine, More extends object>(
  rules: PagesViewRules<P, A, More>,
) {
  return (model: ViewModel, options: PagesOptions = {}) => pagesView(rules, model, options);
}

function pagesView<P extends PageLine, A extends ArticleLine, More extends object>(
  rules: PagesViewRules<P, A, More>,
  model: ViewModel,
  options: PagesOptions,
): ViewResult<PagesViewJson<P, A, More>> {
  const tab = model.tab;
  const header = viewHeader('pages', model.facts);
  const door = options.door ?? 'cli';
  const idsOn = rules.idsOnPages(tab);
  const printed = new Set(model.printed.map((el) => el.id));
  const pages = rules.pageSummaries(tab).map((p) => ({
    ...p,
    // Refs of what the views print (elements on hidden layers are counted in the header only).
    refs: [...idsOn(p.id)].filter((id) => printed.has(id)).map((id) => model.refs.refOf(id)),
  }));
  const writing = articlesOf(tab);
  const articles = rules.articleSummaries(tab).map((a) => ({
    ...a,
    markdown: rules.markdownOf(tab, writing[a.flow]!),
  }));
  const layouts = LAID_OUT_KINDS.filter((k) => pages.some((p) => p.kind === k)).map((kind) => ({
    kind,
    layouts: rules.layoutsFor(kind).map((l) => ({ id: l.id, label: l.label })),
  }));

  // Every element in reading order, so a page's elements print as the outline does.
  const reading = depthFirst(model.tree.roots);
  const lines: ViewLine[] = [];
  const tabFacts = rules.tabFacts?.(tab) ?? null;
  if (tabFacts) lines.push({ text: tabFacts.line, noun: PAGE });
  for (const p of pages) {
    const { x, y, width, height } = p.rect;
    const on = new Set(p.refs);
    const nodes = reading.filter((node) => on.has(model.refs.refOf(node.el.id)));
    const facts = [
      `${p.kind} ${rules.sizeName(p)}`,
      `at ${x},${y} ${width}x${height}`,
      ...(p.background ? [`background ${p.background}`] : []),
      ...(p.locked ? ['locked'] : []),
      ...(p.flow ? [`article ${p.flow}`] : []),
      ...(p.design ? [`design ${p.design}`] : []),
      p.refs.length
        ? `${p.refs.length} element${p.refs.length === 1 ? '' : 's'}`
        : p.flow
          ? 'its writing below'
          : 'empty',
    ];
    lines.push({
      text: `page ${p.place}${p.name ? ` ${jsonString(p.name)}` : ''} ${p.id} · ${facts.join(' · ')}`,
      noun: PAGE,
    });
    // What is on it, one outline line each: the refs and text a layout's sample is replaced by.
    for (const node of nodes) {
      lines.push({ text: outlineLine(model, node, 1), noun: ELEMENT });
      for (const text of itemLines(node.el)) lines.push({ text, noun: ELEMENT });
    }
  }
  // A Pages tab always has a page (pagesOf), so the note always applies.
  lines.push({
    text: "Rectangles and elements' x, y are canvas coordinates (the layout view prints positions from the content's corner).",
  });
  for (const a of articles) {
    const places =
      a.pages.length > 1
        ? `pages ${a.pages[0]}-${a.pages[a.pages.length - 1]}`
        : `page ${a.pages[0]}`;
    lines.push({ text: '' });
    const reads = rules.readabilityWords(a);
    lines.push({
      text: `article ${a.flow} ${jsonString(a.title)} · ${places} · ${a.blocks} blocks · ${a.words} words${reads ? ` · ${reads}` : ''}${a.look ? ` · look ${a.look}` : ''}`,
      noun: PAGE,
    });
    for (const line of a.markdown.replace(/\n$/, '').split('\n'))
      lines.push({ text: `  ${line}`, noun: WRITING });
  }
  if (layouts.length) lines.push({ text: '' });
  for (const l of layouts)
    lines.push({
      text: `layouts ${l.kind}: ${l.layouts.map((x) => x.id).join(', ')}`,
      noun: LAYOUTS,
    });
  const fitted = fitLines({
    header: headerLine(model.facts),
    lines,
    budget: options.budget,
    door,
  });
  return {
    text: fitted.text,
    json: {
      header,
      pagesMode: true,
      pages,
      articles,
      layouts,
      ...tabFacts?.json,
      elision: fitted.elision,
    } as PagesViewJson<P, A, More>,
    fit: fitOf(fitted),
  };
}

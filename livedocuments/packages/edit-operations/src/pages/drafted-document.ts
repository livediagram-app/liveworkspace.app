// A whole document AI drafted, built on the tab (docs/specs/007-editor/describe-a-document.md "The pages"; blueprint
// "The engine"): every page of the outline made as Describe a Page makes one (drafted-page.ts), in outline order, as
// one pure change, so the editor commits it as one edit (one undo) and the eval scores exactly what lands. A tab that
// holds only its blank page takes the outline's look (Tab Style) and the pages take the blank's place; otherwise they
// go after the page here and the tab keeps its look. An article is one: its title, then a section a row.
import {
  articlesOf,
  MAX_PAGES,
  nextArticleFlowId,
  pageKindOf,
  pagesOf,
  withPageKindChosen,
  type PageSlideDetail,
  type Tab,
} from '@livedocuments/document';
import type { DocumentPageDraft, DraftOutline } from '@livedocuments/api-schema';
import { applyArticleWrite } from './article-write';
import { withDraftedPage, type DraftedPageOptions } from './drafted-page';
import { applyPageChanges } from './page-changes';

export type DocumentBuild = {
  kind: 'slide' | 'infographic' | 'article';
  outline: DraftOutline;
  // One a row, in order: each laid page's draft (with a slide's notes), or each section's writing.
  pages: readonly DocumentPageDraft[];
};

/** What the build made: the tab, its new pages' ids in order (an article's first page), the article's flow, and a
 *  slide's speaker notes by page. */
export type DraftedDocument = {
  tab: Tab;
  pageIds: string[];
  flow: string | null;
  notes: PageSlideDetail[];
  // The tab's blank page the build took the place of.
  replaced: string | null;
};

type Block = { runs?: readonly { text?: string }[] };

// An article with nothing written: every block a run of no characters.
const writingEmpty = (blocks: readonly unknown[] | undefined) =>
  (blocks ?? []).every((b) => {
    const runs = (b as Block).runs;
    return runs !== undefined && runs.every((r) => !r.text);
  });

/** The tab's one page when it is blank (no elements, no writing) and of the kind, or its kind not chosen yet. */
export function blankPageOf(tab: Tab, kind: DocumentBuild['kind']): string | null {
  const pages = pagesOf(tab);
  const page = pages[0];
  if (pages.length !== 1 || !page || tab.elements.length > 0) return null;
  if (!page.kind) return page.id;
  if (pageKindOf(page) !== kind) return null;
  if (page.flow && !writingEmpty(articlesOf(tab)[page.flow]?.blocks)) return null;
  return page.id;
}

/** The article's Markdown: front matter of its title and summary, then every section. */
export function documentMarkdown(build: DocumentBuild): string {
  const front = [`title: ${build.outline.title}`];
  if (build.outline.summary) front.push(`subtitle: ${build.outline.summary}`);
  const sections = build.pages.flatMap((p) =>
    p.draft.kind === 'writing' ? [p.draft.markdown] : [],
  );
  return [`---\n${front.join('\n')}\n---`, ...sections].join('\n\n');
}

/**
 * The tab with every page of the build made: null when it cannot be (past MAX_PAGES, a tab of another kind, a page
 * or a write the engine refuses). `after` is the page here, where the pages go on a tab that is not blank.
 */
export function withDraftedDocument(
  tab: Tab,
  build: DocumentBuild,
  opts: Pick<DraftedPageOptions, 'after' | 'themed'> = {},
): DraftedDocument | null {
  const blank = blankPageOf(tab, build.kind);
  const pages = pagesOf(tab);
  if (pages.length > 0 && !blank && pageKindOf(pages[0]!) !== build.kind) return null;
  let current = tab;
  if (blank && !pages[0]!.kind) {
    const flow = nextArticleFlowId(new Set());
    const chosen = withPageKindChosen(current, blank, build.kind, flow);
    if (!chosen) return null;
    current = chosen;
  }
  if (build.kind === 'article') return withDraftedArticle(current, build, blank, opts);
  const count = pagesOf(current).length - (blank ? 1 : 0) + build.pages.length;
  if (count > MAX_PAGES) return null;
  // A blank tab takes the outline's look first, so every page is built in it.
  if (blank) {
    const styled = applyPageChanges(current, [{ op: 'tab_style', style: build.outline.style }]);
    if (!('refusal' in styled)) current = styled.tab;
  }
  const pageIds: string[] = [];
  const notes: PageSlideDetail[] = [];
  let after = blank ?? opts.after;
  for (const page of build.pages) {
    if (page.draft.kind !== 'layout') return null;
    const made = withDraftedPage(current, page.draft, {
      sourceId: after,
      after,
      themed: opts.themed,
    });
    if (!made) return null;
    current = made.tab;
    pageIds.push(made.pageId);
    if (page.notes) notes.push({ pageId: made.pageId, notes: page.notes });
    after = made.pageId;
  }
  if (blank) {
    const removed = applyPageChanges(current, [{ op: 'delete', page: blank }]);
    if ('refusal' in removed) return null;
    current = removed.tab;
  }
  return { tab: current, pageIds, flow: null, notes, replaced: blank };
}

// An article: written into the blank article when the tab holds one, else a new article after the page here.
function withDraftedArticle(
  tab: Tab,
  build: DocumentBuild,
  blank: string | null,
  opts: Pick<DraftedPageOptions, 'after' | 'themed'>,
): DraftedDocument | null {
  const markdown = documentMarkdown(build);
  const blankFlow = blank ? pagesOf(tab).find((p) => p.id === blank)?.flow : undefined;
  if (blank && blankFlow) {
    const out = applyArticleWrite(tab, { article: blankFlow, markdown, mode: 'replace' });
    if ('refusal' in out) return null;
    return { tab: out.tab, pageIds: [blank], flow: blankFlow, notes: [], replaced: null };
  }
  const made = withDraftedPage(
    tab,
    { kind: 'writing', markdown },
    { sourceId: opts.after, after: opts.after, themed: opts.themed },
  );
  return made
    ? { tab: made.tab, pageIds: [made.pageId], flow: made.flow, notes: [], replaced: null }
    : null;
}

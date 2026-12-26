// A page AI drafted, made on the tab (docs/specs/007-editor/describe-a-page.md "The dialog"; blueprint "The page
// edit"): made as Add Page makes the next page (like the last, right after the page here, on its background), then laid
// out and written through this engine: change_pages' "layout" op for a slide or an infographic page, write_article
// for an article or a card. Describe a Page makes one; Describe a Document (drafted-document.ts) makes every page of
// an outline through it. Pure: the tab in, the tab out, so the editor commits it as one edit (one undo).
import {
  cutText,
  MAX_PAGES,
  nextArticleFlowId,
  nextPageId,
  pageAddedLike,
  pageKindOf,
  pagesOf,
  type Tab,
} from '@livedocuments/document';
import type { PageDraft } from '@livedocuments/api-schema';
import { applyArticleWrite } from './article-write';
import { markDropped, withoutDroppedSlots } from './dropped-slots';
import { applyPageChanges } from './page-changes';

// The longest a page's name is kept, from its heading.
const NAME_MAX = 80;

/** The page made: the tab with it, its id, and its writing's flow for an article or a card. */
export type DraftedPage = { tab: Tab; pageId: string; flow: string | null };

export type DraftedPageOptions = {
  // The page it is made like (its size and background); the last page when absent.
  sourceId?: string | undefined;
  // The page it goes after; right after the source's unit when absent.
  after?: string | undefined;
  // Dresses the new page (the tab's theme), as Add Page does.
  themed?: ((tab: Tab, pageId: string) => Tab) | undefined;
  // The id (and an article's flow) the page takes, from a build of it made before: made again on a tab a peer
  // changed meanwhile, the page keeps the ids the editor already went to. Ignored when the tab already holds it.
  pageId?: string | undefined;
  flow?: string | undefined;
};

const writes = (kind: string) => kind === 'article' || kind === 'flashcard';

/** The tab with the drafted page added after `after` (else after the source), like `sourceId` (else the last page):
 *  null when it cannot be (the page limit, a tab of another kind now, a refusal of the engine's). */
export function withDraftedPage(
  tab: Tab,
  draft: PageDraft,
  opts: DraftedPageOptions = {},
): DraftedPage | null {
  const pages = pagesOf(tab);
  const source = pages.find((p) => p.id === opts.sourceId) ?? pages.at(-1);
  if (!source || pages.length >= MAX_PAGES) return null;
  // The tab's kind changed while the words were drafted (the last page went, a first page chose another kind).
  if ((draft.kind === 'writing') !== writes(pageKindOf(source))) return null;
  const flows = new Set(pages.flatMap((p) => (p.flow ? [p.flow] : [])));
  const pageId =
    opts.pageId && !pages.some((p) => p.id === opts.pageId) ? opts.pageId : nextPageId(pages);
  const flow = opts.flow && !flows.has(opts.flow) ? opts.flow : nextArticleFlowId(flows);
  const added = pageAddedLike(tab, source.id, pageId, flow, opts.after);
  if (!('tab' in added)) return null;
  const next = opts.themed ? opts.themed(added.tab, pageId) : added.tab;
  if (draft.kind === 'layout') {
    // Slots the words leave empty are marked, written in, then taken off with their boxes (dropped-slots.ts).
    const out = applyPageChanges(next, [
      { op: 'layout', page: pageId, layout: draft.layout, text: markDropped(draft.text) },
    ]);
    if ('refusal' in out) return null;
    const tidied = withoutDroppedSlots(out.tab);
    // Contents names the page by its heading, not by whichever text is largest (a card's big figure).
    const name = draft.name && cutText(draft.name.trim(), NAME_MAX);
    const named = name
      ? { ...tidied, pages: pagesOf(tidied).map((p) => (p.id === pageId ? { ...p, name } : p)) }
      : tidied;
    return { tab: named, pageId, flow: null };
  }
  const out = applyArticleWrite(next, { article: flow, markdown: draft.markdown, mode: 'replace' });
  return 'refusal' in out ? null : { tab: out.tab, pageId, flow };
}

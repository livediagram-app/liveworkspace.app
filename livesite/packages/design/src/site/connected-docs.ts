// A Docs section (docs/specs/050-connected-content/connected-content.md "Docs: a knowledgebase"): the knowledgebase's
// page tree as side navigation with a search field above it, the page being read, and Previous and Next. The search
// field is hidden until its script runs (the build adds it on docs pages only); without it the tree is the way round.
import {
  DOCS_LINK_BASE,
  type ConnectedDocs,
  type ConnectedDocsPage,
} from '@liveworkspace/connected-content';
import type { ConnectedCtx } from './connected-html';
import { escapeHtml } from './render-html';

/** The front page: the one the section's own page shows. */
export const docsFrontOf = (
  content: ConnectedDocs,
  startTab?: string,
): ConnectedDocsPage | undefined =>
  content.pages.find((p) => p.id === startTab) ?? content.pages[0];

/** A docs page's address on the site: the front page is the section's page itself. */
export function docsHref(
  page: ConnectedDocsPage,
  front: ConnectedDocsPage | undefined,
  ctx: Pick<ConnectedCtx, 'docsBase' | 'docsFront'>,
): string {
  if (front && page.id === front.id) return ctx.docsFront;
  return `${ctx.docsBase === '/' ? '' : ctx.docsBase}/${page.slug}`;
}

const LINK = new RegExp(
  `href="${DOCS_LINK_BASE.replace(/[/_]/g, (c) => `\\${c}`)}([a-z0-9-]+)"`,
  'g',
);

/** The tree as nested lists, the page being read marked. */
function treeHtml(
  content: ConnectedDocs,
  current: ConnectedDocsPage,
  href: (p: ConnectedDocsPage) => string,
): string {
  const children = new Map<string | null, ConnectedDocsPage[]>();
  for (const p of content.pages) {
    const key = p.parent && content.pages.some((x) => x.id === p.parent) ? p.parent : null;
    children.set(key, [...(children.get(key) ?? []), p]);
  }
  const list = (parent: string | null, depth: number): string => {
    const kids = children.get(parent);
    if (!kids?.length || depth > 6) return '';
    const items = kids
      .map((p) => {
        const cur = p.id === current.id ? ' aria-current="page"' : '';
        return `<li><a href="${escapeHtml(href(p))}"${cur}>${escapeHtml(p.title)}</a>${list(p.id, depth + 1)}</li>`;
      })
      .join('');
    return `<ul>${items}</ul>`;
  };
  return list(null, 1);
}

export function docsHtml(content: ConnectedDocs, ctx: ConnectedCtx): string {
  const front = content.pages[0] && docsFrontOf(content, ctx.docsFrontTab);
  const current = content.pages.find((p) => p.id === ctx.itemId) ?? front;
  if (!current)
    return `<div class="ls-cx-note" role="note"><p>${escapeHtml(content.name || 'This knowledgebase')} has no pages yet.</p></div>`;
  const href = (p: ConnectedDocsPage) => docsHref(p, front, ctx);
  const at = content.pages.indexOf(current);
  const prev = content.pages[at - 1];
  const next = content.pages[at + 1];
  const pn = [
    prev
      ? `<a class="ls-cx-prev" rel="prev" href="${escapeHtml(href(prev))}"><span>Previous</span>${escapeHtml(prev.title)}</a>`
      : '<span></span>',
    next
      ? `<a class="ls-cx-next" rel="next" href="${escapeHtml(href(next))}"><span>Next</span>${escapeHtml(next.title)}</a>`
      : '',
  ].join('');
  const bySlug = new Map(content.pages.map((p) => [p.slug, p] as const));
  const body = current.html.replace(LINK, (_, slug: string) => {
    const to = bySlug.get(slug);
    return `href="${escapeHtml(to ? href(to) : ctx.docsFront)}"`;
  });
  const tag = ctx.h1 ? 'h1' : 'h2';
  const searchBase = `${ctx.docsBase === '/' ? '' : ctx.docsBase}/search.json`;
  const search = ctx.editor
    ? ''
    : `<div class="ls-cx-search" data-docs-search="${escapeHtml(searchBase)}" hidden><label class="ls-cx-search-field"><span class="ls-cx-sr">Search the Docs</span><input type="search" placeholder="Search" autocomplete="off" aria-controls="ls-cx-found"></label><ul id="ls-cx-found" class="ls-cx-found" aria-live="polite"></ul></div>`;
  return `<div class="ls-cx-docs"><aside class="ls-cx-side">${search}<details class="ls-cx-tree"><summary>Pages</summary><nav aria-label="${escapeHtml(content.name || 'Docs')}">${treeHtml(content, current, href)}</nav></details></aside><article class="ls-cx-page"><${tag} class="ls-text ls-t-h1">${escapeHtml(current.title)}</${tag}><div class="ls-prose">${body}</div><nav class="ls-cx-pn" aria-label="Previous and Next">${pn}</nav></article></div>`;
}

/** The docs' search index: each page's title, address and its first 300 characters of words. */
export function docsSearchJson(
  content: ConnectedDocs,
  ctx: Pick<ConnectedCtx, 'docsBase' | 'docsFront'> & { docsFrontTab?: string },
): string {
  const front = docsFrontOf(content, ctx.docsFrontTab);
  return JSON.stringify(
    content.pages.map((p) => ({
      t: p.title,
      u: docsHref(p, front, ctx),
      x: p.text.replace(/\s+/g, ' ').trim().slice(0, 300),
    })),
  );
}

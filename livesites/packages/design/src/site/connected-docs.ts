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
import type { DocsShow } from './types';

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
  const children = childrenOf(content);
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

/** The pages directly under `parent` (null: the top level), a parent the tree doesn't hold read as the top. */
function childrenOf(content: ConnectedDocs): Map<string | null, ConnectedDocsPage[]> {
  const children = new Map<string | null, ConnectedDocsPage[]>();
  for (const p of content.pages) {
    const key = p.parent && content.pages.some((x) => x.id === p.parent) ? p.parent : null;
    children.set(key, [...(children.get(key) ?? []), p]);
  }
  return children;
}

/** A page's line on an index: its description, else its first words. */
function lineOf(p: ConnectedDocsPage): string {
  const words = (p.description || p.text).replace(/\s+/g, ' ').trim();
  return words.length > 140 ? `${words.slice(0, 139).replace(/\s+\S*$/, '')}…` : words;
}

/** The search field over the docs, hidden until its script runs; the editor draws it inert, for its shape. */
function searchHtml(ctx: ConnectedCtx, big = false): string {
  const cls = `ls-cx-search${big ? ' ls-cx-search-big' : ''}`;
  if (ctx.editor)
    return big
      ? `<div class="${cls}"><label class="ls-cx-search-field"><span class="ls-cx-sr">Search the Docs</span><input type="search" placeholder="Search" tabindex="-1" disabled></label></div>`
      : '';
  const searchBase = `${ctx.docsBase === '/' ? '' : ctx.docsBase}/search.json`;
  // `data-docs-root` is the site's root, which the script puts before each result's path: the host serves a free
  // address under `/live/<name>` and rewrites this attribute to it, so the search index stays as built
  // (docs/specs/040-publishing/hosting.md "Serving under `/live/<name>`").
  return `<div class="${cls}" data-docs-search="${escapeHtml(searchBase)}" data-docs-root="/" hidden><label class="ls-cx-search-field"><span class="ls-cx-sr">Search the Docs</span><input type="search" placeholder="Search" autocomplete="off" aria-controls="ls-cx-found"></label><ul id="ls-cx-found" class="ls-cx-found" aria-live="polite"></ul></div>`;
}

/** The front page of an index layout (Cards, Help Centre, Contents): the front page's own words, then its index. */
function frontIndexHtml(
  show: 'cards' | 'help' | 'contents',
  content: ConnectedDocs,
  front: ConnectedDocsPage,
  body: string,
  href: (p: ConnectedDocsPage) => string,
  ctx: ConnectedCtx,
): string {
  const tag = ctx.h1 ? 'h1' : 'h2';
  const kids = childrenOf(content);
  // The top level, the front page left out: it is the page these lead from.
  const tops = (kids.get(null) ?? []).filter((p) => p.id !== front.id);
  const under = (p: ConnectedDocsPage): ConnectedDocsPage[] =>
    (kids.get(p.id) ?? []).flatMap((c) => [c, ...under(c)]);
  const name = escapeHtml(content.name || 'Docs');
  if (show === 'cards') {
    const cards = tops
      .map((p) => {
        const n = under(p).length;
        const more = n
          ? `<span class="ls-cx-dcard-n">${n} ${n === 1 ? 'page' : 'pages'}</span>`
          : '';
        return `<a class="ls-cx-dcard" href="${escapeHtml(href(p))}"><span class="ls-cx-dcard-t ls-t-h3">${escapeHtml(p.title)}</span><span class="ls-cx-dcard-x">${escapeHtml(lineOf(p))}</span>${more}</a>`;
      })
      .join('');
    return `<div class="ls-cx-docs-index ls-cx-docs-cards"><header class="ls-cx-docs-head"><${tag} class="ls-text ls-t-h1">${escapeHtml(front.title)}</${tag}><div class="ls-prose">${body}</div></header><nav class="ls-cx-dcards" aria-label="${name}">${cards}</nav></div>`;
  }
  if (show === 'help') {
    const groups = tops
      .map((p) => {
        const list = under(p)
          .slice(0, 6)
          .map((c) => `<li><a href="${escapeHtml(href(c))}">${escapeHtml(c.title)}</a></li>`)
          .join('');
        const line = list ? `<ul>${list}</ul>` : `<p>${escapeHtml(lineOf(p))}</p>`;
        return `<section class="ls-cx-hgroup"><h3 class="ls-t-h3"><a href="${escapeHtml(href(p))}">${escapeHtml(p.title)}</a></h3>${line}</section>`;
      })
      .join('');
    const lead = lineOf(front);
    return `<div class="ls-cx-docs-index ls-cx-docs-help"><header class="ls-cx-help-band"><${tag} class="ls-text ls-t-h1">${escapeHtml(front.title)}</${tag}>${lead ? `<p class="ls-cx-help-lead">${escapeHtml(lead)}</p>` : ''}${searchHtml(ctx, true)}</header><nav class="ls-cx-hgroups" aria-label="${name}">${groups}</nav></div>`;
  }
  const toc = (list: ConnectedDocsPage[], depth: number): string =>
    !list.length || depth > 3
      ? ''
      : `<ol>${list.map((p) => `<li><a href="${escapeHtml(href(p))}">${escapeHtml(p.title)}</a>${toc(kids.get(p.id) ?? [], depth + 1)}</li>`).join('')}</ol>`;
  return `<div class="ls-cx-docs-index ls-cx-docs-contents"><header class="ls-cx-docs-head"><${tag} class="ls-text ls-t-h1">${escapeHtml(front.title)}</${tag}><div class="ls-prose">${body}</div></header>${tops.length ? `<nav class="ls-cx-toc" aria-label="${name}"><p class="ls-cx-toc-label">Contents</p>${toc(tops, 1)}</nav>` : ''}</div>`;
}

export function docsHtml(
  content: ConnectedDocs,
  ctx: ConnectedCtx,
  show: DocsShow = 'sidebar',
): string {
  const front = content.pages[0] && docsFrontOf(content, ctx.docsFrontTab);
  const current = content.pages.find((p) => p.id === ctx.itemId) ?? front;
  if (!current)
    return `<div class="ls-cx-note" role="note"><p>${escapeHtml(content.name || 'This knowledgebase')} has no pages yet.</p></div>`;
  const href = (p: ConnectedDocsPage) => docsHref(p, front, ctx);
  const bySlug = new Map(content.pages.map((p) => [p.slug, p] as const));
  const body = current.html.replace(LINK, (_, slug: string) => {
    const to = bySlug.get(slug);
    return `href="${escapeHtml(to ? href(to) : ctx.docsFront)}"`;
  });
  // Cards, Help Centre and Contents lead with an index on the front page; every other page reads with its tree.
  if ((show === 'cards' || show === 'help' || show === 'contents') && current === front)
    return frontIndexHtml(show, content, front, body, href, ctx);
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
  const tag = ctx.h1 ? 'h1' : 'h2';
  // Right Rail puts the tree after the page; Focus folds it into a Pages disclosure above a centred column.
  const layout = show === 'rail' || show === 'focus' ? ` ls-cx-docs-${show}` : '';
  const fold = show === 'focus' ? ' ls-cx-fold' : '';
  const side = `<aside class="ls-cx-side">${searchHtml(ctx)}<details class="ls-cx-tree${fold}"><summary>Pages</summary><nav aria-label="${escapeHtml(content.name || 'Docs')}">${treeHtml(content, current, href)}</nav></details></aside>`;
  const page = `<article class="ls-cx-page"><${tag} class="ls-text ls-t-h1">${escapeHtml(current.title)}</${tag}><div class="ls-prose">${body}</div><nav class="ls-cx-pn" aria-label="Previous and Next">${pn}</nav></article>`;
  return `<div class="ls-cx-docs${layout}">${show === 'rail' ? page + side : side + page}</div>`;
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

// A connected section's content as HTML (docs/specs/050-connected-content/blueprints/model-and-render.md "Drawing"):
// an Articles list and a post, a Designs gallery, the skeleton while a read runs and the line when it failed. Docs
// and Forms draw in their own files. No script, no inline handler; every link and picture is checked.
import type {
  ConnectedArticle,
  ConnectedArticles,
  ConnectedContent,
  ConnectedDesign,
} from '@liveworkspace/connected-content';
import { cardsHtml } from './connected-cards';
import { docsHtml } from './connected-docs';
import { formHtml } from './connected-form';
import { deckHtml, diagramHtml, infographicHtml } from './connected-pictures';
import { escapeHtml, safeSrc } from './render-html';
import type { SectionSource, SiteSection } from './types';

/** What a connected section has to draw: its content, a read still running, or why the read failed. */
export type ConnectedState = ConnectedContent | 'loading' | { error: string };

export type ConnectedCtx = {
  editor: boolean;
  /** The section being drawn: the form's anchors and field ids are its. */
  sectionId: string;
  /** Where the section's posts go (`/journal`), or null for none. */
  postsBase: string | null;
  /** Where a Docs section's pages go, and the address of its front page. */
  docsBase: string;
  docsFront: string;
  /** The tab the docs' front page shows (`source.startTab`). */
  docsFrontTab?: string;
  /** The post or docs page being drawn, by its item id. */
  itemId?: string;
  /** Whether the content may hold the page's `<h1>`. */
  h1: boolean;
};

const MONTHS = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
];

/** A date as the site writes it, the same on every machine: `15 December 2026`. */
export function siteDate(ms: number): string {
  const d = new Date(ms);
  return `${d.getUTCDate()} ${MONTHS[d.getUTCMonth()]} ${d.getUTCFullYear()}`;
}
const isoDate = (ms: number) => new Date(ms).toISOString().slice(0, 10);

/** A picture address a connected section may write: the site's own checks, and a design page's SVG in the editor. */
export function connectedSrc(src: string, editor: boolean): string | null {
  if (editor && /^data:image\/svg\+xml;base64,[a-z0-9+/=]+$/i.test(src)) return src;
  // An article's cover the editor fetched with the person's token (`/api/connected/picture`).
  if (editor && /^blob:/.test(src)) return src;
  return safeSrc(src);
}

/** The skeleton a section draws while its read runs: blocks the shape of what is coming. */
export function skeletonHtml(kind: SectionSource['kind']): string {
  const block = (cls: string) => `<span class="ls-cx-sk ${cls}"></span>`;
  const card = `<div class="ls-cx-sk-card">${block('ls-cx-sk-pic')}${block('ls-cx-sk-line')}${block('ls-cx-sk-line ls-cx-sk-short')}</div>`;
  const wide = `<div class="ls-cx-sk-card">${block('ls-cx-sk-pic ls-cx-sk-wide')}${block('ls-cx-sk-line ls-cx-sk-short')}</div>`;
  const inner =
    kind === 'articles' || kind === 'design' || kind === 'cards'
      ? card.repeat(3)
      : kind === 'diagram' || kind === 'deck' || kind === 'infographic'
        ? wide
        : kind === 'docs'
          ? `<div class="ls-cx-sk-card">${block('ls-cx-sk-line').repeat(5)}</div><div class="ls-cx-sk-card">${block('ls-cx-sk-title')}${block('ls-cx-sk-line').repeat(4)}</div>`
          : `<div class="ls-cx-sk-card">${(block('ls-cx-sk-line ls-cx-sk-short') + block('ls-cx-sk-field')).repeat(3)}</div>`;
  return `<div class="ls-cx-skel ls-cx-skel-${kind}" aria-busy="true" aria-label="Loading">${inner}</div>`;
}

/** The line a section draws in place of its content when its read failed, or it has no source yet. */
export function noticeHtml(text: string): string {
  return `<div class="ls-cx-note" role="note"><p>${escapeHtml(text)}</p></div>`;
}

/** The line for a source with nothing in it: its name and what it lacks for whoever edits the site, and only that there
 *  is nothing yet for a visitor, who never learns the name of the item behind the page. */
export const emptyHtml = (words: string, ctx: Pick<ConnectedCtx, 'editor'>): string =>
  noticeHtml(ctx.editor ? words : NOTHING_YET);
export const NOTHING_YET = 'Nothing to show yet.';

const postHref = (base: string | null, a: ConnectedArticle) =>
  base ? `${base === '/' ? '' : base}/${a.slug}` : null;

function metaHtml(a: ConnectedArticle, minutes = false): string {
  const parts = [`<time datetime="${isoDate(a.publishedAt)}">${siteDate(a.publishedAt)}</time>`];
  if (a.author) parts.push(`<span>${escapeHtml(a.author)}</span>`);
  if (minutes) parts.push(`<span>${a.minutes} min read</span>`);
  return `<p class="ls-cx-meta">${parts.join('<span aria-hidden="true">·</span>')}</p>`;
}

function coverHtml(a: ConnectedArticle, cls: string, ctx: ConnectedCtx, eager = false): string {
  const src = a.cover ? connectedSrc(a.cover.src, ctx.editor) : null;
  if (!src) return '';
  const loading = eager ? '' : ' loading="lazy"';
  return `<figure class="${cls}"><img src="${escapeHtml(src)}" alt="${escapeHtml(a.cover!.alt)}"${loading} decoding="async"></figure>`;
}

const titleHtml = (a: ConnectedArticle, ctx: ConnectedCtx) => {
  const href = postHref(ctx.postsBase, a);
  return href ? `<a href="${escapeHtml(href)}">${escapeHtml(a.title)}</a>` : escapeHtml(a.title);
};

function cardHtml(a: ConnectedArticle, ctx: ConnectedCtx, row: boolean): string {
  const cover = row ? '' : coverHtml(a, 'ls-cx-cover', ctx);
  return `<article class="ls-cx-card${row ? ' ls-cx-row' : ''}">${cover}<div class="ls-cx-body">${metaHtml(a)}<h3 class="ls-t-h3">${titleHtml(a, ctx)}</h3><p class="ls-cx-excerpt">${escapeHtml(a.excerpt)}</p></div></article>`;
}

/** The lead article (Featured and List, Magazine): its cover, then its words with the title a size up. */
function leadHtml(a: ConnectedArticle, ctx: ConnectedCtx): string {
  return `<article class="ls-cx-card ls-cx-lead">${coverHtml(a, 'ls-cx-cover', ctx)}<div class="ls-cx-body">${metaHtml(a)}<h3 class="ls-t-h2">${titleHtml(a, ctx)}</h3><p class="ls-cx-excerpt">${escapeHtml(a.excerpt)}</p></div></article>`;
}

/** An Index row: the date in its own column, the title beside it, the author at the end. No first words. */
function indexRowHtml(a: ConnectedArticle, ctx: ConnectedCtx): string {
  const author = a.author ? `<span class="ls-cx-ix-by">${escapeHtml(a.author)}</span>` : '';
  return `<article class="ls-cx-ix-row"><time class="ls-cx-ix-date" datetime="${isoDate(a.publishedAt)}">${siteDate(a.publishedAt)}</time><h3 class="ls-t-h3">${titleHtml(a, ctx)}</h3>${author}</article>`;
}

function articlesHtml(
  source: Extract<SectionSource, { kind: 'articles' }>,
  content: ConnectedArticles,
  ctx: ConnectedCtx,
): string {
  const count = source.show === 'latest' ? 3 : source.count || content.articles.length;
  const list = content.articles.slice(0, count);
  if (!list.length) return emptyHtml(`${source.name || 'This folder'} has no articles yet.`, ctx);
  const feed =
    ctx.postsBase && !ctx.editor
      ? `<p class="ls-cx-feed"><a href="${escapeHtml(`${ctx.postsBase === '/' ? '' : ctx.postsBase}/feed.xml`)}">Subscribe by RSS</a></p>`
      : '';
  const [first, ...rest] = list;
  switch (source.show) {
    case 'featured':
      return `<div class="ls-cx-posts ls-cx-featured">${leadHtml(first!, ctx)}<div class="ls-cx-rows">${rest.map((a) => cardHtml(a, ctx, true)).join('')}</div></div>${feed}`;
    case 'magazine': {
      const more = rest.length
        ? `<div class="ls-cx-posts ls-cx-grid">${rest.map((a) => cardHtml(a, ctx, false)).join('')}</div>`
        : '';
      return `<div class="ls-cx-magazine">${leadHtml(first!, ctx)}${more}</div>${feed}`;
    }
    case 'index':
      return `<div class="ls-cx-index">${list.map((a) => indexRowHtml(a, ctx)).join('')}</div>${feed}`;
    case 'carousel':
      // A row that scrolls sideways and snaps; focusable so a keyboard can scroll it.
      return `<div class="ls-cx-carousel" role="group" aria-label="Articles" tabindex="0">${list.map((a) => cardHtml(a, ctx, false)).join('')}</div>${feed}`;
    default: {
      const row = source.show === 'list';
      return `<div class="ls-cx-posts ls-cx-${source.show}">${list.map((a) => cardHtml(a, ctx, row)).join('')}</div>${feed}`;
    }
  }
}

/** An article's own page: its title as the page's `<h1>`, date, author, reading time, cover and writing. */
export function postHtml(
  section: SiteSection,
  article: ConnectedArticle,
  ctx: Pick<ConnectedCtx, 'editor' | 'postsBase'> & { listHref: string | null },
): string {
  const back = ctx.listHref
    ? `<p class="ls-cx-back"><a href="${escapeHtml(ctx.listHref)}">All Posts</a></p>`
    : '';
  // A cover the writing draws in a row of pictures isn't drawn again above it.
  const cover = article.coverInBody
    ? ''
    : coverHtml(
        article,
        'ls-cx-cover ls-cx-cover-lg',
        { ...ctx, sectionId: section.id, docsBase: '', docsFront: '', h1: false },
        true,
      );
  return `<article class="ls-sec ls-cx-post" id="s-${escapeHtml(section.id)}" data-section="${escapeHtml(section.id)}" data-connected="articles"><div class="ls-in">${back}<header class="ls-cx-post-head"><h1 class="ls-text ls-t-h1">${escapeHtml(article.title)}</h1>${metaHtml(article, true)}</header>${cover}<div class="ls-prose">${article.html}</div></div></article>`;
}

function designHtml(
  source: Extract<SectionSource, { kind: 'design' }>,
  content: ConnectedDesign,
  ctx: ConnectedCtx,
): string {
  const lead = source.show === 'showcase' || source.show === 'mosaic' || source.show === 'stack';
  const shots = content.pages
    .map((p, i) => {
      const src = connectedSrc(p.src, ctx.editor);
      if (!src) return '';
      const eager = i === 0 && lead ? '' : ' loading="lazy"';
      const img = `<img src="${escapeHtml(src)}" alt="${escapeHtml(p.name)}" width="${p.width}" height="${p.height}"${eager} decoding="async">`;
      // Browser Frames: each page in a window's bar of three dots; Stack: each page numbered.
      const pic =
        source.show === 'browser'
          ? `<div class="ls-cx-window"><span class="ls-cx-window-bar" aria-hidden="true"><i></i><i></i><i></i></span>${img}</div>`
          : img;
      const caption =
        source.show === 'stack'
          ? `<figcaption><span class="ls-cx-num" aria-hidden="true">${String(i + 1).padStart(2, '0')}</span>${escapeHtml(p.name)}</figcaption>`
          : `<figcaption>${escapeHtml(p.name)}</figcaption>`;
      return `<figure class="ls-cx-shot">${pic}${caption}</figure>`;
    })
    .join('');
  if (!shots) return emptyHtml(`${source.name || 'This design'} has no pages to show.`, ctx);
  const scroll =
    source.show === 'filmstrip'
      ? ` role="group" aria-label="${escapeHtml(source.name || 'Design pages')}" tabindex="0"`
      : '';
  return `<div class="ls-cx-design ls-cx-${source.show}"${scroll}>${shots}</div>`;
}

/** A connected section's content block, drawn inside its section after its own nodes. */
export function connectedHtml(
  source: SectionSource,
  state: ConnectedState | undefined,
  ctx: ConnectedCtx,
): string {
  if (state === undefined || state === 'loading') return skeletonHtml(source.kind);
  if ('error' in state) return emptyHtml(state.error, ctx);
  if (state.kind !== source.kind) return skeletonHtml(source.kind);
  switch (state.kind) {
    case 'articles':
      return articlesHtml(source as Extract<SectionSource, { kind: 'articles' }>, state, ctx);
    case 'docs':
      return docsHtml(state, ctx, (source as Extract<SectionSource, { kind: 'docs' }>).show);
    case 'form':
      return formHtml(source as Extract<SectionSource, { kind: 'form' }>, state, ctx);
    case 'design':
      return designHtml(source as Extract<SectionSource, { kind: 'design' }>, state, ctx);
    case 'diagram':
      return diagramHtml(source as Extract<SectionSource, { kind: 'diagram' }>, state, ctx);
    case 'cards':
      return cardsHtml(source as Extract<SectionSource, { kind: 'cards' }>, state, ctx);
    case 'deck':
      return deckHtml(source as Extract<SectionSource, { kind: 'deck' }>, state, ctx);
    case 'infographic':
      return infographicHtml(source as Extract<SectionSource, { kind: 'infographic' }>, state, ctx);
  }
}

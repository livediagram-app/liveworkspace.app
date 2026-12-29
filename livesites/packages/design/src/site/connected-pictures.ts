// Connected sections drawn from another app's pictures of its item (docs/specs/050-connected-content/
// connected-content.md "Diagrams", "Slides", "Infographics"; blueprint model-and-render.md "Drawing"): a livediagram
// diagram's tabs, a livedocuments deck's slides and an infographic's pages, each an `<img>` of the app's own SVG
// export, never inline. No script and no inline handler: Zoomable and the Slideshow carry data hooks their small
// scripts read (site-build scripts.ts), and their buttons stay hidden until a script marks the frame `data-ready`.
import type {
  ConnectedDeck,
  ConnectedDiagram,
  ConnectedInfographic,
  ConnectedPicture,
  ConnectedSlide,
} from '@liveworkspace/connected-content';
import type { ConnectedCtx } from './connected-html';
import { connectedSrc, noticeHtml } from './connected-html';
import { escapeHtml } from './render-html';
import type { SectionSource } from './types';

type Src<K extends SectionSource['kind']> = Extract<SectionSource, { kind: K }>;

const ICON = {
  plus: '<path d="M12 5v14M5 12h14"/>',
  minus: '<path d="M5 12h14"/>',
  fit: '<path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/>',
  prev: '<path d="m15 18-6-6 6-6"/>',
  next: '<path d="m9 18 6-6-6-6"/>',
};
const icon = (d: string) =>
  `<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;

/** One picture: its own size written, so nothing shifts; lazy past the first. */
function imgHtml(p: ConnectedPicture, alt: string, ctx: ConnectedCtx, eager: boolean): string {
  const src = connectedSrc(p.src, ctx.editor);
  if (!src) return '';
  const loading = eager ? '' : ' loading="lazy"';
  return `<img src="${escapeHtml(src)}" alt="${escapeHtml(alt)}" width="${p.width}" height="${p.height}"${loading} decoding="async">`;
}

const num = (i: number) =>
  `<span class="ls-cx-num" aria-hidden="true">${String(i + 1).padStart(2, '0')}</span>`;

/** A picture on a raised card, its name under it. */
function framedHtml(
  p: ConnectedPicture,
  alt: string,
  caption: string,
  ctx: ConnectedCtx,
  i: number,
  extra = '',
) {
  const img = imgHtml(p, alt, ctx, i === 0);
  if (!img) return '';
  const cap = caption ? `<figcaption>${extra}${escapeHtml(caption)}</figcaption>` : '';
  return `<figure class="ls-cx-px-fig"><div class="ls-cx-px-card">${img}</div>${cap}</figure>`;
}

/** Zoomable: the picture in a frame to pan and zoom, its buttons in the corner (drawn, inert, in the editor). */
function zoomHtml(p: ConnectedPicture, alt: string, label: string, ctx: ConnectedCtx): string {
  const img = imgHtml(p, alt, ctx, true);
  if (!img) return '';
  const btn = (hook: string, words: string, d: string) =>
    `<button type="button" class="ls-cx-tool" ${hook} aria-label="${words}" title="${words}"${ctx.editor ? ' tabindex="-1"' : ''}>${icon(d)}</button>`;
  const tools = `<div class="ls-cx-zoom-tools"${ctx.editor ? ' inert' : ''}>${btn('data-zoom-in', 'Zoom In', ICON.plus)}${btn('data-zoom-out', 'Zoom Out', ICON.minus)}${btn('data-zoom-fit', 'Fit', ICON.fit)}</div>`;
  const still = ctx.editor ? ' ls-cx-still" data-ready="' : '';
  return `<div class="ls-cx-zoom${still}" data-zoom${ctx.editor ? '' : ' tabindex="0"'} role="group" aria-label="${escapeHtml(label)}" style="--ar:${p.width}/${p.height}"><div class="ls-cx-zoom-view">${img}</div>${tools}</div>`;
}

/** Tabs: the pictures' names as a switcher, one shown at a time by `:checked`; no script. */
function tabsHtml(
  list: readonly ConnectedPicture[],
  alt: (p: ConnectedPicture) => string,
  ctx: ConnectedCtx,
  label: string,
): string {
  const group = `dg-${ctx.sectionId}`;
  const bar = list
    .map((p, i) => {
      const id = `${group}-${i}`;
      return `<input type="radio" class="ls-cx-tab-in" name="${escapeHtml(group)}" id="${escapeHtml(id)}"${i === 0 ? ' checked' : ''}${ctx.editor ? ' tabindex="-1"' : ''}><label class="ls-cx-tab" for="${escapeHtml(id)}">${escapeHtml(p.name)}</label>`;
    })
    .join('');
  const panels = list
    .map((p, i) => `<div class="ls-cx-tab-panel">${framedHtml(p, alt(p), '', ctx, i)}</div>`)
    .join('');
  return `<div class="ls-cx-tabs"><div class="ls-cx-tab-bar" role="radiogroup" aria-label="${escapeHtml(label)}">${bar}</div><div class="ls-cx-tab-panels">${panels}</div></div>`;
}

const wrap = (cls: string, inner: string) => `<div class="ls-cx-px ${cls}">${inner}</div>`;

export function diagramHtml(
  source: Src<'diagram'>,
  content: ConnectedDiagram,
  ctx: ConnectedCtx,
): string {
  // The tabs in the order the link chose them; one it no longer finds is left out.
  const byId = new Map(content.tabs.map((t) => [t.id, t] as const));
  const chosen = source.tabs.map((id) => byId.get(id)).filter((t): t is ConnectedPicture => !!t);
  const tabs = chosen.length ? chosen : content.tabs;
  if (!tabs.length) return noticeHtml('This diagram has no tabs to show.');
  const alt = (p: ConnectedPicture) => `${p.name}, a diagram`;
  const first = tabs[0]!;
  switch (source.show) {
    case 'framed':
      return wrap('ls-cx-px-framed', framedHtml(first, alt(first), first.name, ctx, 0));
    case 'split':
      return wrap('ls-cx-px-split', framedHtml(first, alt(first), first.name, ctx, 0));
    case 'gallery':
      return wrap(
        'ls-cx-px-gallery',
        tabs.map((p, i) => framedHtml(p, alt(p), p.name, ctx, i)).join(''),
      );
    case 'zoom':
      return wrap('ls-cx-px-zoom', zoomHtml(first, alt(first), `${first.name}, zoomable`, ctx));
    case 'tabs':
      return wrap('ls-cx-px-tabs', tabsHtml(tabs, alt, ctx, source.name || 'Diagram tabs'));
    default:
      return wrap(
        'ls-cx-px-full',
        `<figure class="ls-cx-px-fig">${imgHtml(first, alt(first), ctx, true)}</figure>`,
      );
  }
}

/** The Slideshow: one slide at a time, arrows at its sides, dots and a count under it. Without its script the
 *  slides sit in a row that scrolls sideways and snaps. */
function slideshowHtml(slides: readonly ConnectedSlide[], name: string, ctx: ConnectedCtx): string {
  const n = slides.length;
  const track = slides
    .map((s, i) => {
      const img = imgHtml(s, slideAlt(s, i, n), ctx, i === 0);
      return img ? `<figure class="ls-cx-slide" aria-label="${i + 1} of ${n}">${img}</figure>` : '';
    })
    .join('');
  const inert = ctx.editor ? ' tabindex="-1"' : '';
  const dots = slides
    .map(
      (_, i) =>
        `<button type="button" class="ls-cx-dot" data-deck-dot="${i}" aria-label="Slide ${i + 1}"${i === 0 ? ' aria-current="true"' : ''}${inert}></button>`,
    )
    .join('');
  const controls =
    n > 1
      ? `<button type="button" class="ls-cx-tool ls-cx-show-prev" data-deck-prev aria-label="Previous Slide"${inert}>${icon(ICON.prev)}</button><button type="button" class="ls-cx-tool ls-cx-show-next" data-deck-next aria-label="Next Slide"${inert}>${icon(ICON.next)}</button><div class="ls-cx-show-foot"><div class="ls-cx-dots">${dots}</div><span class="ls-cx-show-count" data-deck-count aria-live="polite">1 / ${n}</span></div>`
      : '';
  const ready = ctx.editor ? ' ls-cx-still" data-ready="' : '';
  const ctl =
    ctx.editor && controls
      ? `<div class="ls-cx-show-ctl" inert>${controls}</div>`
      : controls
        ? `<div class="ls-cx-show-ctl">${controls}</div>`
        : '';
  return `<div class="ls-cx-show${ready}" data-deck${ctx.editor ? '' : ' tabindex="0"'} role="region" aria-roledescription="slideshow" aria-label="${escapeHtml(name || 'Slides')}"><div class="ls-cx-show-track">${track}</div>${ctl}</div>`;
}

const slideAlt = (s: ConnectedSlide, i: number, n: number) => s.name || `Slide ${i + 1} of ${n}`;

/** Speaker notes as plain paragraphs, split at blank lines. */
const notesHtml = (notes: string) =>
  notes
    .split(/\n\s*\n/)
    .map((p) => p.trim())
    .filter(Boolean)
    .map((p) => `<p>${escapeHtml(p).replace(/\n/g, '<br>')}</p>`)
    .join('');

export function deckHtml(source: Src<'deck'>, content: ConnectedDeck, ctx: ConnectedCtx): string {
  const slides = content.slides;
  if (!slides.length) return noticeHtml(`${source.name || 'This deck'} has no slides to show.`);
  const n = slides.length;
  const named = (s: ConnectedSlide, i: number) => s.name || `Slide ${i + 1}`;
  switch (source.show) {
    case 'filmstrip':
      return `<div class="ls-cx-px ls-cx-px-strip" role="group" aria-label="${escapeHtml(source.name || 'Slides')}"${ctx.editor ? '' : ' tabindex="0"'}>${slides.map((s, i) => framedHtml(s, slideAlt(s, i, n), named(s, i), ctx, i, num(i))).join('')}</div>`;
    case 'grid':
      return wrap(
        'ls-cx-px-grid',
        slides
          .map((s, i) => framedHtml(s, slideAlt(s, i, n), named(s, i), ctx, i, num(i)))
          .join(''),
      );
    case 'stack':
      return wrap(
        'ls-cx-px-stack',
        slides
          .map((s, i) => framedHtml(s, slideAlt(s, i, n), named(s, i), ctx, i, num(i)))
          .join(''),
      );
    case 'featured': {
      const at = Math.max(0, source.slide ? slides.findIndex((s) => s.id === source.slide) : 0);
      const s = slides[at]!;
      const notes = s.notes?.trim() ? notesHtml(s.notes) : '';
      const fig = framedHtml(s, slideAlt(s, at, n), named(s, at), ctx, 0, num(at));
      if (!notes) return wrap('ls-cx-px-framed', fig);
      return wrap(
        'ls-cx-px-feat',
        `${fig}<aside class="ls-cx-notes" aria-label="Speaker Notes"><p class="ls-cx-notes-label">Speaker Notes</p>${notes}</aside>`,
      );
    }
    case 'split':
      return wrap('ls-cx-px-split', slideshowHtml(slides, source.name, ctx));
    default:
      return wrap('ls-cx-px-slideshow', slideshowHtml(slides, source.name, ctx));
  }
}

/** Lightbox: thumbnails linking to an overlay each, shown by `:target`, closed by a link back. No script. */
function lightboxHtml(
  pages: readonly ConnectedPicture[],
  alt: (p: ConnectedPicture) => string,
  ctx: ConnectedCtx,
): string {
  const thumbs = pages
    .map((p, i) => {
      const img = imgHtml(p, alt(p), ctx, i === 0);
      if (!img) return '';
      const body = `<span class="ls-cx-px-card">${img}</span><span class="ls-cx-lb-name">${escapeHtml(p.name)}</span>`;
      return ctx.editor
        ? `<div class="ls-cx-lb-thumb">${body}</div>`
        : `<a class="ls-cx-lb-thumb" id="lbt-${escapeHtml(ctx.sectionId)}-${i}" href="#lb-${escapeHtml(ctx.sectionId)}-${i}">${body}<span class="ls-cx-sr">, open full size</span></a>`;
    })
    .join('');
  if (ctx.editor) return `<div class="ls-cx-lb-grid">${thumbs}</div>`;
  const boxes = pages
    .map((p, i) => {
      const src = connectedSrc(p.src, false);
      if (!src) return '';
      const sid = escapeHtml(ctx.sectionId);
      return `<div class="ls-cx-lb" id="lb-${sid}-${i}" role="dialog" aria-label="${escapeHtml(p.name)}"><a class="ls-cx-lb-close" href="#lbt-${sid}-${i}" aria-label="Close">&times;</a><img src="${escapeHtml(src)}" alt="${escapeHtml(alt(p))}" width="${p.width}" height="${p.height}" loading="lazy" decoding="async"></div>`;
    })
    .join('');
  return `<div class="ls-cx-lb-grid">${thumbs}</div>${boxes}`;
}

export function infographicHtml(
  source: Src<'infographic'>,
  content: ConnectedInfographic,
  ctx: ConnectedCtx,
): string {
  const pages = content.pages;
  if (!pages.length)
    return noticeHtml(`${source.name || 'This infographic'} has no pages to show.`);
  const docName = content.name || source.name;
  const alt = (p: ConnectedPicture) => p.name || docName || 'Infographic';
  const first = pages[0]!;
  const caption = first.name || docName;
  switch (source.show) {
    case 'framed':
      return wrap('ls-cx-px-framed', framedHtml(first, alt(first), caption, ctx, 0));
    case 'split':
      return wrap('ls-cx-px-split', framedHtml(first, alt(first), caption, ctx, 0));
    case 'scroll':
      return wrap(
        'ls-cx-px-scroll',
        `<div class="ls-cx-scroll" role="region" aria-label="${escapeHtml(alt(first))}"${ctx.editor ? '' : ' tabindex="0"'}>${imgHtml(first, alt(first), ctx, true)}</div>`,
      );
    case 'gallery':
      return wrap(
        'ls-cx-px-grid',
        pages.map((p, i) => framedHtml(p, alt(p), p.name || docName, ctx, i)).join(''),
      );
    case 'lightbox':
      return wrap('ls-cx-px-lightbox', lightboxHtml(pages, alt, ctx));
    default:
      return wrap(
        'ls-cx-px-full',
        `<figure class="ls-cx-px-fig">${imgHtml(first, alt(first), ctx, true)}</figure>`,
      );
  }
}

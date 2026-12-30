// The pictures in an article's writing (livesites/docs/specs/050-connected-content/connected-content.md "Pictures in
// the writing"): each zone that holds pictures and nothing else, as a figure laid out the way the article lays it
// (full width, inset, or beside the writing), with its pictures' descriptions and captions. Pure: the reader hands in
// the stored tab it read; it never sees the source app's page layout, so it finds where each page stands from the
// page's object zones (a picture zone's one element stands exactly where the zone does).
import type { ArticleFlow, ArticleZoneBlock } from '@liveworkspace/article/article-flow';
import { escapeHtml } from '@liveworkspace/article/article-html';
import { isGalleryImageId } from '@liveworkspace/media';
import { isImageCredit } from '@liveworkspace/model-core/image-credit';

/** A zone's figure on the published page. */
export type FigureLayout = 'full' | 'inset' | 'wrap-left' | 'wrap-right';

export type FigurePicture = {
  imageId: string;
  /** The picture's own description in the article: the `<img>`'s words. */
  alt: string;
  /** The box the article shows it in, canvas px: its shape on the page. */
  width: number;
  height: number;
  /** A picture that fills its box (cropping) rather than showing whole. */
  cover: boolean;
  /** Its hero caption, when it shows one. */
  caption?: { title: string; subtitle: string };
  /** Its Image search credit: the words, and where they link. */
  credit?: { text: string; href: string };
};

export type ArticleFigure = {
  layout: FigureLayout;
  align: 'left' | 'center' | 'right';
  /** The zone's width, canvas px. */
  width: number;
  /** Left to right, as they stand in the zone. */
  pictures: FigurePicture[];
};

/** The widest the post's column runs, CSS px: what an inset never exceeds and `sizes` names. */
export const FIGURE_COLUMN = 720;
/** An In Line zone this wide or wider runs the column: nine tenths of an A4 page's text width (682 px). */
export const FULL_WIDTH = 614;
/** A wrapped figure's share of the column, at most. */
const WRAP_SHARE = 0.5;

type Box = { x: number; y: number; width: number; height: number };
type StoredElement = {
  id?: unknown;
  type?: unknown;
  x?: unknown;
  y?: unknown;
  width?: unknown;
  height?: unknown;
  imageId?: unknown;
  alt?: unknown;
  objectFit?: unknown;
  credit?: unknown;
  heroCaption?: unknown;
};
type Placed = { el: StoredElement; box: Box };

const num = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v);
const near = (a: number, b: number) => Math.abs(a - b) <= 1;

function boxOf(el: StoredElement): Box | null {
  if (!num(el.x) || !num(el.y) || !num(el.width) || !num(el.height)) return null;
  if (el.width <= 0 || el.height <= 0) return null;
  return { x: el.x, y: el.y, width: el.width, height: el.height };
}

// A gallery id that reads as itself in an address: anything else isn't drawn.
const ADDRESS_SAFE = /^[^\s/?#%&"'<>\\]+$/;
const isPicture = (el: StoredElement) =>
  el.type === 'image' && isGalleryImageId(el.imageId) && ADDRESS_SAFE.test(el.imageId);

// The paper sizes an article page comes in, portrait (livedocuments' page-sizes.ts): for the first page's place.
const PAPER: Readonly<Record<string, { short: number; long: number }>> = {
  a4: { short: 794, long: 1123 },
  letter: { short: 816, long: 1056 },
  a3: { short: 1123, long: 1587 },
};

/** The first page's top-left when nothing else says: the row's first page is centred on its anchor (the origin
 *  unless a page carries one). Null for a page of a size this doesn't know. */
function firstPageOrigin(tab: object, pageId: string): { x: number; y: number } | null {
  const pages = (tab as { pages?: unknown }).pages;
  if (!Array.isArray(pages) || pages.length === 0) return null;
  const first = pages[0] as {
    id?: unknown;
    size?: unknown;
    orientation?: unknown;
    rowAt?: unknown;
  };
  if (first?.id !== pageId) return null;
  const paper = PAPER[typeof first.size === 'string' ? first.size : 'a4'];
  if (!paper) return null;
  const portrait = first.orientation !== 'landscape';
  const w = portrait ? paper.short : paper.long;
  const h = portrait ? paper.long : paper.short;
  const anchor = (pages as { rowAt?: { x?: unknown; y?: unknown } }[]).find((p) => p?.rowAt)?.rowAt;
  const ax = num(anchor?.x) ? anchor.x : 0;
  const ay = num(anchor?.y) ? anchor.y : 0;
  return { x: ax - w / 2, y: ay - h / 2 };
}

/** Where each page's top-left stands on the canvas, by page id: the place most of its picture zones agree on, else
 *  for the first page, where the row puts it. */
function pageOrigins(
  tab: object,
  zones: readonly ArticleZoneBlock[],
  placed: readonly Placed[],
): Map<string, { x: number; y: number }> {
  const votes = new Map<string, Map<string, { x: number; y: number; n: number }>>();
  for (const z of zones) {
    if (!z.at) continue;
    for (const { el, box } of placed) {
      if (!isPicture(el) || !near(box.width, z.width) || !near(box.height, z.height)) continue;
      const x = Math.round(box.x - z.at.x);
      const y = Math.round(box.y - z.at.y);
      const page = votes.get(z.at.page) ?? new Map<string, { x: number; y: number; n: number }>();
      votes.set(z.at.page, page);
      const key = `${x},${y}`;
      const v = page.get(key) ?? { x, y, n: 0 };
      v.n += 1;
      page.set(key, v);
    }
  }
  const out = new Map<string, { x: number; y: number }>();
  for (const [page, candidates] of votes) {
    let best: { x: number; y: number; n: number } | null = null;
    for (const c of candidates.values()) if (!best || c.n > best.n) best = c;
    if (best) out.set(page, { x: best.x, y: best.y });
  }
  for (const z of zones) {
    if (out.has(z.at!.page)) continue;
    const first = firstPageOrigin(tab, z.at!.page);
    if (first) out.set(z.at!.page, first);
  }
  return out;
}

const text = (v: unknown, max: number) =>
  typeof v === 'string' ? v.replace(/\s+/g, ' ').trim().slice(0, max) : '';

function pictureOf(el: StoredElement, box: Box): FigurePicture {
  const hero = el.heroCaption as { title?: unknown; subtitle?: unknown } | undefined;
  const title = text(hero?.title, 200);
  const subtitle = text(hero?.subtitle, 300);
  const credit = isImageCredit(el.credit) ? el.credit : null;
  return {
    imageId: el.imageId as string,
    alt: text(el.alt, 300),
    width: Math.round(box.width),
    height: Math.round(box.height),
    cover: el.objectFit === 'cover',
    ...(title || subtitle ? { caption: { title, subtitle } } : {}),
    ...(credit ? { credit: { text: credit.text.trim(), href: credit.sourceUrl.trim() } } : {}),
  };
}

/** The zones of `flow` that hold pictures and nothing else, as figures, by zone id. */
export function zoneFiguresOf(tab: object, flow: ArticleFlow): Map<string, ArticleFigure> {
  const out = new Map<string, ArticleFigure>();
  const zones = flow.blocks.filter((b): b is ArticleZoneBlock => b.type === 'zone' && !!b.at);
  if (zones.length === 0) return out;
  const raw = (tab as { elements?: unknown }).elements;
  if (!Array.isArray(raw)) return out;
  const placed: Placed[] = [];
  for (const el of raw as StoredElement[]) {
    const box = el && typeof el === 'object' ? boxOf(el) : null;
    if (box) placed.push({ el, box });
  }
  const origins = pageOrigins(tab, zones, placed);
  for (const z of zones) {
    const origin = origins.get(z.at!.page);
    if (!origin) continue;
    const rect = { x: origin.x + z.at!.x, y: origin.y + z.at!.y, w: z.width, h: z.height };
    const members = placed.filter(({ box }) => {
      const cx = box.x + box.width / 2;
      const cy = box.y + box.height / 2;
      return cx >= rect.x && cx <= rect.x + rect.w && cy >= rect.y && cy <= rect.y + rect.h;
    });
    if (members.length === 0 || !members.every(({ el }) => isPicture(el))) continue;
    members.sort((a, b) => a.box.x - b.box.x || a.box.y - b.box.y);
    const layout: FigureLayout =
      z.wrap === 'left' || z.wrap === 'right'
        ? `wrap-${z.wrap}`
        : z.width >= FULL_WIDTH
          ? 'full'
          : 'inset';
    out.set(z.id, {
      layout,
      align: z.align === 'left' || z.align === 'right' ? z.align : 'center',
      width: Math.round(z.width),
      pictures: members.map(({ el, box }) => pictureOf(el, box)),
    });
  }
  return out;
}

/** The address a picture of the writing (or a cover) is read at: through the media service, named with the item (and
 *  for a knowledgebase, the page) that places it. A gallery id is address-safe as it is. */
export function pictureSrc(imageId: string, itemId: string, tabId?: string): string {
  const tab = tabId ? `&t=${encodeURIComponent(tabId)}` : '';
  return `/api/images/${imageId}?d=${encodeURIComponent(itemId)}${tab}`;
}

/** The width a figure is drawn at, at most, CSS px. */
function shownWidth(fig: ArticleFigure): number {
  if (fig.layout === 'full') return FIGURE_COLUMN;
  const cap = fig.layout === 'inset' ? FIGURE_COLUMN : FIGURE_COLUMN * WRAP_SHARE;
  return Math.round(Math.min(fig.width, cap));
}

function captionHtml(pictures: readonly FigurePicture[]): string {
  const parts: string[] = [];
  for (const p of pictures) {
    if (p.caption) {
      const title = p.caption.title ? `<strong>${escapeHtml(p.caption.title)}</strong>` : '';
      const line = p.caption.subtitle ? escapeHtml(p.caption.subtitle) : '';
      parts.push([title, line].filter(Boolean).join(' '));
    }
    if (p.credit)
      parts.push(
        `<span class="credit"><a href="${escapeHtml(p.credit.href)}" rel="noopener nofollow">${escapeHtml(p.credit.text)}</a></span>`,
      );
  }
  return parts.length ? `<figcaption>${parts.join(' ')}</figcaption>` : '';
}

/** A figure as HTML: each picture in a box of the shape the article shows it in, then its caption. `src` names where
 *  a picture is read. */
export function figureHtml(fig: ArticleFigure, src: (imageId: string) => string): string {
  const many = fig.pictures.length > 1;
  const width = shownWidth(fig);
  const each = Math.round(width / fig.pictures.length);
  // On a phone every figure runs the screen (a row stacks); wider, its own width, or its share of a row.
  const phone = fig.layout === 'full' || fig.layout === 'inset' ? width + 48 : 639;
  const sizes = many
    ? `(max-width: 639px) 100vw, (max-width: ${width + 48}px) ${Math.round(100 / fig.pictures.length)}vw, ${each}px`
    : `(max-width: ${phone}px) 100vw, ${width}px`;
  const classes = [
    'zone',
    many ? 'zone-pictures' : 'zone-picture',
    `align-${fig.align}`,
    ...(fig.layout === 'full' ? ['zone-full'] : []),
    ...(fig.layout === 'wrap-left' || fig.layout === 'wrap-right' ? [fig.layout] : []),
  ];
  // Its width rides as a variable, so the page's own rules may let it run the screen on a phone.
  const style = fig.layout === 'full' ? '' : ` style="--fig-w:${width}px"`;
  const pics = fig.pictures
    .map(
      (p) =>
        `<span class="pic" style="aspect-ratio:${p.width}/${p.height}"><img src="${escapeHtml(src(p.imageId))}" alt="${escapeHtml(p.alt)}" width="${p.width}" height="${p.height}" sizes="${sizes}" loading="lazy" decoding="async"${p.cover ? ' class="fit-cover"' : ''}></span>`,
    )
    .join('');
  return `<figure class="${classes.join(' ')}"${style}>${many ? `<span class="pics">${pics}</span>` : pics}${captionHtml(fig.pictures)}</figure>`;
}

/** The writing's figures as `articleHtml` takes them, and the picture addresses they draw. */
export function writingFigures(
  tab: object,
  flow: ArticleFlow,
  src: (imageId: string) => string,
): { figure: (zone: ArticleZoneBlock) => string | null; pictures: string[] } {
  const figures = zoneFiguresOf(tab, flow);
  const pictures: string[] = [];
  return {
    figure: (zone) => {
      const fig = figures.get(zone.id);
      if (!fig) return null;
      for (const p of fig.pictures) pictures.push(src(p.imageId));
      return figureHtml(fig, src);
    },
    pictures,
  };
}

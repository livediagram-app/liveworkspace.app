// A tab drawn for a review (docs/specs/027-repositories/blueprints/link-review.md "Marks"): the shared renderer's
// picture, as `graph render` and the editor's export draw it, with each changed element outlined over everything
// else. Each kind of change has its own colour and its own line, so colour is never the only mark (RL47). Pure.

import {
  contentBounds,
  r2,
  renderElementsToSvg,
  visibleLayerElements,
} from '@livediagram/document';
import type { Tab } from '@livediagram/document';
import { resolveIconExportArt, resolveStickerArt } from '@liveworkspace/icons/resolve';
import {
  REVIEW_KEY_MIN_SIZE,
  REVIEW_KEY_WIDTHS,
  REVIEW_MARK_OFFSET,
  REVIEW_MARK_STROKE,
} from './constants';
import type { ReviewStatus } from './review-diff';

export type ReviewMark = { id: string; kind: ReviewStatus };

// GitHub's diff colours, each with a line of its own.
export const MARK_STYLES: Record<ReviewStatus, { stroke: string; dash: string | null }> = {
  added: { stroke: '#1a7f37', dash: null },
  changed: { stroke: '#9a6700', dash: '8 5' },
  removed: { stroke: '#cf222e', dash: '2 5' },
};

function markRect(tab: Tab, el: Tab['elements'][number], kind: ReviewStatus): string {
  const b = contentBounds([el], undefined, tab.elements);
  const { stroke, dash } = MARK_STYLES[kind];
  const line = dash ? ` stroke-dasharray="${dash}" stroke-linecap="round"` : '';
  return `<rect x="${r2(b.x - REVIEW_MARK_OFFSET)}" y="${r2(b.y - REVIEW_MARK_OFFSET)}" width="${r2(b.w + REVIEW_MARK_OFFSET * 2)}" height="${r2(b.h + REVIEW_MARK_OFFSET * 2)}" rx="6" fill="none" stroke="${stroke}" stroke-width="${REVIEW_MARK_STROKE}"${line}/>`;
}

// A placeholder at its element's own size: a plain box with a picture sign, and no text to be cut short (RL51).
function placeholderHref(width: number, height: number): string {
  const [w, h] = [r2(width), r2(height)];
  const side = Math.min(32, Math.min(width, height) * 0.5);
  const at = `translate(${r2((width - side) / 2)} ${r2((height - side) / 2)}) scale(${side / 24})`;
  const svg =
    `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">` +
    `<rect x="0.75" y="0.75" width="${r2(Math.max(0, width - 1.5))}" height="${r2(Math.max(0, height - 1.5))}" rx="6" fill="#f1f5f9" stroke="#94a3b8" stroke-width="1.5" stroke-dasharray="4 4"/>` +
    `<g transform="${at}" fill="none" stroke="#64748b" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">` +
    '<rect x="3" y="3" width="18" height="18" rx="2"/><circle cx="9" cy="9" r="2"/><path d="m21 15-3.1-3.1a2 2 0 0 0-2.8 0L6 21"/></g></svg>';
  return `data:image/svg+xml;base64,${btoa(svg)}`;
}

// The tab with each image that has no bytes given an id of its own, so its placeholder is drawn at its size.
function withPlaceholders(tab: Tab, images: ReadonlyMap<string, string>) {
  const hrefs = new Map(images);
  const elements = tab.elements.map((el) => {
    if (el.type !== 'image' || (el.imageId && images.has(el.imageId))) return el;
    const imageId = `placeholder ${el.id}`;
    hrefs.set(imageId, placeholderHref(el.width, el.height));
    return { ...el, imageId };
  });
  return { tab: { ...tab, elements }, hrefs };
}

// Each entry's word and where it starts, in letter sizes from the strip's left; then the strip's size in them.
const KEY: readonly [ReviewStatus, string, number][] = [
  ['added', 'Added', 1],
  ['changed', 'Changed', 8.2],
  ['removed', 'Removed', 16.7],
];
const KEY_WIDTH = 24.9;
const KEY_HEIGHT = 2.4;

// The picture with its key in a white strip below the drawing, sized to the picture's width (RL52).
function withKey(svg: string): string {
  const [root, x, y, w, h] = /^<svg [^>]*viewBox="(\S+) (\S+) (\S+) (\S+)">/.exec(svg)!;
  const [left, top, width, height] = [x, y, w, h].map(Number) as [number, number, number, number];
  const size = Math.max(REVIEW_KEY_MIN_SIZE, width / REVIEW_KEY_WIDTHS);
  const across = Math.max(width, KEY_WIDTH * size);
  const down = height + KEY_HEIGHT * size;
  const middle = top + height + (KEY_HEIGHT * size) / 2;
  const entries = KEY.map(([kind, word, from]) => {
    const at = left + from * size;
    const { stroke, dash } = MARK_STYLES[kind];
    const line = dash
      ? ` stroke-dasharray="${dash
          .split(' ')
          .map((n) => r2((Number(n) * size) / 18))
          .join(' ')}" stroke-linecap="round"`
      : '';
    return (
      `<rect x="${r2(at)}" y="${r2(middle - size * 0.55)}" width="${r2(size * 2)}" height="${r2(size * 1.1)}" rx="${r2(size * 0.25)}" fill="none" stroke="${stroke}" stroke-width="${r2(size / 6)}"${line}/>` +
      `<text x="${r2(at + size * 2.5)}" y="${r2(middle + size * 0.36)}" font-family="Inter, sans-serif" font-size="${r2(size)}" fill="#1f2328">${word}</text>`
    );
  });
  const strip = `<rect x="${r2(left)}" y="${r2(top + height)}" width="${r2(across)}" height="${r2(KEY_HEIGHT * size)}" fill="#ffffff"/>`;
  const open = `<svg xmlns="http://www.w3.org/2000/svg" width="${r2(across)}" height="${r2(down)}" viewBox="${r2(left)} ${r2(top)} ${r2(across)} ${r2(down)}">`;
  const end = svg.lastIndexOf('</svg>');
  return `${open}${svg.slice(root.length, end)}<g data-review-key="">${strip}${entries.join('')}</g>\n${svg.slice(end)}`;
}

// The tab as SVG with `images` (image id to data URL) in place, before its marks and key: what a picture shows of it.
export function drawnSvg(source: Tab, images: ReadonlyMap<string, string>): string {
  const { tab, hrefs } = withPlaceholders(source, images);
  return renderElementsToSvg(tab, {
    resolveIconArt: resolveIconExportArt,
    resolveStickerArt,
    resolveImageHref: (id) => hrefs.get(id),
  });
}

// That drawing with its marks over everything and the key below; a mark on an element no layer shows is left out.
export function reviewSvg(
  tab: Tab,
  marks: readonly ReviewMark[],
  images: ReadonlyMap<string, string> = new Map(),
): string {
  const svg = drawnSvg(tab, images);
  const shown = new Map(visibleLayerElements(tab.elements, tab.layers).map((el) => [el.id, el]));
  const rects = marks.flatMap(({ id, kind }) => {
    const el = shown.get(id);
    return el ? [markRect(tab, el, kind)] : [];
  });
  if (rects.length === 0) return withKey(svg);
  const end = svg.lastIndexOf('</svg>');
  return withKey(
    `${svg.slice(0, end)}<g data-review-marks="">${rects.join('')}</g>\n${svg.slice(end)}`,
  );
}

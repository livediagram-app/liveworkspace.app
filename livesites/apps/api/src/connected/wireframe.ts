// A livedesign wireframe page's elements, for Start a Site's From a livedesign Wireframe (docs/specs/030-site/
// site-ai.md "From a livedesign Wireframe"): the design's first tab read with the person's grant, the page's
// elements found by the same page layout livedesign draws with, and each reduced to what the conversion reads (its
// box, its words and their size). Pictures come over as placeholders with their words: another design's pictures
// are not the site's to publish.
import { elementsOnPage, layOutPages, type Element, type Page } from '@livesites/design';

export type WireframeElement = {
  id: string;
  type: string;
  x: number;
  y: number;
  width: number;
  height: number;
  text?: string;
  fontSize?: number;
  alt?: string;
};

export const WIREFRAME_ELEMENTS_MAX = 400;

const PRESET_PX: Readonly<Record<string, number>> = { sm: 14, md: 18, lg: 28 };

function fontSizeOf(e: Record<string, unknown>): number | undefined {
  const size = e.textSize;
  if (typeof size === 'number' && Number.isFinite(size)) return size;
  if (typeof size === 'string' && size in PRESET_PX) return PRESET_PX[size];
  if (size === 'scale' && typeof e.height === 'number')
    return Math.max(12, Math.min(72, e.height * 0.45));
  return undefined;
}

/** The page's elements as the conversion reads them, top-left first, at most WIREFRAME_ELEMENTS_MAX. */
export function wireframeElements(tab: object, pageId: string): WireframeElement[] | null {
  const pages = (tab as { pages?: unknown }).pages;
  const elements = (tab as { elements?: unknown }).elements;
  if (!Array.isArray(pages) || !pages.some((p: { id?: unknown }) => p?.id === pageId)) return null;
  if (!Array.isArray(elements)) return [];
  let on: Element[];
  try {
    on = elementsOnPage(elements as Element[], layOutPages(pages as Page[]), pageId);
  } catch {
    return null;
  }
  const out: WireframeElement[] = [];
  for (const raw of on) {
    const e = raw as unknown as Record<string, unknown>;
    if (typeof e.id !== 'string' || typeof e.type !== 'string') continue;
    const box = [e.x, e.y, e.width, e.height];
    if (!box.every((n) => typeof n === 'number' && Number.isFinite(n))) continue;
    const label = typeof e.label === 'string' ? e.label.trim().slice(0, 4000) : '';
    const alt = typeof e.alt === 'string' ? e.alt.trim().slice(0, 300) : '';
    const fontSize = fontSizeOf(e);
    out.push({
      id: e.id,
      type: e.type,
      x: e.x as number,
      y: e.y as number,
      width: e.width as number,
      height: e.height as number,
      ...(label ? { text: label } : {}),
      ...(fontSize ? { fontSize } : {}),
      ...(alt ? { alt } : {}),
    });
    if (out.length >= WIREFRAME_ELEMENTS_MAX) break;
  }
  return out;
}

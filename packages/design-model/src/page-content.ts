// What sits on a page (docs/specs/007-editor/pages-mode.md), and the page's own surface, so elements with no colour of
// their own are inked for a dark page (re-inking colours of their own is page-ink.ts). Pure.
import { canvasSurface, isLightColor, type CanvasSurface } from './colors';
import {
  buildElementIndex,
  endpointPosition,
  type ElementIndex as SharedElementIndex,
} from '@liveworkspace/element-model/geometry';
import type { Page, PageFill, PageRect } from './page';
import { rowPageAt } from './page-layout';
import { pageImageTone } from './page-image';
import { isBoxed, type Element } from './element-union';

type ElementIndex = SharedElementIndex<Element>;
type PlacedPage = Pick<Page, 'id' | 'background'> & { rect: PageRect };

type Point = { x: number; y: number };

/** Where an element sits for the purpose of "which page is it on": a box's centre, an arrow's
 *  midpoint between its resolved ends. */
export function elementAnchorPoint(
  el: Element,
  elements: readonly Element[] | ElementIndex,
): Point {
  if (isBoxed(el)) return { x: el.x + el.width / 2, y: el.y + el.height / 2 };
  const all = elements as Element[] | ElementIndex;
  const a = endpointPosition(el.from, all);
  const b = endpointPosition(el.to, all);
  return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
}

/** The ids of every element on the page: whose anchor point lies on it. */
export function elementIdsOnPage(
  elements: Element[],
  pages: readonly PlacedPage[],
  pageId: string,
): Set<string> {
  const ids = new Set<string>();
  const index = buildElementIndex(elements);
  for (const el of elements) {
    const page = rowPageAt(pages, elementAnchorPoint(el, index));
    if (page?.id === pageId) ids.add(el.id);
  }
  return ids;
}

/** The elements on the page (see elementIdsOnPage), in the tab's order. */
export function elementsOnPage<E extends Element>(
  elements: E[],
  pages: readonly PlacedPage[],
  pageId: string,
): E[] {
  const ids = elementIdsOnPage(elements, pages, pageId);
  return elements.filter((el) => ids.has(el.id));
}

/** The colour a page's fill reads as: a solid's colour, a gradient's two stops averaged, a
 *  picture's tone under its overlay. */
export function pageFillTone(fill: PageFill): string {
  if (fill.kind === 'solid') return fill.color;
  if (fill.kind === 'image') return pageImageTone(fill);
  const rgb = (hex: string) => {
    const h = hex.length === 4 ? hex.replace(/^#(.)(.)(.)$/, '#$1$1$2$2$3$3') : hex;
    return [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
  };
  const a = rgb(fill.from);
  const b = rgb(fill.to);
  return (
    '#' +
    a
      .map((v, i) =>
        Math.round((v + b[i]!) / 2)
          .toString(16)
          .padStart(2, '0'),
      )
      .join('')
  );
}

/** The surface a page's own fill makes, or null for the plain paper (which leaves elements inked
 *  as the canvas inks them). */
export function pageSurface(page: Pick<Page, 'background'>): CanvasSurface | null {
  const fill = page.background?.fill;
  return fill ? canvasSurface(pageFillTone(fill)) : null;
}

/** Whether a page's fill is dark: its elements with no colour of their own take light ink. */
export function pageIsDark(page: Pick<Page, 'background'>): boolean {
  const fill = page.background?.fill;
  return !!fill && !isLightColor(pageFillTone(fill));
}

/** The tone of the page with a fill of its own under every element, by element id: what a label
 *  with no fill of its own is read against (docs/specs/011-theme/light-and-dark.md "A page's own
 *  paper"). Elements on the paper, or on no page, are absent. Each page's tone is worked out once. */
export function elementPageTones(
  elements: Element[],
  pages: readonly PlacedPage[],
): Map<string, string> {
  const out = new Map<string, string>();
  if (!pages.some((p) => p.background?.fill)) return out;
  const tones = new Map<PlacedPage, string | null>();
  // An arrow's ends looked up by id, not by a search of the tab each: the canvas asks on every render.
  const index = buildElementIndex(elements);
  for (const el of elements) {
    const page = rowPageAt(pages, elementAnchorPoint(el, index));
    if (!page) continue;
    let tone = tones.get(page);
    if (tone === undefined) {
      const fill = page.background?.fill;
      tone = fill ? pageFillTone(fill) : null;
      tones.set(page, tone);
    }
    if (tone) out.set(el.id, tone);
  }
  return out;
}

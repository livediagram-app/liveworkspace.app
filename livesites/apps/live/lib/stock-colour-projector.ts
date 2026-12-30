// How an export draws one element (docs/specs/011-theme/light-and-dark.md): every colour stored by name in its version
// for the canvas surface, and each colour the tab's theme painted as the same slot in the export's half (themeViewMap),
// before the stock colours resolve.
//
// An element on a page with a fill of its own ("A page's own paper") is drawn for that page: its theme colours in the
// half that matches the page's surface, its stock colours for that surface.
import {
  canvasSurface,
  elementPageTones,
  resolveStockColours,
  viewElementInTheme,
  type CanvasSurface,
  type Element,
  type LaidOutPage,
} from '@livesites/design';

/** The surface of each element on a page with its own fill (elementPageSurfaces), the theme map
 *  for each surface (themeViewMap in that appearance), and, where known, that page's tone
 *  (elementPageTones), which a label with no fill of its own is read against. */
type PageView = {
  surfaces: ReadonlyMap<string, CanvasSurface>;
  maps: Readonly<Record<CanvasSurface, ReadonlyMap<string, string>>>;
  tones?: ReadonlyMap<string, string>;
};

/** The page view of `elements` on `pages`: each one's page tone and the surface it makes, from one
 *  walk (elementPageTones). Undefined where no element sits on a filled page. */
export function pageViewOf(
  elements: Element[],
  pages: readonly LaidOutPage[],
  maps: PageView['maps'],
): PageView | undefined {
  const tones = elementPageTones(elements, pages);
  if (!tones.size) return undefined;
  const surfaces = new Map<string, CanvasSurface>();
  for (const [id, tone] of tones) surfaces.set(id, canvasSurface(tone));
  return { surfaces, maps, tones };
}

/** One element as drawn: on its page's surface where it has one, else on the canvas's. */
export function elementAsSeen(
  el: Element,
  surface: CanvasSurface,
  themeMap: ReadonlyMap<string, string>,
  pageView?: PageView,
): Element {
  const onPage = pageView?.surfaces.get(el.id);
  return onPage
    ? resolveStockColours(
        viewElementInTheme(el, pageView!.maps[onPage], pageView!.tones?.get(el.id)),
        onPage,
      )
    : resolveStockColours(viewElementInTheme(el, themeMap), surface);
}

// The site's category bar, its pure part (docs/specs/004-interface-design/site-editor.md "The category bar"): the
// kinds in the bar's order, how many show and whether named in the room there is, and the words saying where a
// pressed card lands.
import { sectionsOf, type SectionKind, type Site } from '@livesites/design/site';
import { LIBRARY_KINDS, kindLabel } from '@livesites/templates/site';
import type { SiteEditorState } from '../site-editor-store';
import { currentPageId, placementFor } from '../library/library-model';

/** The kinds on the bar, most used first. Every kind of LIBRARY_KINDS, once. */
export const SITE_BAR_ORDER: readonly SectionKind[] = [
  'hero',
  'features',
  'pricing',
  'testimonials',
  'cta',
  'contact',
  'faq',
  'gallery',
  'text',
  'work',
  'team',
  'logos',
  'stats',
  'header',
  'footer',
];

/** A kind as the bar shows it: its short name on the button, its full name for a screen reader and the flyout. */
export type BarKind = (typeof LIBRARY_KINDS)[number];

export const barKinds = (): BarKind[] =>
  SITE_BAR_ORDER.map((kind) => LIBRARY_KINDS.find((k) => k.kind === kind)!);

/** The bar names its kinds while at least this many fit named (a desktop, 1280 wide and up); fewer, and glyphs
 *  alone fit more (a tablet). */
export const MIN_NAMED_KINDS = 3;
/** A glyph-only bar button's width, as CategoryBarButtons draws it (`w-9`). */
export const GLYPH_BUTTON_PX = 36;

/** The bar as measured with every kind shown and named, in screen px from the card's left edge. */
export type SiteBarMeasure = {
  /** Each kind button's right edge. */
  ends: readonly number[];
  /** The first kind button's left edge. */
  start: number;
  /** The space between two buttons. */
  gap: number;
  /** More's width, named. */
  more: number;
  /** From More's right edge to the card's right edge: the breakpoint switch named, Preview Dark, the divider, the
   *  padding. */
  trailing: number;
  /** How much narrower that is with the switch as glyphs. */
  trailingGlyphSaving: number;
  /** Screen px per CSS px (the toolbar's UI scale), which a glyph button's GLYPH_BUTTON_PX is drawn at; 1 if absent. */
  scale?: number;
};

export type SiteBarFold = { labels: boolean; shown: number };

/** How the bar fits `room` px: as many kinds as fit named, beside More and what closes the bar, while that is at least
 *  MIN_NAMED_KINDS; otherwise as many glyphs as fit. More always shows (the Connected kinds live there). */
export function siteBarFold(m: SiteBarMeasure, room: number): SiteBarFold {
  const count = m.ends.length;
  let named = count;
  while (named > 0 && m.ends[named - 1]! + m.gap + m.more + m.trailing > room) named -= 1;
  if (named >= Math.min(MIN_NAMED_KINDS, count)) return { labels: true, shown: named };
  const trailing = m.trailing - m.trailingGlyphSaving;
  const glyph = GLYPH_BUTTON_PX * (m.scale ?? 1);
  const step = glyph + m.gap;
  let shown = count;
  while (shown > 0 && m.start + shown * step + glyph + trailing > room) shown -= 1;
  return { labels: false, shown };
}

/** Where a pressed card lands, as the flyout's footer says it: "after Logos", "before Features", "at the end of
 *  Home", "as the site's header". */
export function placementWords(
  site: Site,
  kind: SectionKind,
  state: Pick<SiteEditorState, 'insertAt' | 'selection' | 'pageId'>,
): string {
  if (kind === 'header') return "as the site's header";
  if (kind === 'footer') return "as the site's footer";
  const place = placementFor(site, kind, state);
  if (!place) return 'to the page';
  const own = sectionsOf(site, place.pageId);
  const page = site.pages.find((p) => p.id === place.pageId);
  const pageName = page?.title || 'the page';
  if (place.index === undefined || place.index >= own.length) {
    const last = own.at(-1);
    return last ? `after ${kindLabel(last.kind)}` : `at the end of ${pageName}`;
  }
  if (place.index > 0) return `after ${kindLabel(own[place.index - 1]!.kind)}`;
  return `before ${kindLabel(own[0]!.kind)}`;
}

/** The current page's title, for the page chip. */
export function currentPageTitle(site: Pick<Site, 'pages'>, pageId: string | null): string {
  const id = currentPageId(site, pageId);
  return site.pages.find((p) => p.id === id)?.title || 'Untitled Page';
}

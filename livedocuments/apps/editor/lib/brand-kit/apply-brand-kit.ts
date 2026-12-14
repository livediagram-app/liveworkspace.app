// A brand kit worn by a tab (docs/specs/011-theme/brand-kit.md "What applying changes"), as pure tab transforms: the
// kit's theme exactly as picking a theme lands, the body face as the tab's font, the heading face on every heading,
// the kit's faces and accent on every article, and the logo on a deck's title slide. The Brand card, the Brand Fonts
// card, the Logo switch and a new team document starting branded each commit one of these as one undo step.
import {
  articlesOf,
  BRAND_LOGO_ID_PREFIX,
  drawnTextSize,
  isBrandLogo,
  kitThemeColoursOf,
  kitThemeId,
  layOutPages,
  pageIsDark,
  pageKindOf,
  pagesOf,
  withArticleStyleChanged,
  type Appearance,
  type Element,
  type Tab,
  type TextSize,
} from '@livedocuments/document';
import { labelFontPx } from '@liveworkspace/model-core/label-font';
import { brandColourOf, type BrandKit } from '@liveworkspace/settings/brand-kit';
import { withThemeApplied } from '@/lib/tab-theme-apply';
import { carriesText, withTabFont } from '@/lib/tab-style-transforms';

/** The smallest a text's words draw at to count as a heading. */
export const BRAND_HEADING_MIN_PX = 36;
/** The logo on a title slide: its inset from the page's top left, its height, and the most of the page's width. */
export const BRAND_LOGO_INSET = 32;
export const BRAND_LOGO_HEIGHT = 56;
const BRAND_LOGO_MAX_SHARE = 1 / 3;

/** A logo as the document names it: a gallery id (or, offline, the bytes) and the picture's own size. */
export type PlacedLogo = { imageId: string; width: number; height: number };

/** The theme a kit dresses a tab in. */
export const brandKitThemeId = (kit: BrandKit): string =>
  kitThemeId(kitThemeColoursOf(kit.colours));

/** Whether the tab wears the kit: its theme the kit's and its font the kit's body face. */
export function wearsBrandKit(tab: Pick<Tab, 'theme' | 'font'>, kit: BrandKit): boolean {
  return tab.theme === brandKitThemeId(kit) && tab.font === kit.fonts.body;
}

/** Whether the tab's texts and articles are in the kit's two faces (the Brand Fonts card's In Use). */
export function wearsBrandFonts(tab: Tab, kit: BrandKit): boolean {
  if (tab.font !== kit.fonts.body) return false;
  const size = tab.defaultTextSize ?? 'md';
  return tab.elements.every((el) => !isHeading(el, size) || el.font === kit.fonts.heading);
}

/** Whether the tab has a slide deck, whose title slide can carry the logo. */
export const hasTitleSlide = (tab: Tab): boolean => {
  const first = pagesOf(tab)[0];
  return !!first && pageKindOf(first) === 'slide';
};

/** Whether the tab's title slide carries a kit's logo. */
export const hasBrandLogo = (tab: Pick<Tab, 'elements'>): boolean => tab.elements.some(isBrandLogo);

/** Which of the kit's logos the title slide takes: the dark-pages one on a dark page, each falling back to the other. */
export function brandLogoSide(tab: Tab): 'light' | 'dark' {
  const first = pagesOf(tab)[0];
  return first && pageIsDark(first) ? 'dark' : 'light';
}

// A text whose words draw at 36 px or more.
function isHeading(el: Element, fallback: TextSize): boolean {
  if (el.type !== 'text') return false;
  const size = drawnTextSize(el, fallback);
  return size !== 'scale' && labelFontPx(size) >= BRAND_HEADING_MIN_PX;
}

/** The tab in the kit's faces: the body face as its font (every text following it), the heading face on every
 *  heading, and every article in both. */
export function withBrandFonts(tab: Tab, kit: BrandKit): Tab {
  const size = tab.defaultTextSize ?? 'md';
  // Headings read on the sizes before the tab font clears every element's own face.
  const headings = new Set(tab.elements.filter((el) => isHeading(el, size)).map((el) => el.id));
  const lettered = withTabFont(tab, kit.fonts.body);
  const elements = lettered.elements.map((el) =>
    headings.has(el.id) ? { ...el, font: kit.fonts.heading } : el,
  );
  return withBrandArticles({ ...lettered, elements }, kit, false);
}

/**
 * The kit's faces on what a draft made (docs/specs/011-theme/brand-kit.md "AI page building"): each of `ids` that
 * carries words takes the heading face when it draws as a heading, else the body face (by following the tab's font
 * when that is the body face), and each of `flows` both faces and the kit's accent. Everything else is left as it is.
 */
export function withBrandFacesOn(
  tab: Tab,
  kit: BrandKit,
  ids: ReadonlySet<string>,
  flows: readonly string[] = [],
): Tab {
  const size = tab.defaultTextSize ?? 'md';
  const follows = tab.font === kit.fonts.body;
  const elements = tab.elements.map((el) => {
    if (!ids.has(el.id) || !carriesText(el)) return el;
    const face = isHeading(el, size) ? kit.fonts.heading : follows ? null : kit.fonts.body;
    if (face) return el.font === face ? el : { ...el, font: face };
    if (!('font' in el)) return el;
    const next = { ...el };
    delete next.font;
    return next;
  });
  return withBrandArticles({ ...tab, elements }, kit, true, flows);
}

// Every article (or those of `only`) in the kit's two faces, and, when the whole kit is applied, its accent.
function withBrandArticles(
  tab: Tab,
  kit: BrandKit,
  accent: boolean,
  only?: readonly string[],
): Tab {
  const hex = brandColourOf(kit, 'accent')?.hex ?? brandColourOf(kit, 'primary')?.hex;
  let out = tab;
  for (const flow of only ?? Object.keys(articlesOf(tab))) {
    if (!articlesOf(out)[flow]) continue;
    out = withArticleStyleChanged(out, flow, {
      patch: {
        headingFont: kit.fonts.heading,
        bodyFont: kit.fonts.body,
        ...(accent && hex ? { accent: hex } : {}),
      },
    });
  }
  return out;
}

/** The tab with its title slide's logo `logo`, or none: any kit logo it had taken away first, so applying again moves
 *  and redraws it rather than adding a second. A tab with no slide deck is handed back as it was. */
export function withBrandLogo(tab: Tab, logo: PlacedLogo | null, name = ''): Tab {
  const kept = tab.elements.filter((el) => !isBrandLogo(el));
  const base = kept.length === tab.elements.length ? tab : { ...tab, elements: kept };
  if (!logo || !hasTitleSlide(base) || logo.width <= 0 || logo.height <= 0) return base;
  const page = layOutPages(pagesOf(base))[0]!;
  const aspect = logo.width / logo.height;
  const most = page.rect.width * BRAND_LOGO_MAX_SHARE;
  const width = Math.min(BRAND_LOGO_HEIGHT * aspect, most);
  const height = width / aspect;
  const element = {
    id: `${BRAND_LOGO_ID_PREFIX}${page.id}`,
    type: 'image',
    x: Math.round(page.rect.x + BRAND_LOGO_INSET),
    y: Math.round(page.rect.y + BRAND_LOGO_INSET),
    width: Math.round(width),
    height: Math.round(height),
    imageId: logo.imageId,
    naturalWidth: logo.width,
    naturalHeight: logo.height,
    objectFit: 'contain',
    aspectLocked: true,
    alt: name ? `${name} logo` : 'Logo',
  } as Element;
  return { ...base, elements: [...base.elements, element] };
}

/**
 * The tab wearing the kit (one undo step for its caller): the kit's theme as picking it lands, the kit's faces
 * (withBrandFonts), every article's accent, and the title slide's logo when one is handed in (null takes any away;
 * undefined leaves the logo as it is).
 */
export function withBrandKitApplied(
  tab: Tab,
  kit: BrandKit,
  options: { logo?: PlacedLogo | null; appearance?: Appearance } = {},
): Tab {
  const themed = withThemeApplied(tab, brandKitThemeId(kit), options.appearance);
  const lettered = withBrandFonts(themed, kit);
  const accented = withBrandArticles(lettered, kit, true);
  return options.logo === undefined ? accented : withBrandLogo(accented, options.logo, kit.name);
}

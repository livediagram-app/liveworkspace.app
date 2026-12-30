// A build's shared assets (blueprint site-build.md "CSS", "Fonts", "Pictures"): the site sheet and each page's own
// sheet, the favicon, the heading face's preload and the social card. Pure.

import { pageTransitionCss } from '@livesites/design/site';
import { BASE_CSS } from './base-css';
import { splitSiteCss } from './css';
import type { DrawnPage } from './draw';
import { file, TYPES } from './files';
import { fontFaceCss, fontPath, preloadFont } from './fonts';
import { shortHash } from './hash';
import { mediaPath, widthsFor } from './pictures';
import type { BuildFile, BuildInput, ImageAsset } from './types';

export type Stylesheets = {
  /** The site sheet every page links. */
  site: BuildFile;
  /** Each page's own sheet, by page id; two pages with the same own rules share one file. */
  pages: Map<string, BuildFile>;
};

/** The site sheet (the build's base, the faces, the site's page transition, the rules every page shares, `extra`'s),
 *  then each page's own. The page transition is every page's, so the page left and the page arrived at agree. */
export async function stylesheets(
  input: BuildInput,
  drawn: readonly DrawnPage[],
  extra: readonly string[],
): Promise<Stylesheets> {
  const sheets = splitSiteCss(
    [BASE_CSS, fontFaceCss(input.assets.fonts), pageTransitionCss(input.site.theme)],
    drawn.map((d) => d.css),
    extra,
  );
  const css = sheets.site;
  const site = await file(`_assets/site.${await shortHash(css)}.css`, TYPES.css, css, 'immutable');
  const pages = new Map<string, BuildFile>();
  for (const [i, d] of drawn.entries()) {
    const own = sheets.pages[i] ?? '';
    if (!own) continue;
    pages.set(
      d.page.id,
      await file(`_assets/page.${await shortHash(own)}.css`, TYPES.css, own, 'immutable'),
    );
  }
  return { site, pages };
}

/** The page sheets, each once. */
export const pageSheetFiles = (sheets: Stylesheets): BuildFile[] => [
  ...new Map([...sheets.pages.values()].map((f) => [f.path, f])).values(),
];

export type SiteLooks = {
  /** The favicon the site uploaded, if any. */
  favAsset: ImageAsset | undefined;
  favicon: { href: string; type: string };
  /** The heading face's preload: its tag and its bytes. */
  fontPreloadTag: string | null;
  fontBytes: number;
  /** The logo search engines are given: the uploaded favicon. */
  logo: string | null;
};

export function siteLooks(input: BuildInput): SiteLooks {
  const { site } = input;
  const fonts = input.assets.fonts;
  const favAsset = site.settings.favicon ? input.assets.images[site.settings.favicon] : undefined;
  const favicon = favAsset
    ? { href: mediaPath(favAsset.sha), type: favAsset.contentType }
    : { href: '/favicon.svg', type: TYPES.svg };
  const headingFamily = fontFamilyOf(input, 'heading');
  const fontPreload = preloadFont(fonts, headingFamily, site.theme.type.headingWeight);
  const fontPreloadTag = fontPreload
    ? `<link rel="preload" as="font" type="font/woff2" href="${fontPath(fontPreload.sha)}" crossorigin>`
    : null;
  const logo = favAsset ? `${input.origin}${mediaPath(favAsset.sha)}` : null;
  return { favAsset, favicon, fontPreloadTag, fontBytes: fontPreload?.bytes ?? 0, logo };
}

/** The picture a page is shared with, at the largest width it is offered in up to 1440. */
export function socialCard(
  input: BuildInput,
  address: string | undefined,
): { url: string; width: number; height: number; alt: string } | null {
  const asset: ImageAsset | undefined = address ? input.assets.images[address] : undefined;
  if (!asset) return null;
  const widths = widthsFor(asset);
  const w = widths.includes(1440) ? 1440 : widths[widths.length - 1]!;
  return {
    url: `${input.origin}${mediaPath(asset.sha, w)}`,
    width: w,
    height: Math.round((asset.height / asset.width) * w),
    alt: input.site.settings.name,
  };
}

/** The family name of the Theme's heading or body face, as the font files name it. */
function fontFamilyOf(input: BuildInput, which: 'heading' | 'body'): string | null {
  const id = input.site.theme.type[which];
  const files = input.assets.fonts;
  // The api names each file by the family's display name; the theme stores the id (`playfair-display`).
  const wanted = id.replace(/-/g, ' ').toLowerCase();
  return files.find((f) => f.family.toLowerCase() === wanted)?.family ?? null;
}

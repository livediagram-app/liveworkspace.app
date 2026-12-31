// A published page's `<head>` (docs/specs/040-publishing/publishing.md "SEO and social"), in the spec's order: charset,
// viewport, title, description, canonical, robots, Open Graph, Twitter, theme colour, favicon, preloads, stylesheet,
// JSON-LD. Nothing inline but the JSON-LD, which browsers never run. Pure.

import { esc } from './html';
import { jsonLd } from './seo';

export type HeadInput = {
  lang: string;
  title: string;
  description: string | null;
  canonical: string;
  noIndex: boolean;
  siteName: string;
  /** The social card: an absolute address and its size, or null. */
  image: { url: string; width: number; height: number; alt: string } | null;
  themeColour: string;
  /** `touch`: also the icon of a page kept on a phone's home screen (never an SVG, which none reads). */
  favicon: { href: string; type: string; touch?: true };
  preloads: string[];
  /** The site sheet, then the page's own when it has one. */
  stylesheets: string[];
  /** The page's scripts (a Docs section's search, a Form section's sending), each its own file, deferred. */
  scripts?: string[];
  /** A blog's feed, named on its pages. */
  feed?: { href: string; title: string } | null;
  structured: unknown;
};

/** `en-GB` as Open Graph writes a locale: `en_GB`. */
export function ogLocale(lang: string): string {
  const [language, region] = lang.split('-');
  return region ? `${language!.toLowerCase()}_${region.toUpperCase()}` : language!.toLowerCase();
}

export function headHtml(h: HeadInput): string {
  const meta = (attr: 'name' | 'property', key: string, value: string) =>
    `<meta ${attr}="${key}" content="${esc(value)}">`;
  const lines = [
    '<meta charset="utf-8">',
    '<meta name="viewport" content="width=device-width, initial-scale=1">',
    `<title>${esc(h.title)}</title>`,
    h.description ? meta('name', 'description', h.description) : '',
    `<link rel="canonical" href="${esc(h.canonical)}">`,
    h.noIndex ? '<meta name="robots" content="noindex">' : '',
    meta('property', 'og:type', 'website'),
    meta('property', 'og:site_name', h.siteName),
    meta('property', 'og:title', h.title),
    h.description ? meta('property', 'og:description', h.description) : '',
    meta('property', 'og:url', h.canonical),
    meta('property', 'og:locale', ogLocale(h.lang)),
    ...(h.image
      ? [
          meta('property', 'og:image', h.image.url),
          meta('property', 'og:image:width', String(h.image.width)),
          meta('property', 'og:image:height', String(h.image.height)),
          meta('property', 'og:image:alt', h.image.alt),
        ]
      : []),
    meta('name', 'twitter:card', h.image ? 'summary_large_image' : 'summary'),
    meta('name', 'twitter:title', h.title),
    h.description ? meta('name', 'twitter:description', h.description) : '',
    h.image ? meta('name', 'twitter:image', h.image.url) : '',
    meta('name', 'theme-color', h.themeColour),
    `<link rel="icon" href="${esc(h.favicon.href)}" type="${esc(h.favicon.type)}">`,
    h.favicon.touch ? `<link rel="apple-touch-icon" href="${esc(h.favicon.href)}">` : '',
    ...h.preloads,
    ...h.stylesheets.map((href) => `<link rel="stylesheet" href="${esc(href)}">`),
    h.feed
      ? `<link rel="alternate" type="application/rss+xml" title="${esc(h.feed.title)}" href="${esc(h.feed.href)}">`
      : '',
    ...(h.scripts ?? []).map((src) => `<script src="${esc(src)}" defer></script>`),
    `<script type="application/ld+json">${jsonLd(h.structured)}</script>`,
  ];
  return lines.filter(Boolean).join('\n');
}

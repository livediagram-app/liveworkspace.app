// The site's own files for search engines and browsers (docs/specs/040-publishing/publishing.md "SEO and social"):
// the sitemap, robots.txt, the favicon drawn from the site's initial, and the JSON-LD. Pure.

import { esc } from './html';

/** `sitemap.xml`: every indexable page at its canonical address, the build's date as `lastmod`. */
export function sitemapXml(origin: string, routes: readonly string[], builtAt: string): string {
  const day = builtAt.slice(0, 10);
  const urls = routes
    .map(
      (r) =>
        `<url><loc>${esc(origin + (r === '/' ? '/' : r))}</loc><lastmod>${day}</lastmod></url>`,
    )
    .join('');
  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${urls}</urlset>\n`;
}

/** `robots.txt`: everything allowed, the sitemap named. */
export function robotsTxt(origin: string): string {
  return `User-agent: *\nAllow: /\n\nSitemap: ${origin}/sitemap.xml\n`;
}

/** The favicon a site without its own gets: its name's first letter on the accent, in the accent's ink. */
export function initialFaviconSvg(name: string, accent: string, ink: string): string {
  const letter = [...(name.trim() || 'S')][0]!.toUpperCase();
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><rect width="64" height="64" rx="14" fill="${esc(accent)}"/><text x="32" y="44" text-anchor="middle" font-family="system-ui,-apple-system,Segoe UI,sans-serif" font-size="36" font-weight="700" fill="${esc(ink)}">${esc(letter)}</text></svg>\n`;
}

/** JSON-LD, safe inside a `<script>` element: `<` is escaped so no string can close it. */
export function jsonLd(value: unknown): string {
  return JSON.stringify(value).replace(/</g, '\\u003c');
}

/** The `WebSite` every page carries, and the `Organization` the home page adds. */
export function structuredData(
  origin: string,
  name: string,
  description: string | undefined,
  home: boolean,
  logo: string | null,
): unknown {
  const website = {
    '@type': 'WebSite',
    '@id': `${origin}/#website`,
    url: `${origin}/`,
    name,
    ...(description ? { description } : {}),
  };
  if (!home) return { '@context': 'https://schema.org', ...website };
  return {
    '@context': 'https://schema.org',
    '@graph': [
      website,
      {
        '@type': 'Organization',
        '@id': `${origin}/#organization`,
        url: `${origin}/`,
        name,
        ...(logo ? { logo } : {}),
      },
    ],
  };
}

// What every product's root layout says of its site to search engines and link previews (each product's
// docs/specs/019-marketing/marketing-site.md "SEO and metadata"): the default metadata, and the JSON-LD graph. The
// layout keeps its own markup and boot scripts, which its tests read where they stand.

export type SiteFacts = {
  name: string;
  url: string;
  title: string;
  description: string;
  repo: string;
  // The brand mark served from the origin's root, for a brand search result or Knowledge Graph card.
  logo: string;
};

// metadataBase lets the per-page canonical and openGraph fields use relative URLs and have Next resolve them against the
// production origin; without it Next logs a warning and falls back to localhost in dev, which would leak into previews.
export const siteMetadata = ({ name, url, title, description }: SiteFacts) => ({
  metadataBase: new URL(url),
  title,
  description,
  alternates: { canonical: '/' },
  openGraph: {
    type: 'website' as const,
    url: '/',
    siteName: name,
    title,
    description,
    locale: 'en_GB',
  },
  twitter: { card: 'summary_large_image' as const, title, description },
  robots: { index: true, follow: true },
});

// Organization anchors the brand: its name, logo and repository, so a search engine resolves the product to one thing
// across the site, the repository and what is said of it; the other two point back at it. WebSite is for brand-name
// results, SoftwareApplication for browsing by kind. All restate facts already on the page, and the free offer is true.
// `repoLast` keeps the order liveplanner's app node has always listed its links in.
export function siteJsonLd(
  { name, url, description, repo, logo }: SiteFacts,
  { repoLast = false }: { repoLast?: boolean } = {},
) {
  // The card pre-rendered by the app's app/opengraph-image.tsx at build time.
  const image = `${url}/opengraph-image`;
  // Each its own object: one shared between the nodes would reach the page's data as a reference, not as the words.
  const publisher = () => ({ '@id': `${url}/#org` });
  return {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'Organization',
        '@id': `${url}/#org`,
        name,
        url,
        logo,
        sameAs: [repo],
      },
      {
        '@type': 'WebSite',
        '@id': `${url}/#website`,
        name,
        url,
        description,
        inLanguage: 'en-GB',
        image,
        publisher: publisher(),
      },
      {
        '@type': 'SoftwareApplication',
        '@id': `${url}/#app`,
        name,
        url,
        description,
        applicationCategory: 'BusinessApplication',
        operatingSystem: 'Web',
        inLanguage: 'en-GB',
        image,
        ...(repoLast
          ? { publisher: publisher(), sameAs: [repo] }
          : { sameAs: [repo], publisher: publisher() }),
        offers: { '@type': 'Offer', price: '0', priceCurrency: 'USD' },
      },
    ],
  };
}

// The cross-page transition opt-in (css/page-motion.css), inline in the <head>. The browser only runs a cross-design
// view transition if the new page has opted in by its first paint; from the bundled stylesheet the rule sometimes landed
// after that, the transition was skipped, and the old page logged "Transition was skipped". Inline, it is parsed before
// anything draws.
export const VIEW_TRANSITION_OPT_IN =
  '@media (prefers-reduced-motion: no-preference) { @view-transition { navigation: auto; } }';

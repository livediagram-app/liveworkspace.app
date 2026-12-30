// The shape of a landing page's promises (each product's docs/specs/019-marketing/marketing-site.md "Promises"): four
// things true of the product today. Each app keeps its own words in lib/promises.ts; the art and hues live with the
// band (components/PromisePrism.tsx).

export type PromiseId = 'no-account' | 'open-source' | 'export' | 'private' | 'live';

export type Promise = {
  id: PromiseId;
  // Set large in the card's hue. No Account Needed has none: its title says it all.
  title: string;
  line: string;
  link?: { href: string; label: string; external?: boolean };
};

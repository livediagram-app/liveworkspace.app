// The addresses of a public site (docs/specs/030-knowledgebase/publishing.md "The public site", blueprint P5 and P6):
// the site's own (`/kb/<site>`), chosen by its Editor, and each page's (`/kb/<site>/<page>`), made from its title.
// Read left to right, character by character: no pattern with repeats, so no input is slow. An address made from a
// title is the platform's one (`addressFrom` in @liveworkspace/article), which an article's heading anchors use too.
import { addressFrom } from '@liveworkspace/article/article-html';

export { addressFrom, uniqueAddress } from '@liveworkspace/article/article-html';

export const SITE_ADDRESS_MIN = 3;
export const SITE_ADDRESS_MAX = 48;
export const PAGE_ADDRESS_MAX = 80;

/** Addresses the product keeps for itself or that read as one of its own pages. */
export const RESERVED_SITE_ADDRESSES: ReadonlySet<string> = new Set([
  'admin',
  'api',
  'app',
  'assets',
  'auth',
  'community',
  'docs',
  'document',
  'explorer',
  'help',
  'home',
  'index',
  'kb',
  'live',
  'liveknowledge',
  'liveworkspace',
  'login',
  'new',
  'og',
  'privacy',
  'robots',
  'search',
  'settings',
  'sign-in',
  'sign-up',
  'sitemap',
  'static',
  'status',
  'support',
  'telemetry',
  'terms',
  'www',
]);

/** Page addresses a site's own routes take (`/kb/<site>/search`, `/kb/<site>/og/...`): a page titled "Search" is
 *  `search-2`. */
export const RESERVED_PAGE_ADDRESSES: ReadonlySet<string> = new Set(['search', 'og']);

const isLowerAlnum = (c: string) => (c >= 'a' && c <= 'z') || (c >= '0' && c <= '9');

/** Why a site address cannot be used, or null when it can. */
export function siteAddressRefusal(address: string): 'invalid_address' | 'address_reserved' | null {
  if (address.length < SITE_ADDRESS_MIN || address.length > SITE_ADDRESS_MAX)
    return 'invalid_address';
  let previous = '-';
  for (const c of address) {
    if (c === '-') {
      if (previous === '-') return 'invalid_address';
    } else if (!isLowerAlnum(c)) return 'invalid_address';
    previous = c;
  }
  if (previous === '-') return 'invalid_address';
  return RESERVED_SITE_ADDRESSES.has(address) ? 'address_reserved' : null;
}

/** The site address a knowledgebase is offered first: its name's, padded to the minimum. */
export function defaultSiteAddress(name: string): string {
  let address = addressFrom(name, SITE_ADDRESS_MAX, 'knowledgebase');
  while (address.length < SITE_ADDRESS_MIN) address += '-kb';
  return RESERVED_SITE_ADDRESSES.has(address) ? `${address}-kb` : address;
}

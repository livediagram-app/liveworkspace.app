// A site's free address (docs/specs/040-publishing/publishing.md "The address", hosting.md "Reserved names"): the
// rules a name meets, the reserved list, and a suggestion from the site's name. Pure; the api claims it atomically.

import { trimEdges } from '@livesites/design/site';
import { lookalikeBrand } from './checks/lookalike';

export const NAME_MIN = 3;
export const NAME_MAX = 63;

/** Names the platform uses or that would mislead (hosting.md "Reserved names"). */
export const RESERVED_NAMES: ReadonlySet<string> = new Set([
  'www',
  'staging',
  'mcp',
  'mcp-staging',
  'api',
  'app',
  'apps',
  'admin',
  'administrator',
  'sites',
  'sites-staging',
  'site',
  'static',
  'assets',
  'cdn',
  'media',
  'img',
  'images',
  'fonts',
  'mail',
  'email',
  'smtp',
  'imap',
  'pop',
  'ftp',
  'ns1',
  'ns2',
  'dns',
  'help',
  'support',
  'docs',
  'status',
  'blog',
  'news',
  'about',
  'pricing',
  'login',
  'signin',
  'sign-in',
  'signup',
  'sign-up',
  'account',
  'accounts',
  'auth',
  'oauth',
  'sso',
  'billing',
  'pay',
  'payments',
  'security',
  'abuse',
  'report',
  'legal',
  'privacy',
  'terms',
  'community',
  'explorer',
  'design',
  'editor',
  'preview',
  'dev',
  'test',
  'localhost',
  'livesites',
  'liveworkspace',
  'livediagram',
  'liveplanner',
  'livedocuments',
  'livedesign',
  'livehuddle',
  'liveknowledge',
]);

export type NameRefusal = 'length' | 'characters' | 'edges' | 'punycode' | 'reserved' | 'brand';

export const NAME_REFUSAL_TEXT: Readonly<Record<NameRefusal, string>> = {
  length: `An address is ${NAME_MIN} to ${NAME_MAX} characters long.`,
  characters: 'Use lower-case letters, numbers and hyphens only.',
  edges: 'Start and end the address with a letter or a number.',
  punycode: 'An address can’t have two hyphens in the third and fourth places.',
  reserved: 'That address is kept for livesites itself. Choose another.',
  brand: 'This address looks like it belongs to another company. Choose another.',
};

/** What a person typed, as an address reads it: trimmed and lower-cased (nothing else is changed: they see the rest). */
export function normaliseName(input: string): string {
  return input.trim().toLowerCase();
}

/** Why a name can't be an address, or null when it can (uniqueness is the api's to decide). */
export function validateName(name: string): NameRefusal | null {
  if (name.length < NAME_MIN || name.length > NAME_MAX) return 'length';
  if (!/^[a-z0-9-]+$/.test(name)) return 'characters';
  if (name.startsWith('-') || name.endsWith('-')) return 'edges';
  if (name.slice(2, 4) === '--') return 'punycode';
  if (RESERVED_NAMES.has(name)) return 'reserved';
  if (lookalikeBrand(name)) return 'brand';
  return null;
}

/** A name from a site's name: `Harbour & Hearth` is `harbour-and-hearth`. Accents are dropped, `&` reads "and",
 *  anything else becomes a hyphen; too short is padded with `site`, too long is cut at a hyphen. */
export function nameFrom(siteName: string): string {
  const hyphenated = siteName
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/&/g, ' and ')
    .replace(/[^a-z0-9]+/g, '-');
  const base = trimEdges(hyphenated, '-').replace(/-{2,}/g, '-');
  let name =
    base.length > 40 ? base.slice(0, 40).replace(/-[^-]*$/, '') || base.slice(0, 40) : base;
  if (name.length < NAME_MIN) name = name ? `${name}-site` : 'my-site';
  if (name.slice(2, 4) === '--') name = name.replace(/-+/g, '-');
  return name;
}

/** The first name of `base`, `base-2`, `base-3`, ... that is valid and not `taken`. A base that is refused for
 *  itself (reserved, a brand) starts from `my-site`. */
export function suggestName(siteName: string, taken: (name: string) => boolean): string {
  let base = nameFrom(siteName);
  if (validateName(base)) base = 'my-site';
  for (let n = 1; n < 1000; n++) {
    const name = n === 1 ? base : `${base}-${n}`;
    if (!validateName(name) && !taken(name)) return name;
  }
  return `${base}-${Date.now().toString(36)}`;
}

// A site's free address (docs/specs/040-publishing/hosting.md "Addresses", publishing.md "The address"): the one place
// a free name becomes a URL, and a URL path becomes a free name. Free addresses are paths on the app's own host,
// `https://www.livesites.app/live/<name>` (Thomas, 2026-12-29: "can we not use subdomains for now and use
// /live/*sitename* (unique)"), so moving them back to subdomains later is a change here and in the host's routing.
//
// Inside, a free address keeps its key from the subdomain days, `<name>.<SITES_DOMAIN>`: the KV `host:` key, the
// registry's hostname and a site record's `primary`. That key is never shown and never a URL. Pure.

/** The path free addresses live under on the app's host. Shares `/live` with the editor's `_next` assets, which no
 *  name can collide with: a name starts with a letter or a digit. */
export const FREE_ADDRESS_PATH = '/live';

/** A free name's shape (address.ts in @livesites/site-build holds the full rules, reserved names and all). */
export const FREE_NAME = /^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/;

/** A free address's internal key: `<name>.<sitesDomain>`. */
export function freeAddressKey(name: string, sitesDomain: string): string {
  return `${name}.${sitesDomain}`;
}

/** The name an internal key is for, or null when the key is not a free address's (a custom domain). */
export function nameOfFreeAddressKey(key: string, sitesDomain: string): string | null {
  const suffix = `.${sitesDomain}`;
  if (!key.endsWith(suffix)) return null;
  const name = key.slice(0, -suffix.length);
  return FREE_NAME.test(name) ? name : null;
}

/** The path a free address is served under: `/live/<name>`. */
/** `s` without the slashes it ends in, by a scan: a pattern like `/\/+$/` backtracks polynomially on a long run of
 *  them (CodeQL js/polynomial-redos), and these strings can come from a request. */
export function withoutTrailingSlashes(s: string): string {
  let end = s.length;
  while (end > 0 && s.charCodeAt(end - 1) === 47) end--;
  return s.slice(0, end);
}

export function freeAddressPath(name: string): string {
  return `${FREE_ADDRESS_PATH}/${name}`;
}

/** The free address as a build's origin, every canonical, sitemap and social URL built on it:
 *  `https://www.livesites.app/live/<name>`, no trailing slash. */
export function freeAddressOrigin(appOrigin: string, name: string): string {
  return `${withoutTrailingSlashes(appOrigin)}${freeAddressPath(name)}`;
}

/** What a free name is typed after: `https://www.livesites.app/live/`. */
export function freeAddressBase(appOrigin: string): string {
  return `${withoutTrailingSlashes(appOrigin)}${FREE_ADDRESS_PATH}/`;
}

/** The free address's URL, the one the editor opens, copies and links: its home page, `…/live/<name>/`. */
export function freeAddressUrl(appOrigin: string, name: string): string {
  return `${freeAddressOrigin(appOrigin, name)}/`;
}

/** A request path on the app's host to the free name it is for and the site's own path under it (`/live/x/menu` is
 *  `{ name: 'x', rest: '/menu' }`, `/live/x` is `rest: ''`), or null when it is not a free address's path. */
export function parseFreeAddressPath(pathname: string): { name: string; rest: string } | null {
  const match = /^\/live\/([^/]+)(\/.*)?$/.exec(pathname);
  if (!match || !FREE_NAME.test(match[1]!)) return null;
  return { name: match[1]!, rest: match[2] ?? '' };
}

/** A free address as the editor shows it: no scheme, no leading `www.`, no trailing slash
 *  (`https://www.livesites.app/live/harbour/` reads `livesites.app/live/harbour`). */
export function freeAddressLabel(url: string): string {
  return withoutTrailingSlashes(url.replace(/^https?:\/\//, '').replace(/^www\./, ''));
}

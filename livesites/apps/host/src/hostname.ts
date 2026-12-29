// Which hostname a request is for (docs/specs/040-publishing/hosting.md "Finding a site", "Local development"):
// lower-cased, port and trailing dot dropped; locally, `<name>.localhost` and `?site=<name>` stand for
// `<name>.<SITES_DOMAIN>`.

import { localHostsOn, type Env } from './env';

const NAME = /^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/;

export function siteHostOf(
  request: Request,
  env: Pick<Env, 'SITES_DOMAIN' | 'LOCAL_HOSTS'>,
): string | null {
  const url = new URL(request.url);
  const raw = (request.headers.get('host') ?? url.host).toLowerCase();
  const host = raw.replace(/:\d+$/, '').replace(/\.$/, '');
  if (!host) return null;
  if (localHostsOn(env)) {
    const param = url.searchParams.get('site')?.toLowerCase();
    if (param && NAME.test(param)) return `${param}.${env.SITES_DOMAIN}`;
    // `wrangler dev` rewrites Host to the routes' zone, so a site picked by `?site=` is remembered in a cookie for
    // the pages its links lead to.
    const remembered = devSiteOf(request.headers.get('cookie'));
    if (remembered) return `${remembered}.${env.SITES_DOMAIN}`;
    if (host.endsWith('.localhost')) {
      const name = host.slice(0, -'.localhost'.length);
      return NAME.test(name) ? `${name}.${env.SITES_DOMAIN}` : null;
    }
  }
  return host;
}

/** Whether a hostname is a free address (`<name>.<SITES_DOMAIN>`), which gets the stricter HSTS. */
export function isFreeAddress(host: string, sitesDomain: string): boolean {
  return host.endsWith(`.${sitesDomain}`);
}

/** The local-only cookie that remembers `?site=<name>`. */
export const DEV_SITE_COOKIE = 'livesites_dev_site';

function devSiteOf(cookie: string | null): string | null {
  const match = (cookie ?? '').match(/(?:^|;\s*)livesites_dev_site=([a-z0-9-]+)/);
  return match && NAME.test(match[1]!) ? match[1]! : null;
}

/** The Set-Cookie that remembers a `?site=` pick, locally only; null for any other request. */
export function devSiteCookie(request: Request, env: Pick<Env, 'LOCAL_HOSTS'>): string | null {
  if (!localHostsOn(env)) return null;
  const param = new URL(request.url).searchParams.get('site')?.toLowerCase();
  if (!param || !NAME.test(param)) return null;
  return `${DEV_SITE_COOKIE}=${param}; Path=/; SameSite=Lax; HttpOnly`;
}

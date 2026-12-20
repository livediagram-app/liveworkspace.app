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

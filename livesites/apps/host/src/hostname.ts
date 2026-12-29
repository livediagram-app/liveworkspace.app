// Which address a request is for (docs/specs/040-publishing/hosting.md "Finding a site", "Local development"): a free
// address is `/live/<name>` on the app's own host (APP_HOST; any host locally, where `wrangler dev` rewrites Host),
// looked up by its internal key `<name>.<SITES_DOMAIN>` (@livesites/api-schema/publish free-address.ts, kept from
// when free addresses were subdomains, so no stored data moved). Every other request is a custom domain at its root,
// by its lower-cased hostname, port and trailing dot dropped.

import {
  freeAddressKey,
  freeAddressPath,
  parseFreeAddressPath,
} from '@livesites/api-schema/publish';
import { localHostsOn, type Env } from './env';

export type Address =
  | {
      kind: 'free';
      name: string;
      /** The internal key, `<name>.<SITES_DOMAIN>`: the KV `host:` key and a site record's `primary`. */
      key: string;
      /** `/live/<name>`, which the site's own paths are served under. */
      prefix: string;
      /** The site's own path under the prefix: `''` for `/live/<name>` alone, else `/`, `/menu`, ... */
      rest: string;
    }
  | { kind: 'custom'; host: string };

export function hostnameOf(request: Request): string {
  const raw = (request.headers.get('host') ?? new URL(request.url).host).toLowerCase();
  // The port, by a scan rather than `/:\d+$/` (which backtracks on a long run of digits).
  const colon = raw.lastIndexOf(':');
  const port = colon >= 0 ? raw.slice(colon + 1) : '';
  const host = port !== '' && /^[0-9]+$/.test(port) ? raw.slice(0, colon) : raw;
  return host.endsWith('.') ? host.slice(0, -1) : host;
}

export function addressOf(
  request: Request,
  env: Pick<Env, 'SITES_DOMAIN' | 'APP_HOST' | 'LOCAL_HOSTS'>,
): Address | null {
  const host = hostnameOf(request);
  const free = parseFreeAddressPath(new URL(request.url).pathname);
  if (free && (localHostsOn(env) || host === (env.APP_HOST ?? '').toLowerCase())) {
    return {
      kind: 'free',
      name: free.name,
      key: freeAddressKey(free.name, env.SITES_DOMAIN),
      prefix: freeAddressPath(free.name),
      rest: free.rest,
    };
  }
  return host ? { kind: 'custom', host } : null;
}

/** The request as the site sees it at its root: the prefix off its path and off a same-host `Referer` (one on another
 *  path is dropped, so a form never sends a visitor to another site), and no cookies, which on the app's host are the
 *  editor's and never the host's to read. */
export function atSiteRoot(request: Request, prefix: string): Request {
  const url = new URL(request.url);
  url.pathname = url.pathname.slice(prefix.length) || '/';
  const headers = new Headers(request.headers);
  headers.delete('cookie');
  const referer = headers.get('referer');
  if (referer) {
    try {
      const r = new URL(referer);
      if (r.host === url.host && (r.pathname === prefix || r.pathname.startsWith(`${prefix}/`))) {
        r.pathname = r.pathname.slice(prefix.length) || '/';
        headers.set('referer', r.toString());
      } else if (r.host === url.host) headers.delete('referer');
    } catch {
      headers.delete('referer');
    }
  }
  const hasBody = request.method !== 'GET' && request.method !== 'HEAD';
  return new Request(url.toString(), {
    method: request.method,
    headers,
    body: hasBody ? request.body : null,
    redirect: 'manual',
    ...(hasBody ? { duplex: 'half' } : {}),
  });
}

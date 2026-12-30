// Published sites' free addresses (docs/specs/016-platform/router-app.md "Published sites"): `/live/<name>` and
// everything under it is the host Worker's, path and query kept, over the HOST binding (HOST_ORIGIN locally). Routing
// only: which name is live, and what it serves, is the host's. `/live/_check/*`, the person check's page (hosting.md
// "The person check"), is the host's too.

import { parseFreeAddressPath } from '@livesites/api-schema/publish';
import { forwardOr502, type ServiceBinding } from '@liveworkspace/sites/workspace-proxy';

export type HostEnv = {
  /** The host Worker (`livesites-host`, staging `livesites-host-staging`). */
  HOST?: ServiceBinding;
  /** The local host Worker's origin (`http://127.0.0.1:3820`), in the local env only. */
  HOST_ORIGIN?: string;
};

/** The host's answer for a free address's path or the check page's, or null for any other path (`/live/_next/*`
 *  included). */
export function routeToHost(request: Request, env: HostEnv): Promise<Response> | null {
  const url = new URL(request.url);
  if (!parseFreeAddressPath(url.pathname) && !url.pathname.startsWith('/live/_check/')) return null;
  if (env.HOST) return env.HOST.fetch(request);
  if (env.HOST_ORIGIN) {
    const target = new URL(env.HOST_ORIGIN);
    url.protocol = target.protocol;
    url.host = target.host;
    return forwardOr502(new Request(url.toString(), request), 'the host');
  }
  return Promise.resolve(
    new Response(
      `router: no HOST binding and no HOST_ORIGIN for ${url.pathname}. Run \`wrangler dev --env local\` locally, or check wrangler.toml.`,
      { status: 503, headers: { 'Content-Type': 'text/plain; charset=utf-8' } },
    ),
  );
}

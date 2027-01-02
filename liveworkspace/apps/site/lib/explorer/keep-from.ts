// `?from=` kept on every move inside the Explorer. Apart from host.ts, as the links that keep it are on pages outside the
// Explorer too (components/explorer/explorer-link.tsx).
import { EXPLORER_FROM_PARAM, type AppName } from '@liveworkspace/sites';

/** An Explorer address (`/explorer…`, its query and hash kept) carrying `?from=<app>`, so a reload or a copied
 *  address of a later page opens in the same app (Work Tracker 1681). Anything else, or no app, is left as it is. */
export function keepFrom(href: string, app: AppName | null): string {
  if (!app || !/^\/explorer(?:[/?#]|$)/.test(href)) return href;
  const hashAt = href.indexOf('#');
  const hash = hashAt === -1 ? '' : href.slice(hashAt);
  const rest = hashAt === -1 ? href : href.slice(0, hashAt);
  const queryAt = rest.indexOf('?');
  const path = queryAt === -1 ? rest : rest.slice(0, queryAt);
  const params = new URLSearchParams(queryAt === -1 ? '' : rest.slice(queryAt + 1));
  if (params.get(EXPLORER_FROM_PARAM) === app) return href;
  params.set(EXPLORER_FROM_PARAM, app);
  return `${path}?${params}${hash}`;
}

// The seven apps as the extension shows them, and our item links read back to an item (extension.md "Live links").
import { MY_SPACE } from './scope';
import { APP_ITEMS, APP_NAMES, LOCAL_PORTS, type AppName, type SiteId } from '@liveworkspace/sites';
import { appOrigin, ENVIRONMENT, type Environment } from './env';

export type { AppName };

export const APPS: readonly AppName[] = APP_NAMES;

/** The word after "live" in each app's name, the way the wordmarks split it. */
export const appWord = (app: AppName) => app.slice('live'.length);

/** The person-facing noun for one item ("Plan", "Canvas"). */
export const appNoun = (app: AppName) => APP_ITEMS[app].noun;

export const itemUrl = (app: AppName, id: string, environment: Environment = ENVIRONMENT) =>
  `${appOrigin(app, environment)}${APP_ITEMS[app].itemPath}${encodeURIComponent(id)}`;

/** A share link's address: the item's app at its share path, the code after it. */
export const shareLinkUrl = (app: AppName, code: string, environment: Environment = ENVIRONMENT) =>
  `${appOrigin(app, environment)}${APP_ITEMS[app].sharePath}${encodeURIComponent(code)}`;

export const newItemUrl = (
  app: AppName,
  team?: string | null,
  environment: Environment = ENVIRONMENT,
) => {
  const url = new URL(`${appOrigin(app, environment)}${APP_ITEMS[app].newPath}`);
  if (team && team !== MY_SPACE) url.searchParams.set('team', team);
  return url.toString();
};

const SITE_APPS = new Map<SiteId, AppName>(APPS.map((app) => [APP_ITEMS[app].site, app]));

/** The app a host belongs to: `www.`, bare and `staging.` hosts of each site, and each local port block. */
export function appOfHost(host: string): AppName | null {
  const local = /^(?:localhost|127\.0\.0\.1):(\d+)$/.exec(host);
  if (local) {
    const port = Number(local[1]);
    for (const [site, app] of SITE_APPS) {
      const first = LOCAL_PORTS[site];
      if (port >= first && port < first + 100) return app;
    }
    return null;
  }
  const bare = host.replace(/^(?:www|staging)\./, '');
  return SITE_APPS.get(bare as SiteId) ?? null;
}

export type ItemLink = { app: AppName; id: string; tab: string | null };

/** An item a link points at: `<site><itemPath><id>` with any `#t=<tab>`; null for anything else (a share link, a
 *  page of the site, another site). */
export function parseItemLink(href: string): ItemLink | null {
  let url: URL;
  try {
    url = new URL(href);
  } catch {
    return null;
  }
  if (url.protocol !== 'https:' && url.protocol !== 'http:') return null;
  const app = appOfHost(url.host);
  if (!app) return null;
  const path = APP_ITEMS[app].itemPath;
  if (!url.pathname.startsWith(path)) return null;
  let id: string;
  try {
    id = decodeURIComponent(url.pathname.slice(path.length).replace(/\/+$/, ''));
  } catch {
    // A stray `%` in the address ("…/document/50%off"): no item of ours has one.
    return null;
  }
  if (!/^[A-Za-z0-9_-]{4,64}$/.test(id) || id === 'shared') return null;
  const tab = new URLSearchParams(url.hash.slice(1)).get('t');
  return { app, id, tab };
}

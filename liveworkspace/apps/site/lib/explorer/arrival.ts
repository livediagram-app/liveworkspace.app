// Which app the person came from (liveworkspace/docs/specs/010-site/site.md "The Explorer", Which app). Apart from
// host.ts, as every page that asks for the person's session reads it (ask-app-guest.ts) and needs none of the rest.
import {
  APP_SITES,
  appOfSite,
  EXPLORER_FROM_PARAM,
  isAppName,
  type AppName,
} from '@liveworkspace/sites';

export const LAST_APP_KEY = 'liveworkspace:explorer-app';

/** The app a site's address belongs to: its origin, with or without `www.` or `staging.`, live or on its local port. */
export function appOfUrl(url: string | null | undefined): AppName | null {
  if (!url) return null;
  let host: string;
  try {
    host = new URL(url).host.replace(/^(?:www|staging)\./, '');
  } catch {
    return null;
  }
  for (const site of APP_SITES) {
    const ownHost = new URL(site.url).host.replace(/^www\./, '');
    if (host === ownHost || host === site.id) return appOfSite(site.id);
  }
  return null;
}

export type Arrival = {
  // The app whose logo the header shows, whose items the lists open filtered to, and whose kind New makes.
  app: AppName | null;
  // How it was decided: `?from=` or the referrer.
  via: 'from' | 'referrer' | null;
};

/** `?from=<app>` (set by the apps' links and redirects), then the referrer. Anyone else is in no app: on
 *  liveworkspace.app they see every app's work (liveworkspace/docs/specs/010-site/site.md "The Explorer", Which app). */
export function arrival(search: string, referrer: string): Arrival {
  const from = new URLSearchParams(search).get(EXPLORER_FROM_PARAM);
  if (isAppName(from)) return { app: from, via: 'from' };
  const referred = appOfUrl(referrer);
  if (referred) return { app: referred, via: 'referrer' };
  return { app: null, via: null };
}

/** The last app this browser came from: what New makes, and whose welcome and hero Home shows, in no app. It never
 *  filters the lists. */
export function readLastApp(): AppName | null {
  try {
    const last = localStorage.getItem(LAST_APP_KEY);
    return isAppName(last) ? last : null;
  } catch {
    return null;
  }
}

export function rememberApp(app: AppName) {
  try {
    localStorage.setItem(LAST_APP_KEY, app);
  } catch {
    // A convenience only.
  }
}

// liveworkspace's sites (liveworkspace/docs/specs/010-site/site-switcher.md): the platform first, then each app. Every
// app's logo switcher lists them in this order, so a new app is one row here, which names its category.

export type SiteId =
  | 'liveworkspace.app'
  | 'livediagram.app'
  | 'liveplanner.app'
  | 'livedocuments.app'
  | 'livedesign.app'
  | 'livehuddle.app'
  | 'liveknowledge.app'
  | 'livesites.app'
  | 'livemanage.app';

export type Site = {
  id: SiteId;
  // The wordmark, lower case like the logos.
  name: string;
  url: string;
  // One line under the name: what the site is for.
  pitch: string;
  // The site's accent (its brand-500): its prism's tint, and "live" in its wordmark on dark.
  accent: string;
  // Its deep shade (brand-700): "live" in its wordmark on light, where the accent is too pale.
  deep: string;
  // Its light shade (brand-400): text in the site's colour on a dark page, where the accent itself can fall short of
  // WCAG AA (liveplanner's violet-500 on slate-900 is 4.1:1).
  light: string;
};

/** The categories the apps are grouped in wherever a list of them has to stay short (site-switcher.md "The list"; Work
 *  Tracker 2202), in the order they show: the app switcher, the front door's orbit and the Explorer's Which Apps. */
export const APP_CATEGORIES = [
  { id: 'work', name: 'Work' },
  { id: 'knowledge', name: 'Knowledge' },
  { id: 'people', name: 'People' },
] as const;
export type AppCategoryId = (typeof APP_CATEGORIES)[number]['id'];

/** An app's row: a site, plus the category it is listed in and one line of what it makes. */
export type AppSite = Site & { category: AppCategoryId; makes: string };

export type AppCategory<T> = { id: AppCategoryId; name: string; apps: readonly T[] };

/** `apps` by category, in APP_CATEGORIES' order and each in the order given; a category with none is left out. */
export function appsByCategory<T extends Pick<AppSite, 'category'>>(
  apps: readonly T[],
): readonly AppCategory<T>[] {
  return APP_CATEGORIES.map(({ id, name }) => ({
    id,
    name,
    apps: apps.filter((app) => app.category === id),
  })).filter(({ apps: mine }) => mine.length > 0);
}

// Running the apps locally (the root AGENTS.md port blocks): each site's router, or the liveworkspace
// site, takes the first port of its block, so links between the apps stay on this machine. Next
// inlines NODE_ENV, so a dev server links locally and a build links to the live sites.
export const LOCAL_PORTS: Record<SiteId, number> = {
  'liveworkspace.app': 3000,
  'livediagram.app': 3100,
  'liveplanner.app': 3200,
  'livedocuments.app': 3300,
  'livedesign.app': 3400,
  'livehuddle.app': 3500,
  'liveknowledge.app': 3600,
  'livesites.app': 3700,
  'livemanage.app': 3800,
};

// Declared here rather than through @types/node: the apps that compile this source don't all load
// Node's types, and the bundlers replace `process.env.NODE_ENV` by name at build time.
declare const process: { env: Record<string, string | undefined> } | undefined;

const LOCAL = typeof process !== 'undefined' && process.env.NODE_ENV === 'development';

/** A stack run in another port block names its own routers (site-switcher.md): `<site>=<origin>` pairs, comma
 *  separated, each a loopback `http` origin; anything else in it is ignored. A plain split, no pattern. */
export function parseLocalOrigins(text: string | undefined): Partial<Record<SiteId, string>> {
  const origins: Partial<Record<SiteId, string>> = {};
  for (const pair of (text ?? '').split(',')) {
    const at = pair.indexOf('=');
    if (at < 0) continue;
    const id = pair.slice(0, at).trim();
    if (!Object.hasOwn(LOCAL_PORTS, id)) continue;
    let url: URL;
    try {
      url = new URL(pair.slice(at + 1).trim());
    } catch {
      continue;
    }
    if (url.protocol !== 'http:' || (url.hostname !== 'localhost' && url.hostname !== '127.0.0.1'))
      continue;
    origins[id as SiteId] = url.origin;
  }
  return origins;
}

// Next inlines NEXT_PUBLIC_ variables by name, so this reads as written.
const LOCAL_ORIGINS = parseLocalOrigins(
  typeof process !== 'undefined' ? process.env.NEXT_PUBLIC_LOCAL_ORIGINS : undefined,
);

/** A site's address: its live origin, or, when `local` (a dev server by default), the stack's own address for it or
 *  its block's first port. */
export function siteUrl(
  id: SiteId,
  live: string,
  local = LOCAL,
  origins: Partial<Record<SiteId, string>> = LOCAL_ORIGINS,
): string {
  if (!local) return live;
  return origins[id] ?? `http://localhost:${LOCAL_PORTS[id]}`;
}

export const PLATFORM_SITE: Site = {
  id: 'liveworkspace.app',
  name: 'liveworkspace',
  url: siteUrl('liveworkspace.app', 'https://www.liveworkspace.app'),
  pitch: 'One account across every app',
  accent: '#64748b',
  deep: '#334155',
  light: '#94a3b8',
};

/** liveworkspace.app's origin as seen from a page on `host`: staging's from a staging app (`staging.<app>`), else
 *  PLATFORM_SITE's (the local site on a dev server). For links from an app's pages to the account pages. */
export function workspaceOriginFor(host: string): string {
  return isStagingHost(host) ? 'https://staging.liveworkspace.app' : PLATFORM_SITE.url;
}

/** The Sorry to See You Go page every Delete Account ends on (liveworkspace/docs/specs/010-site/site.md "Sorry to See
 *  You Go"; Work Tracker 1759): liveworkspace.app's, never the app's own. */
export const GOODBYE_PATH = '/goodbye';

/** Where a page on `host` goes once its account is deleted: liveworkspace.app's goodbye, staging's from a staging app. */
export function goodbyeUrlFor(host: string): string {
  return `${workspaceOriginFor(host)}${GOODBYE_PATH}`;
}

/** Whether `host` is a staging deployment's: `staging.<site>`. */
export function isStagingHost(host: string): boolean {
  return /^staging\./i.test(host);
}

export const APP_SITES: readonly AppSite[] = [
  {
    id: 'livediagram.app',
    name: 'livediagram',
    url: siteUrl('livediagram.app', 'https://www.livediagram.app'),
    pitch: 'Diagram and draw together',
    category: 'work',
    makes: 'Diagrams · whiteboards · mind maps',
    accent: '#0ea5e9',
    deep: '#0369a1',
    light: '#38bdf8',
  },
  {
    id: 'liveplanner.app',
    name: 'liveplanner',
    url: siteUrl('liveplanner.app', 'https://www.liveplanner.app'),
    pitch: 'Plan the work together',
    category: 'work',
    makes: 'Boards · sheets · forms',
    accent: '#8b5cf6',
    deep: '#6d28d9',
    light: '#a78bfa',
  },
  {
    id: 'livedocuments.app',
    name: 'livedocuments',
    url: siteUrl('livedocuments.app', 'https://www.livedocuments.app'),
    pitch: 'Write and present together',
    category: 'knowledge',
    makes: 'Articles · slides · infographics',
    accent: '#f59e0b',
    deep: '#b45309',
    light: '#fbbf24',
  },
  {
    id: 'livedesign.app',
    name: 'livedesign',
    url: siteUrl('livedesign.app', 'https://www.livedesign.app'),
    pitch: 'Design logos, wireframes, photos and 3D models together',
    category: 'work',
    makes: 'Logos · wireframes · photos · 3D',
    accent: '#f43f5e',
    deep: '#be123c',
    light: '#fb7185',
  },
  {
    id: 'livehuddle.app',
    name: 'livehuddle',
    url: siteUrl('livehuddle.app', 'https://www.livehuddle.app'),
    pitch: 'Meet up in shared Spaces',
    category: 'people',
    makes: 'Spaces · rooms · calls',
    accent: '#10b981',
    deep: '#047857',
    light: '#34d399',
  },
  {
    id: 'liveknowledge.app',
    name: 'liveknowledge',
    url: siteUrl('liveknowledge.app', 'https://www.liveknowledge.app'),
    pitch: 'A team knowledgebase, for people and for AI',
    category: 'knowledge',
    makes: 'Knowledgebases · pages · answers',
    accent: '#84cc16',
    deep: '#3f6212',
    light: '#a3e635',
  },
  {
    id: 'livesites.app',
    name: 'livesites',
    url: siteUrl('livesites.app', 'https://www.livesites.app'),
    pitch: 'Build and publish websites from your work',
    category: 'knowledge',
    makes: 'Sites · pages · publishing',
    accent: '#06b6d4',
    deep: '#155e75',
    light: '#22d3ee',
  },
  {
    id: 'livemanage.app',
    name: 'livemanage',
    url: siteUrl('livemanage.app', 'https://www.livemanage.app'),
    pitch: 'A private file for each person you work with',
    category: 'people',
    makes: 'Catchups · notes · reviews',
    accent: '#f5c518',
    deep: '#7d5a00',
    light: '#f7d033',
  },
];

/** The places that list the apps (liveworkspace/docs/specs/002-architecture/integrating-an-app.md "Hidden in some
 *  places"): a site's header, the site switcher on its logo and its footer, each with its phone form, and every other
 *  list there is. A filter or picker inside a header is `elsewhere`: it chooses what the page shows. */
export const LIST_PLACES = ['header', 'switcher', 'footer', 'elsewhere'] as const;
export type ListPlace = (typeof LIST_PLACES)[number];

/** The apps kept out of some places on staging and in production, and which: the one switch for it. Such an app works in
 *  full and every other place lists it. Showing livesites in these two is this row's removal. */
export const HIDDEN_PLACES: Partial<Record<SiteId, readonly ListPlace[]>> = {
  'livesites.app': ['header', 'footer'],
};

/** The environment a build or Worker is for: `NEXT_PUBLIC_DEPLOY_ENV` (a site's build) or `DEPLOY_ENV` (a Worker's
 *  bundle, where the bundler defines it), both set by deploy-group.mjs; unset in a local stack and a fork's deploy. */
const DEPLOY_ENV =
  typeof process !== 'undefined'
    ? (process.env.NEXT_PUBLIC_DEPLOY_ENV ?? process.env.DEPLOY_ENV)
    : undefined;

/** Whether `site` is kept out of `place`'s list in `environment` (staging and production alone: a local stack and a
 *  fork hide nothing). */
export function heldIn(
  site: Pick<Site, 'id'>,
  place: ListPlace,
  environment: string | undefined,
): boolean {
  return (
    (environment === 'production' || environment === 'staging') &&
    (HIDDEN_PLACES[site.id]?.includes(place) ?? false)
  );
}

/** The apps the list at `place` shows, in APP_SITES' order. `environment` is this build's; a Worker, which has no build
 *  var, hands in its own (accounts' `ENVIRONMENT`). Every list a person sees reads this, `listedAppNames` or
 *  `isListedApp`; everything else (token audiences, routing, an app's own brand) keeps APP_SITES. */
export function listedAppSites(
  place: ListPlace,
  environment: string | undefined = DEPLOY_ENV,
): readonly AppSite[] {
  return APP_SITES.filter((site) => !heldIn(site, place, environment));
}

// Apps registered with every platform service but not launched (liveworkspace/docs/specs/002-architecture/
// integrating-an-app.md "Registered before launch"): accounts, the index, media and telemetry accept them, and no list a
// person sees reads this, so they show nowhere yet. Launch moves the row into APP_SITES. None today: livehuddle's
// launched (livehuddle/docs/specs/005-project-roadmap/build-plan.md step 8).
export const HELD_APP_SITES: readonly AppSite[] = [];

/** Every app the platform's services accept: the listed ones and the held ones. Never for a list people see. */
export const REGISTERED_APP_SITES: readonly AppSite[] = [...APP_SITES, ...HELD_APP_SITES];

export const SITES: readonly Site[] = [PLATFORM_SITE, ...APP_SITES];

// ---------- The apps, by name ----------------------------------------------------------------------------------
// An app's name as the index knows it (`@liveworkspace/index-client` APPS): its site's id without `.app`. What the apps'
// items are called and where they open is app-items.ts, kept apart so that a page listing the apps doesn't load it.

export type AppName =
  | 'livediagram'
  | 'liveplanner'
  | 'livedocuments'
  | 'livedesign'
  | 'livehuddle'
  | 'liveknowledge'
  | 'livesites'
  | 'livemanage';

/** The listed apps, in APP_SITES' order: what every Explorer list, menu and filter shows. A held app is left out. */
export const APP_NAMES = APP_SITES.map((site) => site.name as AppName);

/** The apps the list at `place` shows, by name (listedAppSites). */
export function listedAppNames(
  place: ListPlace,
  environment: string | undefined = DEPLOY_ENV,
): readonly AppName[] {
  return listedAppSites(place, environment).map((site) => site.name as AppName);
}

/** Whether an app (by its site id or its name) shows in the list at `place`. A list that keeps its own rows (the
 *  welcome's apps, the Community's menus) filters through this. */
export function isListedApp(
  app: SiteId | AppName,
  place: ListPlace,
  environment: string | undefined = DEPLOY_ENV,
): boolean {
  const site = REGISTERED_APP_SITES.find(({ id, name }) => id === app || name === app);
  return !site || !heldIn(site, place, environment);
}

/** Whether `value` names a listed app (one of APP_NAMES). A held app is not one until launch, so an address that
 *  names it (`?from=livehuddle`) shows nothing of it. */
export const isAppName = (value: unknown): value is AppName =>
  typeof value === 'string' && (APP_NAMES as readonly string[]).includes(value);

/** An app's site row, a held app's too. */
export function siteOfApp(app: AppName): Site {
  return REGISTERED_APP_SITES.find((site) => site.name === app) ?? PLATFORM_SITE;
}

/** A name in the possessive, the way the copy writes it: livediagram’s, but livedocuments’ (a name ending in s takes
 *  the apostrophe alone). */
export function possessive(name: string): string {
  return name.endsWith('s') ? `${name}’` : `${name}’s`;
}

/** The app a site serves (a held app's too), or null for liveworkspace itself. */
export function appOfSite(id: SiteId): AppName | null {
  return (REGISTERED_APP_SITES.find((site) => site.id === id)?.name as AppName) ?? null;
}

// The Explorer's address on liveworkspace.app, and the query that names the app a visitor came from, so its header
// shows that app's logo and its lists open filtered to it.
export const EXPLORER_PATH = '/explorer';
export const EXPLORER_FROM_PARAM = 'from';
/** The Explorer's Which apps, in its address (`?apps=livediagram,liveplanner`; one-explorer.md "Which apps, several at
 *  once"). An app's own pages open the Explorer with it naming the app, so it starts on that app alone; an editor's
 *  links carry only `?from=`, so it starts on All Apps (Work Tracker 2051). */
export const EXPLORER_APPS_PARAM = 'apps';

/** The liveworkspace Explorer, at `path` under /explorer (`''` for Home), opened from `from`. `search` and `hash`
 *  are kept as given (with or without their `?` and `#`), so a redirect keeps the whole address. */
export function explorerUrl(
  from: AppName | null,
  path = '',
  search = '',
  hash = '',
  origin = PLATFORM_SITE.url,
): string {
  const tail = path.replace(/^\/+/, '');
  const params = new URLSearchParams(search.replace(/^\?/, ''));
  if (from) params.set(EXPLORER_FROM_PARAM, from);
  else params.delete(EXPLORER_FROM_PARAM);
  const query = params.toString();
  const fragment = hash.replace(/^#/, '');
  return `${origin}${EXPLORER_PATH}${tail ? `/${tail}` : ''}${query ? `?${query}` : ''}${
    fragment ? `#${fragment}` : ''
  }`;
}

export {
  APP_ITEMS,
  appItemHref,
  itemTabsPath,
  type AppImportSource,
  type AppItems,
  type AppShare,
  type OfflineStore,
} from './app-items';
export {
  appOfAnyOrigin,
  appOfOrigin,
  appOrigins,
  isCardFrameRequest,
  isLiveEmbedFrameRequest,
  liveEmbedFrameAncestors,
  platformOrigins,
  siteHrefFrom,
  siteUrlFrom,
  siteUrlHere,
  stagingOrigin,
  type AppEnvironment,
  type AppSiteId,
} from './app-origins';

// The label every footer gives the platform-wide terms (liveworkspace/docs/specs/010-site/site.md "Privacy and
// terms"): one document for liveworkspace.app and every app, so each footer names it the same way.
export const TERMS_LABEL = 'Terms of Use';

/** The one public contact form every app's help and site links (a liveplanner form, filled in without an account). */
export const CONTACT_FORM_URL = 'https://www.liveplanner.app/form/90Bgj5sY9eTpVrjhx9tTZj';

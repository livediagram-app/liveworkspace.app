// liveworkspace's sites (liveworkspace/docs/specs/010-site/site-switcher.md): the platform first, then each app. Every
// app's logo switcher lists them in this order, so a new app is one row here.

export type SiteId =
  | 'liveworkspace.app'
  | 'livediagram.app'
  | 'liveplanner.app'
  | 'livedocuments.app'
  | 'livedesign.app'
  | 'livehuddle.app'
  | 'liveknowledge.app'
  | 'livesites.app'
  | 'livepeople.app';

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
  'livepeople.app': 3800,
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

export const APP_SITES: readonly Site[] = [
  {
    id: 'livediagram.app',
    name: 'livediagram',
    url: siteUrl('livediagram.app', 'https://www.livediagram.app'),
    pitch: 'Diagram and draw together',
    accent: '#0ea5e9',
    deep: '#0369a1',
    light: '#38bdf8',
  },
  {
    id: 'liveplanner.app',
    name: 'liveplanner',
    url: siteUrl('liveplanner.app', 'https://www.liveplanner.app'),
    pitch: 'Plan the work together',
    accent: '#8b5cf6',
    deep: '#6d28d9',
    light: '#a78bfa',
  },
  {
    id: 'livedocuments.app',
    name: 'livedocuments',
    url: siteUrl('livedocuments.app', 'https://www.livedocuments.app'),
    pitch: 'Write and present together',
    accent: '#f59e0b',
    deep: '#b45309',
    light: '#fbbf24',
  },
  {
    id: 'livedesign.app',
    name: 'livedesign',
    url: siteUrl('livedesign.app', 'https://www.livedesign.app'),
    pitch: 'Design logos, wireframes, photos and 3D models together',
    accent: '#f43f5e',
    deep: '#be123c',
    light: '#fb7185',
  },
  {
    id: 'livehuddle.app',
    name: 'livehuddle',
    url: siteUrl('livehuddle.app', 'https://www.livehuddle.app'),
    pitch: 'Meet up in shared Spaces',
    accent: '#10b981',
    deep: '#047857',
    light: '#34d399',
  },
  {
    id: 'liveknowledge.app',
    name: 'liveknowledge',
    url: siteUrl('liveknowledge.app', 'https://www.liveknowledge.app'),
    pitch: 'A team knowledgebase, for people and for AI',
    accent: '#84cc16',
    deep: '#3f6212',
    light: '#a3e635',
  },
  {
    id: 'livesites.app',
    name: 'livesites',
    url: siteUrl('livesites.app', 'https://www.livesites.app'),
    pitch: 'Build and publish websites from your work',
    accent: '#06b6d4',
    deep: '#155e75',
    light: '#22d3ee',
  },
  {
    id: 'livepeople.app',
    name: 'livepeople',
    url: siteUrl('livepeople.app', 'https://www.livepeople.app'),
    pitch: 'A private file for each person you work with',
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
 *  full and every other place lists it. Showing livesites in these three is this row's removal. */
export const HIDDEN_PLACES: Partial<Record<SiteId, readonly ListPlace[]>> = {
  'livesites.app': ['header', 'switcher', 'footer'],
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
): readonly Site[] {
  return APP_SITES.filter((site) => !heldIn(site, place, environment));
}

// Apps registered with every platform service but not launched (liveworkspace/docs/specs/002-architecture/
// integrating-an-app.md "Registered before launch"): accounts, the index, media and telemetry accept them, and no list a
// person sees reads this, so they show nowhere yet. Launch moves the row into APP_SITES. None today: livehuddle's
// launched (livehuddle/docs/specs/005-project-roadmap/build-plan.md step 8).
export const HELD_APP_SITES: readonly Site[] = [];

/** Every app the platform's services accept: the listed ones and the held ones. Never for a list people see. */
export const REGISTERED_APP_SITES: readonly Site[] = [...APP_SITES, ...HELD_APP_SITES];

export const SITES: readonly Site[] = [PLATFORM_SITE, ...APP_SITES];

// ---------- The apps' items, for the Explorer on liveworkspace.app ----------------------------------------------
// The Explorer lives once, at liveworkspace.app/explorer (liveworkspace/docs/specs/004-index/one-explorer.md). It lists every app's
// items, so it needs each app's word for one item, where the app opens one, where it makes one, and where its own
// offline view is. Keyed by the app's name as the index knows it (`@liveworkspace/index-client` APPS).

export type AppName =
  | 'livediagram'
  | 'liveplanner'
  | 'livedocuments'
  | 'livedesign'
  | 'livehuddle'
  | 'liveknowledge'
  | 'livesites'
  | 'livepeople';

export type AppItems = {
  // The site, for its name, address and colours.
  site: SiteId;
  // One item, and many: the word people see ("Plan", "Plans").
  noun: string;
  nouns: string;
  // The app's API's word for one item: its path segment (`/api/<apiNoun>s/…`), and a workbench's item scope with its
  // `<apiNoun>Id` (liveworkspace/docs/specs/011-workbench/workbench.md).
  apiNoun: 'document' | 'project' | 'design' | 'site' | 'person';
  // Where the app opens one item: `${url}${itemPath}<id>`.
  itemPath: string;
  // Where the app makes one: `${url}${newPath}` (`?folder=`, `?team=` and `?template=` ride on it).
  newPath: string;
  // Offline in the Explorer, when the app keeps items there: `/explorer/offline`, which the app's router sends to
  // liveworkspace.app (no app serves an Explorer page), where the app's Offline pointers are listed
  // (liveworkspace/docs/specs/004-index/one-explorer.md "Offline on liveworkspace.app"). The app's old `/offline` page
  // only redirects there.
  offlinePath: string | null;
  // Whether the app's editor runs Take Offline and Sync when the Explorer on the app's address hands one over, at
  // the item's own address (`<itemPath><id>?convert=take-offline|sync&item=<id>`, @liveworkspace/explorer/this-browser
  // `thisBrowserConvertHref`): it asks the person to confirm and moves the item with the app's own offline code.
  // False: the Explorer offers neither.
  offlineConversions: boolean;
  // Whether the app's new-item route reads `?offline=<folderId|root>` (@liveworkspace/explorer/this-browser
  // `thisBrowserNewHref`, liveworkspace/docs/specs/004-index/one-explorer.md "New in Offline"): it keeps the new item in
  // this browser and files it in that local folder (every app's does). False: Offline's New makes only folders.
  offlineNew: boolean;
  // The app's offline store (liveworkspace/docs/specs/004-index/one-explorer.md "Take Offline, Sync and Delete"): its
  // IndexedDB database (also its offline-ids BroadcastChannel's name) and object store. The editor opens them by these
  // names, and the Explorer page on the app's address deletes an offline item from them in place.
  offlineStore: OfflineStore;
  // Its share link: `${url}${sharePath}<code>`.
  sharePath: string;
  // What the Share dialog offers beyond a link's address, as the app serves it (address patterns on its site).
  share: AppShare;
  // The person's Library in the app's API, which the Explorer on liveworkspace.app reads by the workspace token: their
  // images (`GET`/`POST`, `GET usage`, `GET`/`DELETE <id>`; the media service behind it) and their shape libraries
  // (`GET`, `PUT`/`DELETE <id>`, `GET <id>/previews` for every shape drawn as an SVG; a Durable Object behind it).
  // Every app keeps images, so its Explorer reads them from its own API, never another app's, whose API would refuse
  // its token (Work Tracker 1612). Shape libraries are null where the app keeps none, and the Library leaves that page
  // out.
  imagesPath: string;
  shapeLibrariesPath: string | null;
  // The person's own walkthroughs (`GET ?mine=1`, `GET <id>/media?d=`, `DELETE <id>?d=`; the media service behind it),
  // for the Library's Walkthroughs page (liveworkspace/docs/specs/006-media/walkthroughs.md "The Explorer's
  // Walkthroughs"). Null where the app records none.
  walkthroughsPath: string | null;
  // The app's Library door (liveworkspace/docs/specs/006-media/libraries.md "Each app's door": `GET`, `PUT`/`DELETE
  // <id>`), for a space's Shape Libraries page (libraries.md "In the Explorer"). Null where the app has no Library.
  libraryPath: string | null;
  // "Import from": the other tools the app reads files from, and its page that does it (`${url}${importPath}` with
  // `?source=<id>&what=items|libraries&folder=<id>`), which opens that source's import and comes back to the Explorer.
  // `libraries` marks a source whose files can also become shape libraries. Empty where the app imports nothing.
  imports: readonly AppImportSource[];
  importPath: string | null;
};

/** One tool an app imports from, by its id on the app's /import page. */
export type AppImportSource = { id: string; name: string; libraries?: boolean };

/** The Share dialog's extras an app serves, so the Explorer on liveworkspace.app offers them for its items without
 *  any of the app's code. Each is a pattern on the app's site: `:code` is a share link's code, `:id` an item's. */
export type AppShare = {
  // A pass's embed (an <iframe> at the link's level), or null when the app has none.
  embedPath: string | null;
  // A pass's live image, an SVG that redraws as the item changes; `?tab=<tab id>` picks a tab. Null when none.
  liveImagePath: string | null;
  // The live image's alt text in its Markdown and HTML snippets.
  liveImageAlt: string;
  // An item's tabs alone, so a pass can open one, read with the workspace token (`itemTabsPath`, answering
  // `{ tabs: [{ id, name, kind }] }`). Null: passes open every tab.
  tabsPath: string | null;
  // The app's help articles on sharing, under `${url}/help/`.
  help: {
    sharing: string;
    shareLinkExpiry: string;
    sharePasswords: string;
    requestApproval: string;
  };
  // An item's Community post as its owner manages it (`/api/<items>/:id/community`, the Share dialog's Community
  // tab; liveworkspace/docs/specs/007-community/community.md), or null while the app has no Community.
  communityPath: string | null;
};

// Every app's help centre keeps sharing under the same addresses (requestApproval is read only where the app has
// Approvals: livediagram, livedocuments and livedesign).
const SHARE_HELP = {
  sharing: 'collaboration/sharing',
  shareLinkExpiry: 'collaboration/sharing/share-link-expiry',
  sharePasswords: 'collaboration/sharing/share-passwords',
  requestApproval: 'collaboration/sharing/request-approval',
};

/** Where an app on the index kit serves an item's tabs alone (@liveworkspace/index-app tabs.ts). */
export const itemTabsPath = (itemsSegment: string) => `/api/${itemsSegment}/:id/tabs`;

// Every app serves its embeds and live images at the same addresses.
const shareOf = (tabsPath: string, alt: string, communityPath: string | null = null): AppShare => ({
  embedPath: '/embed?s=:code',
  liveImagePath: '/api/share/:code/image.svg',
  liveImageAlt: alt,
  tabsPath,
  help: SHARE_HELP,
  communityPath,
});

/** Where an app serves an item's Community post to its owner. */
const itemCommunityPath = (itemsSegment: string) => `/api/${itemsSegment}/:id/community`;

/** An app's offline store: its IndexedDB database (and offline-ids channel) and the object store of its items. */
export type OfflineStore = { db: string; store: string };

export const APP_ITEMS: Record<AppName, AppItems> = {
  livediagram: {
    site: 'livediagram.app',
    noun: 'Canvas',
    nouns: 'Canvases',
    apiNoun: 'document',
    itemPath: '/document/',
    newPath: '/new',
    offlinePath: '/explorer/offline',
    offlineConversions: true,
    offlineNew: true,
    offlineStore: { db: 'livediagram-offline', store: 'documents' },
    sharePath: '/document/shared?s=',
    imagesPath: '/api/images',
    shapeLibrariesPath: '/api/shape-libraries',
    walkthroughsPath: '/api/walkthroughs',
    libraryPath: '/api/library',
    imports: [
      { id: 'microsoft-whiteboard', name: 'Microsoft Whiteboard' },
      { id: 'excalidraw', name: 'Excalidraw' },
      { id: 'drawio', name: 'draw.io', libraries: true },
    ],
    importPath: '/import',
    share: shareOf(itemTabsPath('documents'), 'livediagram tab', itemCommunityPath('documents')),
  },
  liveplanner: {
    site: 'liveplanner.app',
    noun: 'Plan',
    nouns: 'Plans',
    apiNoun: 'project',
    itemPath: '/project/',
    newPath: '/new',
    offlinePath: '/explorer/offline',
    offlineConversions: true,
    offlineNew: true,
    offlineStore: { db: 'liveplanner-offline', store: 'projects' },
    sharePath: '/project/shared?s=',
    imagesPath: '/api/images',
    shapeLibrariesPath: null,
    walkthroughsPath: '/api/walkthroughs',
    libraryPath: null,
    imports: [],
    importPath: null,
    share: shareOf(itemTabsPath('projects'), 'liveplanner tab', itemCommunityPath('projects')),
  },
  livedocuments: {
    site: 'livedocuments.app',
    noun: 'Document',
    nouns: 'Documents',
    apiNoun: 'document',
    itemPath: '/document/',
    newPath: '/new',
    offlinePath: '/explorer/offline',
    offlineConversions: true,
    offlineNew: true,
    offlineStore: { db: 'livedocuments-offline', store: 'documents' },
    sharePath: '/document/shared?s=',
    imagesPath: '/api/images',
    shapeLibrariesPath: null,
    walkthroughsPath: '/api/walkthroughs',
    libraryPath: '/api/library',
    imports: [],
    importPath: null,
    share: shareOf(itemTabsPath('documents'), 'livedocuments tab', itemCommunityPath('documents')),
  },
  livedesign: {
    site: 'livedesign.app',
    noun: 'Design',
    nouns: 'Designs',
    apiNoun: 'design',
    itemPath: '/design/',
    newPath: '/new',
    offlinePath: '/explorer/offline',
    offlineConversions: true,
    offlineNew: true,
    offlineStore: { db: 'livedesign-offline', store: 'designs' },
    sharePath: '/design/shared?s=',
    imagesPath: '/api/images',
    shapeLibrariesPath: null,
    walkthroughsPath: '/api/walkthroughs',
    libraryPath: '/api/library',
    imports: [],
    importPath: null,
    share: shareOf(itemTabsPath('designs'), 'livedesign tab', itemCommunityPath('designs')),
  },
  // Forked from livediagram, so its addresses are livediagram's; a person reads "Space"
  // (livehuddle/docs/specs/005-project-roadmap/open-decisions.md D6). No imports in the Explorer's Import from in v1,
  // and no Shape Libraries: they left livehuddle (livediagram/docs/specs/013-workspace/shape-libraries.md, Work Tracker
  // #423 part 4).
  livehuddle: {
    site: 'livehuddle.app',
    noun: 'Space',
    nouns: 'Spaces',
    apiNoun: 'document',
    itemPath: '/document/',
    newPath: '/new',
    offlinePath: '/explorer/offline',
    offlineConversions: true,
    offlineNew: true,
    offlineStore: { db: 'livehuddle-offline', store: 'documents' },
    sharePath: '/document/shared?s=',
    imagesPath: '/api/images',
    shapeLibrariesPath: null,
    walkthroughsPath: null,
    libraryPath: null,
    imports: [],
    importPath: null,
    share: shareOf(itemTabsPath('documents'), 'livehuddle tab', itemCommunityPath('documents')),
  },
  // Forked from livedocuments, so its addresses are livedocuments'; a person reads "Knowledgebase", and what is inside one is a
  // page (liveknowledge/docs/specs/016-platform/platform-registration.md).
  liveknowledge: {
    site: 'liveknowledge.app',
    noun: 'Knowledgebase',
    nouns: 'Knowledgebases',
    apiNoun: 'document',
    itemPath: '/document/',
    newPath: '/new',
    offlinePath: '/explorer/offline',
    offlineConversions: true,
    offlineNew: true,
    offlineStore: { db: 'liveknowledge-offline', store: 'documents' },
    sharePath: '/document/shared?s=',
    imagesPath: '/api/images',
    shapeLibrariesPath: null,
    walkthroughsPath: '/api/walkthroughs',
    libraryPath: '/api/library',
    imports: [],
    importPath: null,
    share: shareOf(itemTabsPath('documents'), 'liveknowledge tab', itemCommunityPath('documents')),
  },
  // Forked from livedesign, so its addresses are livedesign's; a person reads "Site", and what is inside one is a page,
  // one per route (livesites/docs/specs/016-platform/platform-registration.md).
  livesites: {
    site: 'livesites.app',
    noun: 'Site',
    nouns: 'Sites',
    apiNoun: 'site',
    itemPath: '/site/',
    newPath: '/new',
    offlinePath: '/explorer/offline',
    offlineConversions: true,
    offlineNew: true,
    offlineStore: { db: 'livesites-offline', store: 'sites' },
    sharePath: '/site/shared?s=',
    imagesPath: '/api/images',
    shapeLibrariesPath: null,
    walkthroughsPath: '/api/walkthroughs',
    libraryPath: '/api/library',
    imports: [],
    importPath: null,
    share: shareOf(itemTabsPath('sites'), 'livesites tab', itemCommunityPath('sites')),
  },
  // A person's file is private records about someone real, so it has no embed, live image, tab passes or Community post
  // (livepeople/docs/specs/013-workspace/privacy.md).
  livepeople: {
    site: 'livepeople.app',
    noun: 'Person',
    nouns: 'People',
    apiNoun: 'person',
    itemPath: '/person/',
    newPath: '/new',
    offlinePath: '/explorer/offline',
    offlineConversions: true,
    offlineNew: true,
    offlineStore: { db: 'livepeople-offline', store: 'persons' },
    sharePath: '/person/shared?s=',
    imagesPath: '/api/images',
    shapeLibrariesPath: null,
    walkthroughsPath: null,
    libraryPath: null,
    imports: [],
    importPath: null,
    share: {
      embedPath: null,
      liveImagePath: null,
      liveImageAlt: '',
      tabsPath: null,
      help: SHARE_HELP,
      communityPath: null,
    },
  },
};

/** The listed apps, in APP_SITES' order: what every Explorer list, menu and filter shows. A held app is left out. */
export const APP_NAMES = (Object.keys(APP_ITEMS) as AppName[]).filter((app) =>
  APP_SITES.some((site) => site.id === APP_ITEMS[app].site),
);

/** The apps the list at `place` shows, by name (listedAppSites). */
export function listedAppNames(
  place: ListPlace,
  environment: string | undefined = DEPLOY_ENV,
): readonly AppName[] {
  return APP_NAMES.filter((app) => !heldIn({ id: APP_ITEMS[app].site }, place, environment));
}

/** Whether an app (by its site id or its name) shows in the list at `place`. A list that keeps its own rows (the
 *  welcome's apps, the Community's menus) filters through this. */
export function isListedApp(
  app: SiteId | AppName,
  place: ListPlace,
  environment: string | undefined = DEPLOY_ENV,
): boolean {
  const id = (Object.hasOwn(APP_ITEMS, app) ? APP_ITEMS[app as AppName].site : app) as SiteId;
  return !heldIn({ id }, place, environment);
}

/** Whether `value` names a listed app (one of APP_NAMES). A held app is not one until launch, so an address that
 *  names it (`?from=livehuddle`) shows nothing of it. */
export const isAppName = (value: unknown): value is AppName =>
  typeof value === 'string' && (APP_NAMES as readonly string[]).includes(value);

/** An app's site row, a held app's too. */
export function siteOfApp(app: AppName): Site {
  const id = APP_ITEMS[app].site;
  return REGISTERED_APP_SITES.find((s) => s.id === id) ?? PLATFORM_SITE;
}

/** A name in the possessive, the way the copy writes it: livediagram’s, but livedocuments’ (a name ending in s takes
 *  the apostrophe alone). */
export function possessive(name: string): string {
  return name.endsWith('s') ? `${name}’` : `${name}’s`;
}

/** The app a site serves (a held app's too), or null for liveworkspace itself. */
export function appOfSite(id: SiteId): AppName | null {
  return (Object.keys(APP_ITEMS) as AppName[]).find((app) => APP_ITEMS[app].site === id) ?? null;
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
  appItemHref,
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

// The apps' items, for the Explorer on liveworkspace.app (liveworkspace/docs/specs/004-index/one-explorer.md). It lists
// every app's items, so it needs each app's word for one item, where the app opens one, where it makes one, and where its
// own offline view is. Keyed by the app's name as the index knows it (`@liveworkspace/index-client` APPS).
//
// A module of its own, which index.ts hands on: index.ts is in the first load of every page with a header, and no
// marketing page opens an item. So nothing in index.ts or app-origins.ts may read this table.

import { siteUrlFrom } from './app-origins';
import { siteOfApp, type AppName, type SiteId } from './index';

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

/** An app's offline store: its IndexedDB database (and offline-ids channel) and the object store of its items. */
export type OfflineStore = { db: string; store: string };

/** What an app's row says for itself: the words for its items, and wherever it differs from every other app. */
type AppRow = Pick<AppItems, 'noun' | 'nouns' | 'apiNoun'> & Partial<AppItems>;

// Every app serves its items the same way, at addresses named for `apiNoun`, so a row holds only its words and its
// differences: eight rows written out in full were about 4 KB on every page that opens an item.
function itemsOf(app: AppName, row: AppRow): AppItems {
  const items = `${row.apiNoun}s`;
  return {
    site: `${app}.app`,
    itemPath: `/${row.apiNoun}/`,
    newPath: '/new',
    offlinePath: '/explorer/offline',
    offlineConversions: true,
    offlineNew: true,
    offlineStore: { db: `${app}-offline`, store: items },
    sharePath: `/${row.apiNoun}/shared?s=`,
    share: {
      embedPath: '/embed?s=:code',
      liveImagePath: '/api/share/:code/image.svg',
      liveImageAlt: `${app} tab`,
      tabsPath: itemTabsPath(items),
      help: SHARE_HELP,
      communityPath: `/api/${items}/:id/community`,
    },
    imagesPath: '/api/images',
    shapeLibrariesPath: null,
    walkthroughsPath: '/api/walkthroughs',
    libraryPath: '/api/library',
    imports: [],
    importPath: null,
    ...row,
  };
}

export const APP_ITEMS: Record<AppName, AppItems> = {
  livediagram: itemsOf('livediagram', {
    noun: 'Canvas',
    nouns: 'Canvases',
    apiNoun: 'document',
    shapeLibrariesPath: '/api/shape-libraries',
    imports: [
      { id: 'microsoft-whiteboard', name: 'Microsoft Whiteboard' },
      { id: 'excalidraw', name: 'Excalidraw' },
      { id: 'drawio', name: 'draw.io', libraries: true },
    ],
    importPath: '/import',
  }),
  liveplanner: itemsOf('liveplanner', {
    noun: 'Plan',
    nouns: 'Plans',
    apiNoun: 'project',
    libraryPath: null,
  }),
  livedocuments: itemsOf('livedocuments', {
    noun: 'Document',
    nouns: 'Documents',
    apiNoun: 'document',
  }),
  livedesign: itemsOf('livedesign', { noun: 'Design', nouns: 'Designs', apiNoun: 'design' }),
  livehuddle: itemsOf('livehuddle', {
    noun: 'Space',
    nouns: 'Spaces',
    apiNoun: 'document',
    walkthroughsPath: null,
    libraryPath: null,
  }),
  liveknowledge: itemsOf('liveknowledge', {
    noun: 'Knowledgebase',
    nouns: 'Knowledgebases',
    apiNoun: 'document',
  }),
  livesites: itemsOf('livesites', { noun: 'Site', nouns: 'Sites', apiNoun: 'site' }),
  // A person's file is private records about someone real, so it has no embed, live image, tab passes or Community post
  // (livemanage/docs/specs/013-workspace/privacy.md).
  livemanage: itemsOf('livemanage', {
    noun: 'Person',
    nouns: 'People',
    apiNoun: 'person',
    walkthroughsPath: null,
    libraryPath: null,
    share: {
      embedPath: null,
      liveImagePath: null,
      liveImageAlt: '',
      tabsPath: null,
      help: SHARE_HELP,
      communityPath: null,
    },
  }),
};

/** An item's own address in its own app, as a page on `host` links to it (its staging app from a staging page): where
 *  a live embed's Open goes (liveworkspace/docs/specs/004-index/live-embeds.md "What a reader sees"). */
export function appItemHref(app: AppName, itemId: string, host: string): string {
  return `${siteUrlFrom(siteOfApp(app), host)}${APP_ITEMS[app].itemPath}${encodeURIComponent(itemId)}`;
}

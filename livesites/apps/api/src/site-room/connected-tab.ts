// A connected tab the index adds to this site (liveworkspace/docs/specs/004-index/connected-tabs.md "Both ways"), and the
// one it takes back: @liveworkspace/api-core's writes (connected-tab.ts), bound to how this app stores a tab and to the
// site-meta op that shows it to everyone with the site open.

import { createConnectedTabs } from '@liveworkspace/api-core/connected-tab';
import type { RoomOp } from '@livesites/api-schema';
import { deleteTabRow, tabWriteStatements } from '../db/tabs';
import type { SiteEnv } from '../types';
import { readSiteMeta, readSiteItemOutline } from './site-content';

const connectedTabs = createConnectedTabs({
  db: (env: SiteEnv) => env.SITE_DB,
  linkTable: 'site_tabs',
  itemColumn: 'site_id',
  isStarted: async (env, siteId) => (await readSiteMeta(env, siteId)) !== null,
  insertTab: (env, siteId, tab, orderIndex) =>
    tabWriteStatements(env, siteId, tab, orderIndex, { advance: true }),
  deleteTab: (env, siteId, tabId) => deleteTabRow(env, siteId, tabId, { keepLast: true }),
  outline: (...args) => readSiteItemOutline(...args),
  opKind: 'site-meta',
  filedAt: (t) => ({
    ...(t.folder ? { folder: t.folder } : {}),
    ...(t.folderColor ? { folderColor: t.folderColor } : {}),
  }),
});

/** The reverse write, or `not_found` for a site not started. */
export const addConnectedDesignTab = connectedTabs.add;

/** Takes back the tab holding this connection, a site's last tab kept. */
export const removeConnectedDesignTab = connectedTabs.remove;

/** The site's tabs as an editor's own tab add sends them. */
export const connectedTabArrival: (env: SiteEnv, siteId: string) => Promise<RoomOp | null> =
  connectedTabs.arrival;

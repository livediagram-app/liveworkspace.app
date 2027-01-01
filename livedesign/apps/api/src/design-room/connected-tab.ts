// A connected tab the index adds to this design (liveworkspace/docs/specs/004-index/connected-tabs.md "Both ways"), and the
// one it takes back: @liveworkspace/api-core's writes (connected-tab.ts), bound to how this app stores a tab and to the
// design-meta op that shows it to everyone with the design open.

import { createConnectedTabs } from '@liveworkspace/api-core/connected-tab';
import type { RoomOp } from '@livedesign/api-schema';
import { deleteTabRow, tabWriteStatements } from '../db/tabs';
import type { DesignEnv } from '../types';
import { readDesignMeta, readDesignOutline } from './design-content';

const connectedTabs = createConnectedTabs({
  db: (env: DesignEnv) => env.DESIGN_DB,
  linkTable: 'design_tabs',
  itemColumn: 'design_id',
  isStarted: async (env, designId) => (await readDesignMeta(env, designId)) !== null,
  insertTab: (env, designId, tab, orderIndex) =>
    tabWriteStatements(env, designId, tab, orderIndex, { advance: true }),
  deleteTab: (env, designId, tabId) => deleteTabRow(env, designId, tabId, { keepLast: true }),
  outline: (...args) => readDesignOutline(...args),
  opKind: 'design-meta',
  filedAt: (t) => ({
    ...(t.folder ? { folder: t.folder } : {}),
    ...(t.folderColor ? { folderColor: t.folderColor } : {}),
  }),
});

/** The reverse write, or `not_found` for a design not started. */
export const addConnectedDesignTab = connectedTabs.add;

/** Takes back the tab holding this connection, a design's last tab kept. */
export const removeConnectedDesignTab = connectedTabs.remove;

/** The design's tabs as an editor's own tab add sends them. */
export const connectedTabArrival: (env: DesignEnv, designId: string) => Promise<RoomOp | null> =
  connectedTabs.arrival;

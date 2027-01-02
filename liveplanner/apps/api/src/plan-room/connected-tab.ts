// A connected tab the index adds to this plan (liveworkspace/docs/specs/004-index/connected-tabs.md "Both ways"), and the
// one it takes back: @liveworkspace/api-core's writes (connected-tab.ts), bound to how this app stores a tab and to the
// project-meta op that shows it to everyone with the plan open.

import { createConnectedTabs } from '@liveworkspace/api-core/connected-tab';
import type { RoomOp } from '@liveplanner/api-schema';
import { deleteTabRow, tabWriteStatements } from '../db/tabs';
import type { PlanEnv } from '../types';
import { readPlanMeta, readPlanOutline } from './plan-content';

const connectedTabs = createConnectedTabs({
  db: (env: PlanEnv) => env.PLAN_DB,
  linkTable: 'plan_tabs',
  itemColumn: 'plan_id',
  isStarted: async (env, planId) => (await readPlanMeta(env, planId)) !== null,
  insertTab: (env, planId, tab, orderIndex) =>
    tabWriteStatements(env, planId, tab, orderIndex, { advance: true }),
  deleteTab: (env, planId, tabId) => deleteTabRow(env, planId, tabId, { keepLast: true }),
  outline: (...args) => readPlanOutline(...args),
  opKind: 'project-meta',
  filedAt: (t) => ({
    ...(t.folder ? { folder: t.folder } : {}),
    ...(t.folderColor ? { folderColor: t.folderColor } : {}),
  }),
});

/** The reverse write, or `not_found` for a plan not started. */
export const addConnectedPlanTab = connectedTabs.add;

/** Takes back the tab holding this connection, a plan's last tab kept. */
export const removeConnectedPlanTab = connectedTabs.remove;

/** The plan's tabs as an editor's own tab add sends them. */
export const connectedTabArrival: (env: PlanEnv, planId: string) => Promise<RoomOp | null> =
  connectedTabs.arrival;

// PUT /api/projects/<id>/tabs/<tabId>/name: a tab rename on its own (docs/specs/024-agents/agent-changesets.md "Whole-tab
// saves and tab renames"): @liveworkspace/api-core's route (routes/tab-name.ts), bound to this app's store and room.

import { createTabRename } from '@liveworkspace/api-core/routes/tab-name';
import { getProject, renameTab } from '../db';
import { json, notFound } from '../responses';
import { relayTabRename } from '../room-client';
import { structureRefusal } from '../tab-structure';
import {
  deniedEdit,
  gateEdit,
  grantOn,
  missingProject,
  requireOwner,
  type PlanRouteContext,
} from './context';

export const handleTabRename = createTabRename<PlanRouteContext>({
  logId: 'projectId',
  json,
  notFound,
  requireOwner,
  missingItem: missingProject,
  grantOn,
  gateWrite: gateEdit,
  deniedWrite: deniedEdit,
  structureRefusal: (projectId, tabId) => {
    const refused = structureRefusal('name', { projectId, tabId });
    return json(refused.body, { status: refused.status });
  },
  getItem: (...args) => getProject(...args),
  renameTab: (...args) => renameTab(...args),
  relayRename: (...args) => relayTabRename(...args),
});

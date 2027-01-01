// PUT /api/designs/<id>/tabs/<tabId>/name: a tab rename on its own (docs/specs/024-agents/agent-changesets.md "Whole-tab
// saves and tab renames"): @liveworkspace/api-core's route (routes/tab-name.ts), bound to this app's store and room.

import { createTabRename } from '@liveworkspace/api-core/routes/tab-name';
import { getDesign, renameTab } from '../db';
import { forbidden, json, notFound } from '../responses';
import { relayTabRename } from '../room-client';
import {
  deniedEdit,
  gateEdit,
  grantOn,
  missingDesign,
  requireOwner,
  type DesignRouteContext,
} from './context';

export const handleTabRename = createTabRename<DesignRouteContext>({
  logId: 'designId',
  json,
  notFound,
  requireOwner,
  missingItem: missingDesign,
  grantOn,
  gateWrite: gateEdit,
  deniedWrite: deniedEdit,
  structureRefusal: () => forbidden(),
  getItem: (...args) => getDesign(...args),
  renameTab: (...args) => renameTab(...args),
  relayRename: (...args) => relayTabRename(...args),
});

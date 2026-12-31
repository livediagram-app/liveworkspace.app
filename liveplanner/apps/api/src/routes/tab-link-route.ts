// POST /api/projects/<id>/tabs/<tabId>/link {from}: shares a tab of another of the caller's projects into this one
// (docs/specs/006-project/tab-project-many-to-many.md). The route and who may use it are @liveworkspace/api-core's
// (routes/tab-link.ts); this binds the app's grants, store and rooms.

import { createTabLinkRoute } from '@liveworkspace/api-core/routes/tab-link';
import { getProjectMeta, getTab } from '../db';
import { planRoom } from '../plan-client';
import { planShares } from '../plan-room/tab-shares';
import { badRequest, forbidden, json, notFound } from '../responses';
import type { TabDTO } from '../types';
import { grantOn, missingProject, readBody, requireOwner, type PlanRouteContext } from './context';
import { resolvePlanGrant } from './plan-grant';

export const handleTabLink = createTabLinkRoute<PlanRouteContext, TabDTO>({
  grantOn,
  resolveGrant: resolvePlanGrant,
  requireOwner,
  readBody,
  itemMeta: (env, id) => getProjectMeta(env, id),
  missingItem: missingProject,
  fromWorkbench: (ctx) => !!ctx.workbench,
  getTab: (env, id, tabId) => getTab(env, id, tabId),
  sourceRoom: (env, from) => planRoom(env, from),
  take: (env, id, tabId, copy) => planShares.take(env, id, tabId, copy),
  json,
  badRequest,
  forbidden,
  notFound,
});

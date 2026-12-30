// POST /api/sites/<id>/tabs/<tabId>/link {from}: shares a tab of another of the caller's sites into this one
// (docs/specs/006-site/tab-site-many-to-many.md). The route and who may use it are @liveworkspace/api-core's
// (routes/tab-link.ts); this binds the app's grants, store and rooms.

import { createTabLinkRoute } from '@liveworkspace/api-core/routes/tab-link';
import { getSiteMeta, getTab } from '../db';
import { siteRoom } from '../site-client';
import { siteShares } from '../site-room/tab-shares';
import { badRequest, forbidden, json, notFound } from '../responses';
import type { TabDTO } from '../types';
import { grantOn, missingSite, readBody, requireOwner, type SiteRouteContext } from './context';
import { resolveSiteGrant } from './site-grant';

export const handleTabLink = createTabLinkRoute<SiteRouteContext, TabDTO>({
  grantOn,
  resolveGrant: resolveSiteGrant,
  requireOwner,
  readBody,
  itemMeta: (env, id) => getSiteMeta(env, id),
  missingItem: missingSite,
  fromWorkbench: (ctx) => !!ctx.workbench,
  getTab: (env, id, tabId) => getTab(env, id, tabId),
  sourceRoom: (env, from) => siteRoom(env, from),
  take: (env, id, tabId, copy) => siteShares.take(env, id, tabId, copy),
  json,
  badRequest,
  forbidden,
  notFound,
});

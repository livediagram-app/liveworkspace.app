// POST /api/designs/<id>/tabs/<tabId>/link {from}: shares a tab of another of the caller's designs into this one
// (docs/specs/006-design/tab-design-many-to-many.md). The route and who may use it are @liveworkspace/api-core's
// (routes/tab-link.ts); this binds the app's grants, store and rooms.

import { createTabLinkRoute } from '@liveworkspace/api-core/routes/tab-link';
import { getDesignMeta, getTab } from '../db';
import { designRoom } from '../design-client';
import { designShares } from '../design-room/tab-shares';
import { badRequest, forbidden, json, notFound } from '../responses';
import type { TabDTO } from '../types';
import { grantOn, missingDesign, readBody, requireOwner, type DesignRouteContext } from './context';
import { resolveDesignGrant } from './design-grant';

export const handleTabLink = createTabLinkRoute<DesignRouteContext, TabDTO>({
  grantOn,
  resolveGrant: resolveDesignGrant,
  requireOwner,
  readBody,
  itemMeta: (env, id) => getDesignMeta(env, id),
  missingItem: missingDesign,
  fromWorkbench: (ctx) => !!ctx.workbench,
  getTab: (env, id, tabId) => getTab(env, id, tabId),
  sourceRoom: (env, from) => designRoom(env, from),
  take: (env, id, tabId, copy) => designShares.take(env, id, tabId, copy),
  json,
  badRequest,
  forbidden,
  notFound,
});

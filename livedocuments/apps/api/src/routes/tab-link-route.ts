// POST /api/documents/<id>/tabs/<tabId>/link {from}: shares a tab of another of the caller's documents into this one
// (docs/specs/006-document/tab-document-many-to-many.md). The route and who may use it are @liveworkspace/api-core's
// (routes/tab-link.ts); this binds the app's grants, store and rooms.

import { createTabLinkRoute } from '@liveworkspace/api-core/routes/tab-link';
import { getDocumentMeta, getTab } from '../db';
import { documentRoom } from '../document-client';
import { documentShares } from '../document-room/tab-shares';
import { badRequest, forbidden, json, notFound } from '../responses';
import type { TabDTO } from '../types';
import {
  grantOn,
  missingDocument,
  readBody,
  requireOwner,
  type DocumentRouteContext,
} from './context';
import { resolveDocumentGrant } from './document-grant';

export const handleTabLink = createTabLinkRoute<DocumentRouteContext, TabDTO>({
  grantOn,
  resolveGrant: resolveDocumentGrant,
  requireOwner,
  readBody,
  itemMeta: (env, id) => getDocumentMeta(env, id),
  missingItem: missingDocument,
  fromWorkbench: (ctx) => !!ctx.workbench,
  getTab: (env, id, tabId) => getTab(env, id, tabId),
  sourceRoom: (env, from) => documentRoom(env, from),
  take: (env, id, tabId, copy) => documentShares.take(env, id, tabId, copy),
  json,
  badRequest,
  forbidden,
  notFound,
});

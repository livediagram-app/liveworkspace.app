// `PUT` and `DELETE /api/sites/:id/tabs/:tabId/presence` (docs/specs/024-agents/agent-presence.md "Presence"): an agent
// shows itself on a tab without holding a socket. The route is @liveworkspace/api-core's (routes/agent-presence.ts);
// this binds the app's gates, store and room.

import { createAgentPresenceRoute } from '@liveworkspace/api-core/routes/agent-presence';

import { computeRefs } from '@livesites/design';
import { frontDoorOf } from '../changesets/front-door';
import { getSite, getTab } from '../db';
import { getParticipant } from '../accounts/profiles';
import { json, noContent, notFound } from '../responses';
import { deleteAgentPresence, putAgentPresence } from '../room-client';
import { reportServerEvent } from '../server-telemetry';
import type { TabDTO } from '../types';
import {
  agentLevel,
  deniedParticipate,
  gateParticipate,
  grantOn,
  missingSite,
  type SiteRouteContext,
} from './context';

export const handleAgentPresenceRoute = createAgentPresenceRoute<SiteRouteContext, TabDTO>({
  idKey: 'siteId',
  refsOf: (tab) =>
    computeRefs([
      ...(tab.site?.sections.map((s) => s.id) ?? []),
      ...tab.elements.map((el) => el.id),
    ]),
  getItem: (env, id) => getSite(env, id),
  getTab: (env, id, tabId) => getTab(env, id, tabId),
  getParticipant: (env, id) => getParticipant(env, id),
  missingItem: missingSite,
  gateParticipate: (ctx, item, tabId) =>
    gateParticipate(ctx, item.id, item.ownerId, item.teamId, tabId),
  deniedParticipate,
  levelOf: (ctx, item, tabId, readOnly) => agentLevel(ctx, item.id, tabId, readOnly),
  shareCodeOf: (ctx, id) => grantOn(ctx, id)?.shareCode ?? null,
  putPresence: (env, siteId, write) => putAgentPresence(env, { siteId, ...write }),
  deletePresence: (env, id, tokenId, tabId) => deleteAgentPresence(env, id, tokenId, tabId),
  reportPresent: (env, request) => reportServerEvent(env, 'Agent', 'Present', frontDoorOf(request)),
  json,
  noContent,
  notFound,
});

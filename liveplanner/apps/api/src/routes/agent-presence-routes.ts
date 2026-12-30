// `PUT` and `DELETE /api/projects/:id/tabs/:tabId/presence` (docs/specs/024-agents/agent-presence.md "Presence"): an agent
// shows itself on a tab without holding a socket. The route is @liveworkspace/api-core's (routes/agent-presence.ts);
// this binds the app's gates, store and room.

import { createAgentPresenceRoute } from '@liveworkspace/api-core/routes/agent-presence';
import type { ShareRole } from '@liveplanner/api-schema';
import { buildViewModel } from '@liveplanner/project-views';
import { frontDoorOf } from '../changesets/front-door';
import { getProject, getTab } from '../db';
import { getParticipant } from '../person/profiles';
import { json, noContent, notFound } from '../responses';
import { deleteAgentPresence, putAgentPresence } from '../room-client';
import { reportServerEvent } from '../server-telemetry';
import type { TabDTO } from '../types';
import {
  deniedParticipate,
  gateEdit,
  gateParticipate,
  grantOn,
  missingProject,
  type PlanRouteContext,
} from './context';

export const handleAgentPresenceRoute = createAgentPresenceRoute<PlanRouteContext, TabDTO>({
  idKey: 'projectId',
  refsOf: (tab) => buildViewModel(tab).refs,
  getItem: (env, id) => getProject(env, id),
  getTab: (env, id, tabId) => getTab(env, id, tabId),
  getParticipant: (env, id) => getParticipant(env, id),
  missingItem: missingProject,
  gateParticipate: (ctx, item, tabId) =>
    gateParticipate(ctx, item.id, item.ownerId, item.teamId, tabId),
  deniedParticipate,
  levelOf: async (ctx, item, tabId, readOnly): Promise<ShareRole> =>
    !readOnly && (await gateEdit(ctx, item.id, item.ownerId, item.teamId, tabId)) ? 'edit' : 'view',
  shareCodeOf: (ctx, id) => grantOn(ctx, id)?.shareCode ?? null,
  putPresence: (env, projectId, write) => putAgentPresence(env, { projectId, ...write }),
  deletePresence: (env, id, tokenId, tabId) => deleteAgentPresence(env, id, tokenId, tabId),
  reportPresent: (env, request) => reportServerEvent(env, 'Agent', 'Present', frontDoorOf(request)),
  json,
  noContent,
  notFound,
});

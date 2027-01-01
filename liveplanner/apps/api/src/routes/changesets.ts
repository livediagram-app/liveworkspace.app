// Agent changesets over REST (docs/specs/024-agents/agent-changesets.md; blueprint "Interfaces and
// contracts"):
//   POST /api/projects/<id>/tabs/<tabId>/changesets          submit (`?dryRun=1` plans only)
//   GET  /api/projects/<id>/changesets[?tab=&limit=]         the history, newest first
//   GET  /api/projects/<id>/changesets/<changesetId>         one, with its result lines
//   POST /api/projects/<id>/changesets/<changesetId>/revert  its inverse, as a new changeset
//
// The routes are @liveworkspace/api-core's (routes/changesets.ts); this binds them to this api's store, gates, submit
// and revert.

import { createChangesetRoutes } from '@liveworkspace/api-core/routes/changesets';
import { engineLog } from '@liveworkspace/api-kit/changeset-log';
import { agentCommentStampOf } from '@liveworkspace/index-app';
import { CHANGESET_LIST_DEFAULT, CHANGESET_LIST_MAX } from '@liveplanner/api-schema';
import { AGENT_HEADERS, frontDoorOf } from '../changesets/front-door';
import { parseChangesetRequest, type ParsedChangeset } from '../changesets/request';
import { revertChangeset } from '../changesets/revert';
import { submitChangeset } from '../changesets/submit';
import { redactCommentAuthorIds } from '../comments';
import {
  getChangeset,
  getChangesetPart,
  getProject,
  listChangesets,
  type ChangesetRecord,
} from '../db';
import { getParticipant } from '../person/profiles';
import { json, notFound } from '../responses';
import { refreshAgentPresence } from '../room-client';
import type { ProjectDTO } from '../types';
import {
  deniedEdit,
  gateEdit,
  gateGrant,
  gateRead,
  grantOn,
  missingProject,
  requireOwner,
  type PlanRouteContext,
} from './context';

// What a submit and a revert both say of the request beside the author and the token.
const callerOf = (ctx: PlanRouteContext, projectId: string) => {
  const scope = grantOn(ctx, projectId)?.tabScope ?? null;
  return {
    frontDoor: frontDoorOf(ctx.request),
    scope,
  };
};

export const { handleChangesetRoutes, refreshAfterWrite, refreshAfterRead, authorOf } =
  createChangesetRoutes<PlanRouteContext, ProjectDTO, ChangesetRecord, ParsedChangeset>({
    collection: 'projects',
    logId: 'projectId',
    limits: { default: CHANGESET_LIST_DEFAULT, max: CHANGESET_LIST_MAX },
    json,
    notFound,
    access: {
      requireOwner,
      gateRead,
      gateGrant,
      grantOn,
      gateWrite: gateEdit,
      deniedWrite: deniedEdit,
      writeRefusal: () => null,
      missingItem: missingProject,
      shownLevel: async (ctx, { id, ownerId, teamId }, tabId) =>
        !ctx.token?.readOnly && (await gateEdit(ctx, id, ownerId, teamId, tabId)) ? 'edit' : 'view',
    },
    store: {
      getItem: (...args) => getProject(...args),
      getChangeset: (...args) => getChangeset(...args),
      getChangesetPart: (...args) => getChangesetPart(...args),
      listChangesets: (...args) => listChangesets(...args),
      getParticipant: (...args) => getParticipant(...args),
    },
    submit: {
      parse: (raw, { itemId, tabId }) =>
        parseChangesetRequest(raw, engineLog({ projectId: itemId, tabId })),
      // The submit answers a confined grant's gone tab itself (`scope`).
      refusesGoneTab: false,
      redact: (element, viewer) => redactCommentAuthorIds([element], viewer)[0],
      run: ({ ctx, item, ...call }) => {
        const caller = callerOf(ctx, item.id);
        return submitChangeset({
          ...call,
          ...caller,
          env: ctx.env,
          project: item,
          agentComments: agentCommentStampOf(ctx.request, ctx.token, AGENT_HEADERS),
        });
      },
    },
    revert: ({ ctx, item, ...call }) =>
      revertChangeset({
        ...call,
        ...callerOf(ctx, item.id),
        teams: ctx.teams ?? null,
        env: ctx.env,
        project: item,
      }),
    noteWrite: null,
    recordView: () => null,
    agentFields: () => ({}),
    showAgent: (env, projectId, agent) => refreshAgentPresence(env, { projectId, ...agent }),
  });

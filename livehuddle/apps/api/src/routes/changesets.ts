// Agent changesets over REST (docs/specs/024-agents/agent-changesets.md; blueprint "Interfaces and
// contracts"):
//   POST /api/documents/<id>/tabs/<tabId>/changesets          submit (`?dryRun=1` plans only)
//   GET  /api/documents/<id>/changesets[?tab=&limit=]         the history, newest first
//   GET  /api/documents/<id>/changesets/<changesetId>         one, with its result lines
//   POST /api/documents/<id>/changesets/<changesetId>/revert  its inverse, as a new changeset
//
// The routes are @liveworkspace/api-core's (routes/changesets.ts); this binds them to this api's store, gates, submit
// and revert.

import { createChangesetRoutes } from '@liveworkspace/api-core/routes/changesets';
import { engineLog } from '@liveworkspace/api-kit/changeset-log';
import { agentCommentStampOf } from '@liveworkspace/index-app';
import { CHANGESET_LIST_DEFAULT, CHANGESET_LIST_MAX } from '@livehuddle/api-schema';
import { AGENT_HEADERS, frontDoorOf } from '../changesets/front-door';
import { parseChangesetRequest, type ParsedChangeset } from '../changesets/request';
import { revertChangeset } from '../changesets/revert';
import { submitChangeset } from '../changesets/submit';
import { redactCommentAuthorIds } from '../comments';
import {
  getChangeset,
  getChangesetPart,
  getDocument,
  listChangesets,
  type ChangesetRecord,
} from '../db';
import { getParticipant } from '../liveworkspace/profiles';
import { json, notFound } from '../responses';
import { refreshAgentPresence } from '../room-client';
import type { DocumentDTO } from '../types';
import {
  deniedEdit,
  gateEdit,
  gateGrant,
  gateParticipate,
  gateRead,
  grantOn,
  missingDocument,
  requireOwner,
  type DocumentRouteContext,
} from './context';

// What a submit and a revert both say of the request beside the author and the token.
const callerOf = (ctx: DocumentRouteContext, documentId: string) => {
  const scope = grantOn(ctx, documentId)?.tabScope ?? null;
  return {
    frontDoor: frontDoorOf(ctx.request),
    tabScoped: scope !== null,
    teams: ctx.teams ?? null,
  };
};

export const { handleChangesetRoutes, refreshAfterRead, authorOf } = createChangesetRoutes<
  DocumentRouteContext,
  DocumentDTO,
  ChangesetRecord,
  ParsedChangeset
>({
  collection: 'documents',
  logId: 'documentId',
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
    missingItem: missingDocument,
    // A view token, or one whose grant is a Viewer's, shows nothing to the room ("Token levels"), as an explicit set
    // answers it 403.
    shownLevel: async (ctx, { id, ownerId, teamId }, tabId) => {
      if (ctx.token?.readOnly || !(await gateParticipate(ctx, id, ownerId, teamId, tabId))) {
        return null;
      }
      return (await gateEdit(ctx, id, ownerId, teamId, tabId)) ? 'edit' : 'view';
    },
  },
  store: {
    getItem: (...args) => getDocument(...args),
    getChangeset: (...args) => getChangeset(...args),
    getChangesetPart: (...args) => getChangesetPart(...args),
    listChangesets: (...args) => listChangesets(...args),
    getParticipant: (...args) => getParticipant(...args),
  },
  submit: {
    parse: (raw, { itemId, tabId }) =>
      parseChangesetRequest(raw, engineLog({ documentId: itemId, tabId })),
    refusesGoneTab: true,
    redact: (element, viewer) => redactCommentAuthorIds([element], viewer)[0],
    run: ({ ctx, item, ...call }) => {
      const caller = callerOf(ctx, item.id);
      return submitChangeset({
        ...call,
        ...caller,
        env: ctx.env,
        document: item,
        agentComments: agentCommentStampOf(ctx.request, ctx.token, AGENT_HEADERS),
      });
    },
  },
  revert: ({ ctx, item, ...call }) =>
    revertChangeset({ ...call, ...callerOf(ctx, item.id), env: ctx.env, document: item }),
  noteWrite: null,
  recordView: () => null,
  agentFields: () => ({}),
  showAgent: (env, documentId, agent) => refreshAgentPresence(env, { documentId, ...agent }),
});

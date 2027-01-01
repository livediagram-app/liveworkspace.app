// Agent changesets over REST (docs/specs/024-agents/agent-changesets.md; blueprint "Interfaces and
// contracts"):
//   POST /api/documents/<id>/tabs/<tabId>/changesets          submit (`?dryRun=1` plans only)
//   GET  /api/documents/<id>/changesets[?tab=&limit=]         the history, newest first
//   GET  /api/documents/<id>/changesets/<changesetId>         one, with its result lines
//   POST /api/documents/<id>/changesets/<changesetId>/revert  its inverse, as a new changeset
//
// The routes are @liveworkspace/api-core's (routes/changesets.ts); this binds them to this api's store, gates, submit
// and revert.

import {
  createChangesetRoutes,
  type RouteAuthor,
  wasWritten,
} from '@liveworkspace/api-core/routes/changesets';
import { engineLog } from '@liveworkspace/api-kit/changeset-log';
import { AGENT_NAME } from '@liveworkspace/automations/room';
import { agentCommentStampOf } from '@liveworkspace/index-app';
import { CHANGESET_LIST_DEFAULT, CHANGESET_LIST_MAX } from '@liveknowledge/api-schema';
import { AGENT_HEADERS, frontDoorOf } from '../changesets/front-door';
import { parseChangesetRequest, type ParsedChangeset } from '../changesets/request';
import { revertChangeset } from '../changesets/revert';
import { submitChangeset } from '../changesets/submit';
import { redactCommentAuthorIds } from '../comments';
import {
  agentVersionsStampStatement,
  getChangeset,
  getChangesetPart,
  getDocument,
  listChangesets,
  type ChangesetRecord,
} from '../db';
import { notePageWrite } from '../knowledge/page-authors';
import { writerOf } from '../knowledge/page-writer';
import { getParticipant } from '../person/profiles';
import { forbidden, json, notFound } from '../responses';
import { refreshAgentPresence } from '../room-client';
import type { DocumentDTO } from '../types';
import { agentWriteRefusal } from './agent-write-gate';
import {
  gateEdit,
  gateGrant,
  gateRead,
  gateWrite,
  grantOn,
  missingDocument,
  requireOwner,
  type DocumentRouteContext,
} from './context';

// What a submit and a revert both say of the request beside the author and the token.
const callerOf = (ctx: DocumentRouteContext, documentId: string) => {
  const scope = grantOn(ctx, documentId)?.tabScope ?? null;
  return {
    tokenName: ctx.token?.name ?? null,
    frontDoor: frontDoorOf(ctx.request),
    tabScoped: scope !== null,
    teams: ctx.teams ?? null,
  };
};

export const { handleChangesetRoutes, refreshAfterWrite, refreshAfterRead, authorOf } =
  createChangesetRoutes<DocumentRouteContext, DocumentDTO, ChangesetRecord, ParsedChangeset>({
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
      gateWrite,
      deniedWrite: () => forbidden(),
      // A token's changeset meets the knowledgebase's AI Editing (docs/specs/030-knowledgebase/ai-editing.md).
      writeRefusal: (ctx, document, tabId) =>
        ctx.token ? agentWriteRefusal(document, tabId, 'other') : null,
      missingItem: missingDocument,
      shownLevel: async (ctx, { id, ownerId, teamId }, tabId) =>
        !ctx.token?.readOnly && (await gateEdit(ctx, id, ownerId, teamId, tabId)) ? 'edit' : 'view',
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
    noteWrite: notePageWriteAfter,
    recordView: () => null,
    agentFields: () => ({}),
    showAgent: (env, documentId, agent) => refreshAgentPresence(env, { documentId, ...agent }),
  });

// A written change moves the page's Updated stamp, a person's or an agent's (docs/specs/030-knowledgebase/
// verification.md "Made by a person or an agent"); a dry run and a refusal move nothing. An agent's write also names
// its agent on the versions it kept, by the stamp's own name, in the same batch (docs/specs/006-document/
// version-history.md "An agent's mark"; blueprint VH26).
export async function notePageWriteAfter(
  ctx: DocumentRouteContext,
  tabId: string,
  owner: string,
  result: { status: number; body: unknown },
  author: RouteAuthor,
): Promise<void> {
  if (!wasWritten(result)) return;
  const writer = writerOf(ctx, owner);
  const now = Date.now();
  const also =
    writer.kind === 'ai'
      ? [
          agentVersionsStampStatement(ctx.env, {
            tabId,
            author,
            agent: writer.agent ?? AGENT_NAME,
            now,
          }),
        ]
      : [];
  await notePageWrite(ctx.env, tabId, writer, now, also);
}

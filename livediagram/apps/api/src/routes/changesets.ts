// Agent changesets over REST (docs/specs/024-agents/agent-changesets.md; blueprint "Interfaces and
// contracts"):
//   POST /api/documents/<id>/tabs/<tabId>/changesets          submit (`?dryRun=1` plans only)
//   GET  /api/documents/<id>/changesets[?tab=&limit=]         the history, newest first
//   GET  /api/documents/<id>/changesets/<changesetId>         one, with its result lines
//   GET  /api/documents/<id>/changesets/<changesetId>/before  its tab as its revert would leave it, written nowhere
//   POST /api/documents/<id>/changesets/<changesetId>/revert  its inverse, as a new changeset
//
// The routes are @liveworkspace/api-core's (routes/changesets.ts); this binds them to this api's store, gates, submit
// and revert.

import { createChangesetRoutes, FALLBACK_AUTHOR } from '@liveworkspace/api-core/routes/changesets';
import { engineLog } from '@liveworkspace/api-kit/changeset-log';
import { agentCommentStampOf, itemAgentOf } from '@liveworkspace/index-app';
import {
  CHANGESET_LIST_DEFAULT,
  CHANGESET_LIST_MAX,
  type ChangesetBeforeResponse,
} from '@livediagram/api-schema';
import { AGENT_HEADERS, frontDoorOf } from '../changesets/front-door';
import { parseChangesetRequest, type ParsedChangeset } from '../changesets/request';
import { revertChangeset, tabBeforeChangeset } from '../changesets/revert';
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
  gateRead,
  grantOn,
  missingDocument,
  requireOwner,
  type DocumentRouteContext,
} from './context';
import { tabForReader } from './tab-for-reader';

// What a submit and a revert both say of the request beside the author and the token.
const callerOf = (ctx: DocumentRouteContext, documentId: string) => {
  const scope = grantOn(ctx, documentId)?.tabScope ?? null;
  return {
    agentName: itemAgentOf(ctx.request, ctx.token, AGENT_HEADERS)?.name ?? null,
    tokenName: ctx.token?.name ?? null,
    frontDoor: frontDoorOf(ctx.request),
    tabScoped: scope !== null,
    teams: ctx.teams ?? null,
  };
};

const { handleChangesetRoutes, refreshAfterRead, authorOf, summaryOf } = createChangesetRoutes<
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
    // The submit answers a confined grant's gone tab itself (`mayCreateTab`).
    refusesGoneTab: false,
    redact: (element, viewer) => redactCommentAuthorIds([element], viewer)[0],
    run: ({ ctx, item, ...call }) => {
      const caller = callerOf(ctx, item.id);
      return submitChangeset({
        ...call,
        ...caller,
        env: ctx.env,
        document: item,
        agentComments: agentCommentStampOf(ctx.request, ctx.token, AGENT_HEADERS),
        mayCreateTab: !caller.tabScoped,
      });
    },
  },
  revert: ({ ctx, item, ...call }) =>
    revertChangeset({ ...call, ...callerOf(ctx, item.id), env: ctx.env, document: item }),
  noteWrite: null,
  recordView: (segments) => (segments[5] === 'before' ? handleBefore : null),
  agentFields: (record) => ({
    ...(record.tokenId !== null && record.agentName ? { agentName: record.agentName } : {}),
    credit: creditOf(record),
  }),
  showAgent: (env, documentId, agent) => refreshAgentPresence(env, { documentId, ...agent }),
});

export { handleChangesetRoutes, refreshAfterRead, authorOf };

// Compare Versions' "Before a change" (docs/specs/013-workspace/compare-versions.md, CV9): a read, so the read gate on
// the changeset's tab, a tab-scoped link only for its own tab's (missing otherwise, as handleOne answers), the tab
// redacted as the tab read redacts it for this reader.
async function handleBefore(
  ctx: DocumentRouteContext,
  document: DocumentDTO,
  record: ChangesetRecord,
  owner: string,
): Promise<Response> {
  const grant = grantOn(ctx, document.id);
  const before = await tabBeforeChangeset(ctx.env, document.id, record);
  if (!grant || !before) return notFound();
  const body: ChangesetBeforeResponse = {
    changeset: summaryOf(record, owner),
    tab: tabForReader(before.tab, { owner, documentOwnerId: document.ownerId, grant }),
    kept: before.kept,
  };
  return json(body);
}

// Who a list credits (docs/specs/024-agents/agent-changesets.md "Who it credits", CS49): an agent's change by its
// agent and person, "Claude for Ana", or the agent alone when the person had no name (the CS16 fallback); a person's,
// and an agent's from before the name was kept, by the person.
export function creditOf(
  record: Pick<ChangesetRecord, 'authorName' | 'agentName' | 'tokenId'>,
): string {
  const agent = record.tokenId !== null ? record.agentName : null;
  if (!agent) return record.authorName;
  return record.authorName === FALLBACK_AUTHOR.name ? agent : `${agent} for ${record.authorName}`;
}

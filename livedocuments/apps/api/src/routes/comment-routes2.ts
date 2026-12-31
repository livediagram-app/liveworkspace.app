// The comment endpoints (docs/specs/024-agents/agent-presence.md "Comments", blueprint "REST"): add, edit-own, delete-own
// reply, resolve, reopen and react on a tab, and the thread listing across a document, through the pipeline every product shares.

import {
  createCommentRoutes,
  type CommentEdit,
  type CommentReact,
} from '@liveworkspace/api-core/routes/comment-routes';
import { applyElementDelta, cutText, type Element } from '@livedocuments/document';
import { pushItemOf, pushNewComments } from '../person/push';
import { getParticipant } from '../person/profiles';
import { AGENT_HEADERS } from '../changesets/front-door';
import { commentThreadOf, findCommentHost, removeComment, threadsOfTab } from '../comments';
import { getDocument, getTab, isTabRevStale, tabIdsWithComments, upsertTabAtRev } from '../db';
import { emailEnabled } from '../email/client';
import { notifyMentions, notifyNewComment } from '../email/notifications';
import { storeTab } from '../limits';
import * as answers from '../responses';
import { relayElementDelta } from '../room-client';
import type { DocumentEnv, TabDTO } from '../types';
import {
  deniedOnTab,
  deniedParticipate,
  gateParticipate,
  gateRead,
  grantOn,
  missingDocument,
  readBody,
  requireOwner,
  type DocumentRouteContext,
} from './context';

type Doc = NonNullable<Awaited<ReturnType<typeof getDocument>>>;

// The longest display name a comment takes from the caller (a presence name's bound).
const COMMENT_NAME_MAX = 80;

export const { handleCommentRoutes } = createCommentRoutes<
  DocumentEnv,
  DocumentRouteContext,
  Doc,
  Element,
  TabDTO,
  object,
  null,
  CommentEdit | CommentReact
>({
  idKey: 'documentId',
  answers,
  json: answers.json,
  ownVerb: 'own',
  agentHeaders: AGENT_HEADERS,
  requireOwner,
  readBody,
  getItem: getDocument,
  missingItem: missingDocument,
  gateRead: (ctx, document, tabId) =>
    gateRead(ctx, document.id, document.ownerId, document.teamId, tabId),
  gateParticipate: (ctx, document, tabId) =>
    gateParticipate(ctx, document.id, document.ownerId, document.teamId, tabId),
  deniedParticipate,
  deniedOnTab,
  grantOn,
  tabIdsWithComments,
  getTab,
  getParticipant,
  upsertTabAtRev,
  isTabRevStale,
  storeTab,
  applyElementDelta,
  findCommentHost,
  removeComment,
  relayElementDelta,
  threadsOf: (_env, _documentId, tab, status, viewer) => threadsOfTab(tab, status, viewer),
  listsAnEmptyScopedTab: true,
  creditOf: (ctx, writer, body) => {
    // With no profile name (a guest, say), the name on the caller's cursor: display identity, as presence's is, and the
    // name the room would stamp on the same comment from an Editor. An agent's is its token's, never one it sends.
    const sent =
      !ctx.token && typeof body.name === 'string'
        ? cutText(body.name.trim(), COMMENT_NAME_MAX)
        : '';
    return {
      authorName: writer?.name || sent || 'Anonymous',
      authorColor: writer?.color ?? '#94a3b8',
    };
  },
  readCommentFields: null,
  places: null,
  threadAt: (el) => commentThreadOf(el),
  fullError: 'thread_full',
  hosts: null,
  emailEnabled,
  emailOwner: (env, document, comment) =>
    notifyNewComment(
      env,
      {
        id: document.id,
        ownerId: document.ownerId,
        name: document.name,
        teamId: document.teamId ?? null,
      },
      comment.authorName,
      comment.ai === true,
    ),
  emailMentioned: (ctx, document, authorId, comment) =>
    notifyMentions(ctx.env, {
      document: { id: document.id, name: document.name, teamId: document.teamId },
      authorId,
      authorFallbackName: ctx.accountEmail,
      comments: [comment],
    }),
  mentionedAt: () => null,
  push: (env, document, posted) =>
    pushNewComments(env, { document: pushItemOf(document), ...posted }),
  edits: true,
  reacts: true,
  notAiMessage: 'an agent edits and deletes only the comments it wrote (marked ai)',
});

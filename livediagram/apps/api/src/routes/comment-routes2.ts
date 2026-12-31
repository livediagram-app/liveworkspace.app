// The comment endpoints (docs/specs/024-agents/agent-presence.md "Comments", blueprint "REST"): add, edit-own, delete-own
// reply, resolve and reopen on a tab, and the thread listing across a document, through the pipeline every product shares.

import {
  createCommentRoutes,
  type CommentEdit,
} from '@liveworkspace/api-core/routes/comment-routes';
import { applyElementDelta, type CommentThread, type Element } from '@livediagram/document';
import { pushItemOf, pushNewComments } from '../liveworkspace/push';
import { getParticipant } from '../liveworkspace/profiles';
import { AGENT_HEADERS } from '../changesets/front-door';
import { findCommentHost, removeComment, threadsOfTab } from '../comments';
import { getDocument, getTab, isTabRevStale, tabIdsWithComments, upsertTabAtRev } from '../db';
import { emailEnabled } from '../email/client';
import { notifyNewComment } from '../email/notifications';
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

// `writeTab` is action-routes.ts's too.
export const { handleCommentRoutes, writeTab } = createCommentRoutes<
  DocumentEnv,
  DocumentRouteContext,
  Doc,
  Element,
  TabDTO,
  object,
  null,
  CommentEdit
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
  creditOf: (_ctx, writer) => ({
    authorName: writer?.name ?? 'Anonymous',
    authorColor: writer?.color ?? '#94a3b8',
  }),
  readCommentFields: null,
  places: null,
  threadAt: (el) => (el as { commentThread?: CommentThread }).commentThread,
  fullError: 'thread_full',
  hosts: null,
  emailEnabled,
  emailOwner: (env, document, comment) =>
    notifyNewComment(
      env,
      { id: document.id, ownerId: document.ownerId, name: document.name, teamId: document.teamId },
      comment.authorName,
      comment.ai === true,
      // A comment that @-mentions the owner leaves them the mention email alone (email/comment-owner-email.ts).
      [comment],
    ),
  // No email here: History hears of a mention from the canvas's threads (document-room/document-outbox.ts).
  emailMentioned: null,
  mentionedAt: () => null,
  push: (env, document, posted) =>
    pushNewComments(env, { document: pushItemOf(document), ...posted }),
  edits: true,
  reacts: false,
  notAiMessage: 'an agent edits and deletes only the comments it wrote (marked ai)',
});

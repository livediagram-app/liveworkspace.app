// The comment endpoints (docs/specs/024-agents/agent-presence.md "Comments", blueprint "REST"): add, edit-own, delete-own,
// reply, resolve, reopen and react on a tab, and the thread listing across a document, through the pipeline every product shares.

import {
  createCommentRoutes,
  type CommentEdit,
  type CommentReact,
} from '@liveworkspace/api-core/routes/comment-routes';
import { applyElementDelta, type Element } from '@liveknowledge/document';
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
  getItem: (...args) => getDocument(...args),
  missingItem: missingDocument,
  gateRead: (ctx, document, tabId) =>
    gateRead(ctx, document.id, document.ownerId, document.teamId, tabId),
  gateParticipate: (ctx, document, tabId) =>
    gateParticipate(ctx, document.id, document.ownerId, document.teamId, tabId),
  deniedParticipate,
  deniedOnTab,
  grantOn,
  tabIdsWithComments: (...args) => tabIdsWithComments(...args),
  getTab: (...args) => getTab(...args),
  getParticipant,
  writeOver: (ctx, id, next, stored) =>
    upsertTabAtRev(ctx.env, id, next, stored.orderIndex, stored.rev),
  isTabRevStale: (...args) => isTabRevStale(...args),
  storeTab,
  applyElementDelta,
  findCommentHost,
  removeComment,
  relayElementDelta,
  threadsOf: (_env, _documentId, tab, status, viewer) => threadsOfTab(tab, status, viewer),
  takesSentName: true,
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
  isReact: ({ segments }) => segments[7] === 'react',
  notAiMessage: 'an agent edits and deletes only the comments it wrote (marked ai)',
});

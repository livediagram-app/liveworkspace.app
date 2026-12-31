// The comment endpoints (docs/specs/024-agents/agent-presence.md "Comments", blueprint "REST"): add, edit-own, delete-own
// reply, resolve and reopen on a tab, and the thread listing across a design, through the pipeline every product shares.

import {
  createCommentRoutes,
  type CommentEdit,
} from '@liveworkspace/api-core/routes/comment-routes';
import { UNKNOWN_AUTHOR_COLOR, UNKNOWN_AUTHOR_NAME } from '@liveworkspace/api-core/comments';
import { applyElementDelta, type Element } from '@livedesign/design';
import { pushItemOf, pushNewComments } from '../accounts/push';
import { getParticipant } from '../accounts/profiles';
import { AGENT_HEADERS } from '../changesets/front-door';
import { commentThreadOf, findCommentHost, removeComment, threadsOfTab } from '../comments';
import { getDesign, getTab, isTabRevStale, tabIdsWithComments, upsertTabAtRev } from '../db';
import { emailEnabled } from '../email/client';
import { notifyMentions, notifyNewComment } from '../email/notifications';
import { storeTab } from '../limits';
import * as answers from '../responses';
import { relayElementDelta } from '../room-client';
import type { DesignEnv, TabDTO } from '../types';
import {
  deniedOnTab,
  deniedParticipate,
  gateParticipate,
  gateRead,
  grantOn,
  missingDesign,
  readBody,
  requireOwner,
  type DesignRouteContext,
} from './context';

type Doc = NonNullable<Awaited<ReturnType<typeof getDesign>>>;

export const { handleCommentRoutes } = createCommentRoutes<
  DesignEnv,
  DesignRouteContext,
  Doc,
  Element,
  TabDTO,
  object,
  null,
  CommentEdit
>({
  idKey: 'designId',
  answers,
  json: answers.json,
  ownVerb: 'own',
  agentHeaders: AGENT_HEADERS,
  requireOwner,
  readBody,
  getItem: getDesign,
  missingItem: missingDesign,
  gateRead: (ctx, design, tabId) => gateRead(ctx, design.id, design.ownerId, design.teamId, tabId),
  gateParticipate: (ctx, design, tabId) =>
    gateParticipate(ctx, design.id, design.ownerId, design.teamId, tabId),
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
  threadsOf: (_env, _designId, tab, status, viewer) => threadsOfTab(tab, status, viewer),
  listsAnEmptyScopedTab: true,
  creditOf: (_ctx, writer) => ({
    authorName: writer?.name || UNKNOWN_AUTHOR_NAME,
    authorColor: writer?.color || UNKNOWN_AUTHOR_COLOR,
  }),
  readCommentFields: null,
  places: null,
  threadAt: (el) => commentThreadOf(el),
  fullError: 'thread_full',
  hosts: null,
  emailEnabled,
  emailOwner: (env, design, comment) =>
    notifyNewComment(
      env,
      { id: design.id, ownerId: design.ownerId, name: design.name, teamId: design.teamId ?? null },
      comment.authorName,
      comment.ai === true,
    ),
  emailMentioned: (ctx, design, authorId, comment) =>
    notifyMentions(ctx.env, {
      design: { id: design.id, name: design.name, teamId: design.teamId },
      authorId,
      authorFallbackName: ctx.accountEmail,
      comments: [comment],
    }),
  mentionedAt: () => null,
  push: (env, design, posted) => pushNewComments(env, { design: pushItemOf(design), ...posted }),
  edits: true,
  reacts: false,
  notAiMessage: 'an agent edits and deletes only the comments it wrote (marked ai)',
});

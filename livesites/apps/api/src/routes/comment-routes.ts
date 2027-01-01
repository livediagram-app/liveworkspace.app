// The comment endpoints (docs/specs/024-agents/agent-presence.md "Comments", blueprint "REST"): add, edit-own, delete-own,
// reply, resolve and reopen on a tab, and the thread listing across a site, through the pipeline every product shares.

import {
  createCommentRoutes,
  type CommentEdit,
} from '@liveworkspace/api-core/routes/comment-routes';
import { applyElementDelta, type Element } from '@livesites/design';
import { newSectionThreadHost, sectionOfThreadId } from '@livesites/design/site';
import { kindLabel } from '@livesites/templates/site';
import { pushItemOf, pushNewComments } from '../accounts/push';
import { getParticipant } from '../accounts/profiles';
import { AGENT_HEADERS } from '../changesets/front-door';
import { commentThreadOf, findCommentHost, removeComment, threadsOfTab } from '../comments';
import { getSite, getTab, isTabRevStale, tabIdsWithComments, upsertTabAtRev } from '../db';
import { emailEnabled } from '../email/client';
import { notifyMentions, notifyNewComment } from '../email/notifications';
import { storeTab } from '../limits';
import * as answers from '../responses';
import { relayElementDelta, relayRoomOps } from '../room-client';
import type { SiteEnv, TabDTO } from '../types';
import {
  deniedOnTab,
  deniedParticipate,
  gateParticipate,
  gateRead,
  grantOn,
  missingSite,
  readBody,
  requireOwner,
  type SiteRouteContext,
} from './context';

type Doc = NonNullable<Awaited<ReturnType<typeof getSite>>>;
type At = { tabId: string; elements: readonly Element[] };

export const { handleCommentRoutes } = createCommentRoutes<
  SiteEnv,
  SiteRouteContext,
  Doc,
  Element,
  TabDTO,
  object,
  At,
  CommentEdit
>({
  idKey: 'siteId',
  answers,
  json: answers.json,
  ownVerb: 'own',
  agentHeaders: AGENT_HEADERS,
  requireOwner,
  readBody,
  getItem: (...args) => getSite(...args),
  missingItem: missingSite,
  gateRead: (ctx, site, tabId) => gateRead(ctx, site.id, site.ownerId, site.teamId, tabId),
  gateParticipate: (ctx, site, tabId) =>
    gateParticipate(ctx, site.id, site.ownerId, site.teamId, tabId),
  deniedParticipate,
  deniedOnTab,
  grantOn,
  tabIdsWithComments: (...args) => tabIdsWithComments(...args),
  getTab: (...args) => getTab(...args),
  getParticipant,
  writeOver: (ctx, id, next, stored) =>
    upsertTabAtRev(ctx.env, id, next, stored.orderIndex, stored.rev, {
      by: ctx.resolveOwner(),
      stored,
    }),
  isTabRevStale: (...args) => isTabRevStale(...args),
  storeTab,
  applyElementDelta,
  findCommentHost,
  removeComment,
  relayElementDelta,
  threadsOf: (_env, _siteId, tab, status, viewer) => threadsOfTab(tab, status, viewer),
  takesSentName: false,
  readCommentFields: null,
  places: null,
  threadAt: (el) => commentThreadOf(el),
  fullError: 'thread_full',
  // On a site tab, the first comment on a section makes its thread host (docs/specs/030-site/section-comments.md
  // "Starting a thread").
  hosts: {
    make: (tab, elementId) => {
      const sectionId = sectionOfThreadId(elementId);
      if (!sectionId || !tab.site) return null;
      return newSectionThreadHost(tab.site, sectionId, kindLabel);
    },
    // Bare, so a screen that started the same thread meanwhile keeps its own comment when the two merge.
    relay: (env, siteId, tabId, host, elements) => {
      const { commentThread: _thread, ...bare } = host as Element & { commentThread?: unknown };
      const at = elements.findIndex((el) => el.id === host.id);
      return relayRoomOps(
        env,
        siteId,
        [{ kind: 'el', tabId, op: { kind: 'add', element: bare, at } }],
        '[comments]',
      );
    },
  },
  emailEnabled,
  emailOwner: (env, site, comment) =>
    notifyNewComment(
      env,
      { id: site.id, ownerId: site.ownerId, name: site.name, teamId: site.teamId ?? null },
      comment.authorName,
      comment.ai === true,
    ),
  emailMentioned: (ctx, site, authorId, comment, at) =>
    notifyMentions(ctx.env, {
      site: { id: site.id, name: site.name, teamId: site.teamId },
      authorId,
      authorFallbackName: ctx.accountEmail,
      comments: [comment],
      at,
    }),
  mentionedAt: (tabId, { elements }) => ({ tabId, elements }),
  push: (env, site, posted) => pushNewComments(env, { site: pushItemOf(site), ...posted }),
  edits: true,
  isReact: null,
  notAiMessage: 'an agent edits and deletes only the comments it wrote (marked ai)',
});

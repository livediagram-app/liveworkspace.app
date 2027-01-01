// The comment endpoints (docs/specs/024-agents/agent-presence.md "Comments", blueprint "REST"): add, delete-own,
// reply, resolve and reopen on a tab, and the thread listing across a project, through the pipeline every product shares.

import { createCommentRoutes } from '@liveworkspace/api-core/routes/comment-routes';
import {
  applyElementDelta,
  isCellKey,
  isCommentLabel,
  takesCellThreads,
  threadAt,
  type Element,
} from '@liveplanner/project';
import { pushItemOf, pushNewComments } from '../person/push';
import { getParticipant } from '../person/profiles';
import { AGENT_HEADERS } from '../changesets/front-door';
import { findCommentHost, removeComment, threadsOfTab } from '../comments';
import { getProject, getTab, isTabRevStale, tabIdsWithComments, upsertTabAtRev } from '../db';
import { emailEnabled } from '../email/client';
import { notifyMentions, notifyNewComment } from '../email/notifications';
import { storeTab } from '../limits';
import * as answers from '../responses';
import { relayElementDelta } from '../room-client';
import { sheetCellNames } from '../sheet-cell-refs';
import type { PlanEnv, TabDTO } from '../types';
import {
  deniedOnTab,
  deniedParticipate,
  gateParticipate,
  gateRead,
  grantOn,
  missingProject,
  readBody,
  requireOwner,
  type PlanRouteContext,
} from './context';

type Doc = NonNullable<Awaited<ReturnType<typeof getProject>>>;
type Cell = { cell: string };

// Comment threads on canvas elements are retired (docs/specs/026-plan/plan-mode.md "No comment thread on any canvas
// element"): a new comment, or a reply, on an element's own thread is refused. A cell's thread takes both, and a stored
// element thread still resolves, reopens and loses its author's own comments.
const elementThreadRetired = () =>
  answers.json(
    {
      error: 'element_comments_retired',
      message: 'canvas elements take no comments; comment on a Sheet cell or a card',
    },
    { status: 400 },
  );

// A Plan card's comment writes (card-thread-routes.ts) post through `newComment` too (docs/specs/026-plan/items.md
// "Comments").
export const { handleCommentRoutes, newComment, afterCommentPosted } = createCommentRoutes<
  PlanEnv,
  PlanRouteContext,
  Doc,
  Element,
  TabDTO,
  Cell,
  string | undefined,
  never
>({
  idKey: 'projectId',
  answers,
  json: answers.json,
  ownVerb: 'delete',
  agentHeaders: AGENT_HEADERS,
  requireOwner,
  readBody,
  getItem: (...args) => getProject(...args),
  missingItem: missingProject,
  gateRead: (ctx, project, tabId) =>
    gateRead(ctx, project.id, project.ownerId, project.teamId, tabId),
  gateParticipate: (ctx, project, tabId) =>
    gateParticipate(ctx, project.id, project.ownerId, project.teamId, tabId),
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
  threadsOf: async (env, projectId, tab, status, viewer) => {
    // A cell whose Sheet is not stored on the tab has no A1 either.
    const names = await sheetCellNames(env, projectId, tab.id, tab.elements);
    const refOf = (el: Element, cell: string) => {
      const sheetId = el.type === 'shape' ? el.planSheet?.sheetId : undefined;
      return (sheetId ? names.cellRef(sheetId, cell) : undefined) ?? null;
    };
    return threadsOfTab(tab, status, viewer, refOf);
  },
  takesSentName: false,
  // What it says it is (items.md "Review Feedback"): a known label, else refused.
  readCommentFields: ({ label }) => {
    if (label !== undefined && !isCommentLabel(label))
      return answers.json(
        { error: 'label_invalid', message: 'label names review or nothing' },
        { status: 400 },
      );
    return label ? { label } : {};
  },
  // A Sheet cell's thread, by its cell key (`rowId:colId`; docs/specs/029-sheets/sheet.md "Cell comments").
  places: {
    read: ({ cell }) => {
      if (cell === undefined) return elementThreadRetired();
      return isCellKey(cell) ? { cell } : answers.badRequest('invalid cell');
    },
    ofHost: ({ cell }) => (cell === undefined ? {} : { cell }),
    refusesReply: ({ cell }) => (cell === undefined ? elementThreadRetired() : null),
    refuses: (target) =>
      takesCellThreads(target) ? null : answers.badRequest('cell_not_on_sheet'),
    logged: ({ cell }) => ({ cell: cell !== undefined }),
  },
  threadAt: (el, { cell }) => threadAt(el, cell),
  // The Sheet already holds as many cell threads as it may.
  fullError: 'too_many_threads',
  hosts: null,
  emailEnabled,
  emailOwner: (env, project, comment) =>
    notifyNewComment(
      env,
      {
        id: project.id,
        ownerId: project.ownerId,
        name: project.name,
        teamId: project.teamId ?? null,
      },
      comment.authorName,
      comment.ai === true,
    ),
  // A card's comment names it (`<card>/<thread>` for a thread's), so the button opens that thread.
  emailMentioned: (ctx, project, authorId, comment, itemId) =>
    notifyMentions(ctx.env, {
      plan: { id: project.id, name: project.name, teamId: project.teamId },
      authorId,
      authorFallbackName: ctx.accountEmail,
      comments: [comment],
      ...(itemId ? { itemId } : {}),
    }),
  mentionedAt: () => undefined,
  push: (env, project, posted) => pushNewComments(env, { plan: pushItemOf(project), ...posted }),
  edits: false,
  isReact: null,
  notAiMessage: 'an agent deletes only the comments it wrote (marked ai)',
});

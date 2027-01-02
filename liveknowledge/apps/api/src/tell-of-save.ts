// Who a stored page write tells of its comments and assignments, and when (docs/specs/030-knowledgebase/editing.md "Who
// hears of a comment or an action, and when"): what readers have now and were not told of, from the page as it was
// stored, so nothing held in a draft goes before Save and nothing goes twice. The tab PUT and a changeset both end here.
// Runs off the response's path and never throws into it.

import {
  ACTION_DESCRIPTION_MAX,
  ACTION_NAME_MAX,
} from '@liveworkspace/api-core/routes/notify-action';
import { PUSH_COMMENTS_PER_SAVE_MAX } from '@liveworkspace/index-app';
import {
  actionsToTell,
  commentsToTell,
  type CommentsToTell,
  type Element,
  type Tab,
} from '@liveknowledge/document';
import { cutText } from '@liveworkspace/model-core/text-cut';
import { commentThreadOf } from './comments';
import { emailComments } from './email/comment-emails';
import { pushItemOf, pushNewComments } from './person/push';
import { isAccountOwner } from './person/owner';
import { dueDayOf, tellAssigned } from './routes/notify-action-route';
import type { DocumentEnv } from './types';

export type SavedPage = {
  item: { id: string; ownerId: string; name: string; teamId?: string | null };
  next: Tab;
  stored: Tab | null;
  /** `fallbackName` signs for a writer with no profile name (their verified address). */
  writer: { id: string; name: string | null; fallbackName?: string | null; agent: boolean };
};

// The elements with these comments taken out: what the page was before they were told of.
function without(elements: readonly Element[], comments: ReadonlySet<string>): Element[] {
  return elements.map((el) => {
    const thread = commentThreadOf(el);
    if (!thread?.comments.some((c) => comments.has(c.id))) return el;
    const kept = thread.comments.filter((c) => !comments.has(c.id));
    return { ...el, commentThread: { ...thread, comments: kept } } as Element;
  });
}

function tellOfComments(
  env: DocumentEnv,
  { item, next, writer }: SavedPage,
  { authorId, agent, comments }: CommentsToTell,
): Promise<unknown>[] {
  const own = authorId === writer.id;
  const authorName = own ? writer.name : comments[0]!.authorName;
  const sending: Promise<unknown>[] = [
    emailComments(env, {
      item,
      authorId,
      authorName,
      authorFallbackName: own ? writer.fallbackName : null,
      agent,
      comments: () => comments,
    }),
  ];
  // A phone hears of a person's comments only. A push call takes a few comments; a Save may release more.
  if (agent) return sending;
  for (let i = 0; i < comments.length; i += PUSH_COMMENTS_PER_SAVE_MAX) {
    const some = new Set(comments.slice(i, i + PUSH_COMMENTS_PER_SAVE_MAX).map((c) => c.id));
    sending.push(
      pushNewComments(env, {
        document: pushItemOf(item),
        tabId: next.id,
        authorId,
        authorName,
        next: next.elements,
        previous: without(next.elements, some),
      }),
    );
  }
  return sending;
}

async function tellOfAction(
  env: DocumentEnv,
  { item, next, writer }: SavedPage,
  { elementId, action }: ReturnType<typeof actionsToTell>[number],
): Promise<void> {
  const name = cutText(action.name.trim(), ACTION_NAME_MAX);
  const { assignerId, assignee, teamId } = action;
  if (!teamId || !name || !isAccountOwner(assignerId)) return;
  const told = await tellAssigned(env, {
    item: { ...item, teamId: item.teamId ?? null },
    assignerId,
    assignerFallbackName: assignerId === writer.id ? (writer.fallbackName ?? null) : null,
    teamId,
    assigneeUserId: assignee.userId,
    assigneeMemberId: assignee.memberId ?? null,
    actionName: name,
    description: cutText((action.description ?? '').trim(), ACTION_DESCRIPTION_MAX) || null,
    more: { due: dueDayOf(action.due) },
    target: { tabId: next.id, elementId },
    about: elementId,
    emails: action.tell?.email !== false,
  });
  await Promise.all(told?.send() ?? []);
}

export async function tellOfSave(env: DocumentEnv, page: SavedPage): Promise<void> {
  const { next, stored, writer } = page;
  const sending = [
    ...commentsToTell(next, stored, writer).flatMap((group) => tellOfComments(env, page, group)),
    ...actionsToTell(next, stored).map((given) => tellOfAction(env, page, given)),
  ];
  for (const sent of await Promise.allSettled(sending))
    if (sent.status === 'rejected')
      console.warn('[page-edit] not told', { tabId: next.id, error: String(sent.reason) });
}

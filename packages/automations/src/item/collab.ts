// The comment and action triggers' events, worked out from what a tab's threads and actions were and now are
// (liveworkspace/docs/specs/018-automations/automations.md "Triggers every app has"; blueprint item-engine.md "Collab
// diff"). The apps already build this summary of a tab for the index; the shapes here are the fields of it the diff
// reads, so each app passes its own. A rule's own comment starts no rule. Pure.

import { fnv1aString } from '@liveworkspace/model-core/string-hash';
import { cutText } from '@liveworkspace/model-core/text-cut';
import { AUTOMATION_PERSON_ID, type AutomationPerson } from '../types';
import { ITEM_COMMENT_MAX, type ItemEvent, type ItemRole } from './types';

export type CollabThread = {
  elementId: string;
  resolved: boolean;
  commentCount: number;
  latestText: string;
  latestAuthorId: string | null;
  latestAuthorName: string;
  latestAuthorColor?: string;
};

// One comment of a thread, as its element stores it.
export type CollabComment = {
  text: string;
  createdAt: number;
  authorId?: string | null;
  authorName?: string;
  authorColor?: string;
};

// How many comments added to one thread between two looks each start rules: past it, the newest.
export const COLLAB_COMMENTS_MAX = 20;
// A thread never seen before may have come whole from elsewhere (an element pasted or moved in): beside its latest
// comment, only those written this lately were added here.
export const COLLAB_FRESH_MS = 60 * 60 * 1000;

export type CollabAction = {
  elementId: string;
  actionId: string;
  name: string;
  status: string;
  assigneeId: string | null;
  assigneeName?: string | null;
};

export type CollabSummary = {
  threads: readonly CollabThread[];
  actions: readonly CollabAction[];
};

// What the diff is told of the write between the two summaries.
export type CollabAbout = {
  tab: string;
  at: number;
  // Whoever alone wrote since `before`, when there was one person: who resolved, assigned or finished.
  by?: AutomationPerson;
  role?: ItemRole;
  // A thread's own comments, read only when more than one was added to it since `before`; absent, its latest speaks
  // for them all.
  comments?: (elementId: string) => readonly CollabComment[];
};

// Whose comment it is and what it says: one written after another was deleted (the thread's count back where it was)
// is a trigger of its own, while a deleted one an undo brings back is the one already heard.
const commentKey = (c: AddedComment) =>
  fnv1aString(`${c.authorId ?? ''}\u0000${c.text}`).toString(36);

// `count`: the thread's count once it was in.
type AddedComment = Omit<CollabComment, 'createdAt'> & { count: number };

// The comments a thread gained since it held `had` (undefined: it was not there), oldest first.
function addedComments(
  thread: CollabThread,
  had: number | undefined,
  about: CollabAbout,
): AddedComment[] {
  const gained = thread.commentCount - (had ?? 0);
  if (gained <= 0) return [];
  const latest: AddedComment = {
    text: thread.latestText,
    authorId: thread.latestAuthorId,
    authorName: thread.latestAuthorName,
    authorColor: thread.latestAuthorColor,
    count: thread.commentCount,
  };
  if (gained === 1 || !about.comments) return [latest];
  const added = [...about.comments(thread.elementId)]
    .sort((a, b) => a.createdAt - b.createdAt)
    .slice(-Math.min(gained, COLLAB_COMMENTS_MAX));
  const fresh =
    had === undefined ? added.filter((c) => c.createdAt > about.at - COLLAB_FRESH_MS) : added;
  if (fresh.length <= 1) return [latest];
  return fresh.map((c, i) => ({ ...c, count: thread.commentCount - (fresh.length - 1 - i) }));
}

const actionKey = (a: CollabAction) => `${a.elementId}\u0000${a.actionId}`;

/** The events between two summaries of one tab. `before` null (the first summary ever seen): none, so a tab's
 *  standing threads never start a rule. Each event's id is made from what changed, so the same diff twice is one run. */
export function collabEvents(
  before: CollabSummary | null,
  after: CollabSummary,
  about: CollabAbout,
): ItemEvent[] {
  if (!before) return [];
  const { tab, at } = about;
  const who = {
    ...(about.by ? { by: about.by } : {}),
    ...(about.role ? { role: about.role } : {}),
  };
  const out: ItemEvent[] = [];
  const threadsBefore = new Map(before.threads.map((t) => [t.elementId, t]));
  let resolved = false;
  for (const thread of after.threads) {
    const was = threadsBefore.get(thread.elementId);
    for (const comment of addedComments(thread, was?.commentCount, about)) {
      if (comment.authorId === AUTOMATION_PERSON_ID) continue;
      out.push({
        id: `c:${tab}:${thread.elementId}:${comment.count}:${commentKey(comment)}`,
        kind: 'comment_added',
        at,
        tab,
        by: {
          id: comment.authorId ?? '',
          name: comment.authorName ?? '',
          color: comment.authorColor ?? '',
        },
        ...(about.role ? { role: about.role } : {}),
        data: { comment: cutText(comment.text, ITEM_COMMENT_MAX) },
      });
    }
    if (thread.resolved && was && !was.resolved) {
      resolved = true;
      out.push({
        id: `r:${tab}:${thread.elementId}:${at}`,
        kind: 'thread_resolved',
        at,
        tab,
        ...who,
      });
    }
  }
  if (resolved && after.threads.every((t) => t.resolved))
    out.push({ id: `rr:${tab}:${at}`, kind: 'threads_resolved', at, tab, ...who });
  const actionsBefore = new Map(before.actions.map((a) => [actionKey(a), a]));
  for (const action of after.actions) {
    const was = actionsBefore.get(actionKey(action));
    if (action.assigneeId !== null && action.assigneeId !== was?.assigneeId)
      out.push({
        id: `a:${tab}:${action.actionId}:${action.assigneeId}:${at}`,
        kind: 'action_assigned',
        at,
        tab,
        ...who,
        // The id is for closing an account (room/app/anonymise.ts); a text fills in the name alone.
        data: {
          action: action.name,
          assignee: action.assigneeName ?? '',
          assigneeId: action.assigneeId,
        },
      });
    if (action.status === 'done' && was?.status !== 'done')
      out.push({
        id: `d:${tab}:${action.actionId}:${at}`,
        kind: 'action_done',
        at,
        tab,
        ...who,
        data: { action: action.name },
      });
  }
  return out;
}

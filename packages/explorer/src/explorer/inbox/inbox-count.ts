// The Inbox's count and its sections (one-explorer-contracts.md "Inbox"; inbox-notices.md "The count"): what the
// sidebar's badge, the rail's and Home's pill read. Kept apart from the Inbox's list model (sections.ts, which
// re-exports these) so the Explorer's first load carries the count alone, not the list, its filters and its words
// (site.md "Performance and limits").

import {
  actionKey,
  callKey,
  cardNoticeKey,
  formKey,
  isInboxRowDone,
  isInboxRowSnoozed,
  isInboxRowUnread,
  noticeKey,
  requestKey,
  suggestionKey,
  threadKey,
  updateKey,
  type InboxReadState,
} from '@liveworkspace/index-client';
import type {
  InboxAccessRequest,
  InboxAction,
  InboxCardNotice,
  InboxForm,
  InboxSuggestion,
  InboxThread,
  InboxAutomationNotice,
  InboxCallInvite,
  InboxUpdate,
} from '@liveworkspace/index-client';
import type { Located } from '../../types';
import type { InboxData } from '../../data/useInbox';
import { kindWords } from '../../words';

export type InboxSections = {
  forMe: Located<InboxAction>[];
  byMe: Located<InboxAction>[];
  forms: InboxForm[];
  threads: Located<InboxThread>[];
  requests: InboxAccessRequest[];
  suggestions: InboxSuggestion[];
  updates: InboxUpdate[];
  // Invites to calls about items (item-calls.md "Invites"): listed under Calls, never counted.
  calls: InboxCallInvite[];
  // A rule's Notify steps to the person (automations.md): listed under Automations, never counted.
  notices: InboxAutomationNotice[];
  // A Plan card of theirs moved by someone else (inbox-reading.md "Status-move notices"): listed under All, counted
  // while unread.
  cardNotices: InboxCardNotice[];
};

const NONE: InboxSections = {
  forMe: [],
  byMe: [],
  forms: [],
  threads: [],
  requests: [],
  suggestions: [],
  updates: [],
  calls: [],
  notices: [],
  cardNotices: [],
};

/** A card thread shared between two plans reaches the reader through both: one row, the newer (its element is the
 *  thread's own id, unique across every item; the first on a tie), in the list's place, so the count, Home's total
 *  and the list agree and reading the row clears it (inbox-notices.md "The count"). */
function oneCopyEach<T extends InboxThread>(threads: T[]): T[] {
  if (!threads.some((t) => t.card?.id)) return threads;
  const out: T[] = [];
  const at = new Map<string, number>();
  for (const t of threads) {
    if (t.card?.id) {
      const shared = `${t.app}:${t.elementId}`;
      const held = at.get(shared);
      if (held !== undefined) {
        if (out[held]!.latestAt < t.latestAt) out[held] = t;
        continue;
      }
      at.set(shared, out.length);
    }
    out.push(t);
  }
  return out;
}

/** Whether a row is out of the Inbox now (inbox-reading.md "Done and Snooze, kept by the index"): Done at its time or
 *  later, or snoozed until a time still ahead. Neither listed nor counted. */
export function isRowSetAside(
  key: string,
  at: number,
  read: InboxReadState | undefined,
  now: number,
): boolean {
  if (!read || (!read.done && !read.snoozed)) return false;
  return isInboxRowDone(key, at, read) || isInboxRowSnoozed(key, now, read);
}

// The rows not done nor snoozed, by each one's key and time.
function kept<T>(
  rows: T[],
  read: InboxReadState | undefined,
  now: number,
  key: (r: T) => string,
  at: (r: T) => number,
): T[] {
  if (!read || (!read.done && !read.snoozed)) return rows;
  return rows.filter((r) => !isRowSetAside(key(r), at(r), read, now));
}

// With no viewer id (signed out), every open action reads as theirs. Rows done or snoozed (`read.done`,
// `read.snoozed`) are left out at `now`.
export function inboxSections(
  data: InboxData | null,
  viewerId: string | null,
  now: number = Date.now(),
): InboxSections {
  if (!data) return NONE;
  const read = data.read;
  const open = kept(
    data.actions.filter((a) => a.status === 'open'),
    read,
    now,
    actionKey,
    (a) => a.updatedAt,
  );
  return {
    forMe: open.filter((a) => !viewerId || a.assigneeId === viewerId),
    byMe: viewerId
      ? open.filter((a) => a.assignerId === viewerId && a.assigneeId !== viewerId)
      : [],
    forms: kept(data.forms, read, now, formKey, (f) => f.latestAt),
    threads: kept(
      oneCopyEach(data.threads.filter((t) => !t.resolved)),
      read,
      now,
      threadKey,
      (t) => t.latestAt,
    ),
    // The reader's own request (a team member who once could not reach a team item) is never theirs to answer.
    requests: kept(
      (data.accessRequests ?? []).filter((r) => !viewerId || r.requesterId !== viewerId),
      read,
      now,
      requestKey,
      (r) => r.askedAt,
    ),
    suggestions: kept(data.suggestions ?? [], read, now, suggestionKey, (r) => r.createdAt),
    updates: kept(data.updates ?? [], read, now, updateKey, (u) => u.latestAt),
    calls: kept(data.calls ?? [], read, now, callKey, (c) => c.at),
    notices: kept(data.notices ?? [], read, now, noticeKey, (n) => n.at),
    cardNotices: kept(data.cardNotices ?? [], read, now, cardNoticeKey, (n) => n.at),
  };
}

/** The reader wrote the thread's latest comment themselves (not their assistant with their token): it has nothing new
 *  for them, so it reads as read in the list and is never counted (inbox-reading.md "Read and unread"). */
export const ownLatestComment = (
  t: Pick<InboxThread, 'latestAuthorId' | 'latestAgent'>,
  viewerId: string | null,
): boolean => Boolean(viewerId && t.latestAuthorId === viewerId && !t.latestAgent);

/** A thread asks something of the person: they are mentioned, or it is on their item and they have not written in
 *  it themselves (an agent's question with their token included). The row's semibold and the badge agree on it. */
export const threadNeedsYou = (reason: InboxReason | null): boolean =>
  reason?.kind === 'mention' || reason?.kind === 'yours' || reason?.kind === 'ask';

/** The sidebar's Inbox count: the actions and cards assigned to the person, the threads that ask something of
 *  them (an agent's ask too), the access requests they answer, the suggested edits waiting on their pages and their
 *  cards moved by someone else, each
 *  while it is unread (inbox-reading.md "Read and unread"); nothing while the Inbox is not read yet. Drawn as a badge only above 0 (`inboxBadge`). Every app's rows, as the Inbox lists them: the
 *  page's sidebar, the panel's rail and the editor's menu button count the same (inbox-notices.md "The count"). */
export function inboxCount(data: InboxData | null, viewerId: string | null): number | undefined {
  if (!data) return undefined;
  const s = inboxSections(data, viewerId);
  const read = data.read;
  const unread = (key: string, at: number) => isInboxRowUnread(key, at, read);
  let n = 0;
  for (const a of s.forMe) if (unread(actionKey(a), a.updatedAt)) n++;
  for (const r of s.requests) if (unread(requestKey(r), r.askedAt)) n++;
  for (const r of s.suggestions) if (unread(suggestionKey(r), r.createdAt)) n++;
  for (const r of s.cardNotices) if (unread(cardNoticeKey(r), r.at)) n++;
  for (const t of s.threads) {
    if (ownLatestComment(t, viewerId)) continue;
    if (threadNeedsYou(threadReason(t, viewerId)) && unread(threadKey(t), t.latestAt)) n++;
  }
  return n;
}

/** The sidebar's and the rail's Inbox badge: the count, or nothing at 0 and while unread, so an Inbox with nothing
 *  waiting shows no "0" pill. */
export function inboxBadge(data: InboxData | null, viewerId: string | null): number | undefined {
  return inboxCount(data, viewerId) || undefined;
}

/** Everything the Inbox lists: Home's pill, so "Inbox is clear" is never said over an open thread or new responses. */
export function inboxTotal(data: InboxData | null, viewerId: string | null): number | undefined {
  if (!data) return undefined;
  // Every section's rows: each is a list.
  return Object.values(inboxSections(data, viewerId)).reduce((n, rows) => n + rows.length, 0);
}

/** Why a row is in the Inbox, as its status says it (an icon and these words): the work handed to or by the
 *  person, a thread's reason, or a form's new responses. */
export type InboxReason =
  | { kind: 'assigned'; label: 'To do' }
  | { kind: 'waiting'; label: string }
  | { kind: 'mention'; label: 'Mentioned you' }
  | { kind: 'yours'; label: string }
  | { kind: 'replied'; label: 'Replied to you' | 'You replied' }
  | { kind: 'agent'; label: 'Your agent wrote' }
  | { kind: 'ask'; label: 'Needs your response' }
  | { kind: 'responses'; label: string }
  | { kind: 'access'; label: 'Wants access' }
  | { kind: 'suggestion'; label: 'Suggested an edit' }
  | { kind: 'update'; label: string }
  | { kind: 'call'; label: 'Invited you to a call' }
  | { kind: 'automation'; label: 'Automation' }
  | { kind: 'moved'; label: string };

/** Why a thread is on the page: an agent's open ask first (it names what is wanted); then a mention, the most direct
 *  reason; then the item being theirs, until
 *  they reply themselves; then that they are in it: someone else wrote last (Replied to you), or they did (You
 *  replied). A thread the index lists for none of these reaches them only through their agent (its comments posted
 *  with their token, `agentIds`): Your agent wrote. An offline row always has a reason. */
export function threadReason(
  t: Pick<InboxThread, 'app' | 'mentionsYou' | 'onYourItem' | 'youCommented'> & {
    latestAuthorId?: string | null;
    asks?: boolean;
  },
  viewerId: string | null = null,
): InboxReason {
  // An agent asked the thread's people to respond, and nobody has since (inbox-reading.md "AI comments").
  if (t.asks) return { kind: 'ask', label: 'Needs your response' };
  if (t.mentionsYou) return { kind: 'mention', label: 'Mentioned you' };
  if (t.onYourItem && !t.youCommented) {
    return { kind: 'yours', label: `On your ${kindWords(t.app).lowerOne}` };
  }
  if (!t.youCommented) return { kind: 'agent', label: 'Your agent wrote' };
  const someoneElse = Boolean(t.latestAuthorId && viewerId && t.latestAuthorId !== viewerId);
  return { kind: 'replied', label: someoneElse ? 'Replied to you' : 'You replied' };
}

// For You's rows from what the editor holds (docs/specs/030-knowledgebase/sidebar-views.md "For You"): approvals and
// due pages from the page list (live as fields change), the rest from GET for-you, less what this browser snoozed.
// Pure: the view draws what this answers.
import type { ForYouResponse, ForYouWatched } from '@liveknowledge/api-schema';
import type { ApprovalCaller, ReviewEvery } from '@liveknowledge/knowledge';
import { agentForPerson } from '@liveworkspace/ui/agent-for-person';
import { approvalActionsOf, approvalOfFields } from './approval-view';
import { pageTrust } from './page-trust';
import type { ForYouGroup } from './sidebar-view-store';

/** Jump Back In's pages. */
export const JUMP_BACK_MAX = 3;

export type ForYouKind =
  'approval' | 'suggestions' | 'question' | 'due' | 'reading' | 'watching' | 'jump';

/** What a row's button does. */
export type ForYouAction = 'review' | 'write' | 'verify' | 'read' | 'open';

export type ForYouItem = {
  /** The occurrence: what a snooze holds. A new request, a page due again or a new suggestion is a new key. */
  key: string;
  kind: ForYouKind;
  /** The page, for every kind but a question. */
  tab?: string;
  /** A question's words, for Write. */
  question?: string;
  title: string;
  reason: string;
  action: ForYouAction | null;
  /** Whether it adds to the count. */
  counts: boolean;
  /** Watching's: changed since the person last opened the group. */
  fresh?: boolean;
};

export type ForYouSection = {
  group: ForYouGroup;
  items: ForYouItem[];
  /** Required Reading's progress: read of asked. */
  progress?: { read: number; asked: number };
};

export type ForYouModel = {
  sections: ForYouSection[];
  count: number;
  /** When the person's next review comes due, for All Caught Up; undefined with none. */
  nextReviewAt: number | undefined;
};

type Page = { id: string; name: string; knowledge?: unknown };

export type ForYouInput = {
  pages: readonly Page[];
  fieldsOf: (page: Page) => unknown;
  every: ReviewEvery;
  now: number;
  /** The account here; null for a guest (who has no For You). */
  self: string | null;
  caller: ApprovalCaller;
  /** Whether the person may verify (an Editor or Participant, verification on). */
  verifies: boolean;
  server: ForYouResponse | null;
  /** This browser's recent pages here, newest first. */
  recent: readonly string[];
  activeId: string | null;
  snoozed: Readonly<Record<string, number>>;
  watchSeenAt: number;
  /** The person's names for accounts the editor knows. */
  nameOf: (id: string) => string | undefined;
};

// A moment's calendar day in the reader's zone as a whole day count, so two differ by whole days whatever clock
// change lies between: "today" and "tomorrow" name dates, not 24-hour steps.
const localDayNumber = (at: number): number => {
  const d = new Date(at);
  return Math.round(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 86_400_000);
};
const calendarDaysUntil = (at: number, now: number) => localDayNumber(at) - localDayNumber(now);
const calendarDaysAgo = (at: number, now: number) => Math.max(0, -calendarDaysUntil(at, now));

const titleOf = (page: Page | undefined) => page?.name.trim() || 'Untitled Page';

/** "Due today", "Due yesterday", "Due 4 days ago". */
export function dueLine(reviewAt: number, now: number): string {
  const days = calendarDaysAgo(reviewAt, now);
  if (days <= 0) return 'Due today';
  if (days === 1) return 'Due yesterday';
  return `Due ${days} days ago`;
}

/** "Asked today", "Asked yesterday", "Asked 3 days ago". */
export function askedLine(askedAt: number, now: number): string {
  const days = calendarDaysAgo(askedAt, now);
  if (days <= 0) return 'Asked today';
  if (days === 1) return 'Asked yesterday';
  return `Asked ${days} days ago`;
}

/** "Asked once", "Asked 3 times". */
export const timesAsked = (n: number) => (n === 1 ? 'Asked once' : `Asked ${n} times`);

/** "Mo", "Mo and Sam", "Mo and 2 others". */
export function peopleLine(names: readonly string[], count = names.length): string {
  const [first, second] = names;
  if (!first) return 'Someone';
  if (count <= 1) return first;
  if (count === 2 && second) return `${first} and ${second}`;
  const others = count - 1;
  return `${first} and ${others} ${others === 1 ? 'other' : 'others'}`;
}

/** What happened to a watched page, in the words of its most telling change. */
export function watchedLine(w: Pick<ForYouWatched, 'kinds' | 'actors' | 'actorCount'>): string {
  const who = peopleLine(w.actors, w.actorCount);
  const kinds = new Set(w.kinds);
  if (kinds.has('rejected')) return `Rejected by ${who}`;
  if (kinds.has('approved')) return `Approved by ${who}`;
  if (kinds.has('deleted')) return `${who} deleted a subpage`;
  if (kinds.has('moved')) return `Moved by ${who}`;
  if (kinds.has('saved')) return `${who} edited it`;
  if (kinds.has('review_due')) return 'Came due for review';
  return `Changed by ${who}`;
}

export function forYouModel(input: ForYouInput): ForYouModel {
  const { pages, fieldsOf, every, now, self, caller, server, snoozed } = input;
  const byId = new Map(pages.map((p) => [p.id, p] as const));
  const shown = (item: ForYouItem) =>
    !(snoozed[item.key] !== undefined && snoozed[item.key]! > now);
  const sections: ForYouSection[] = [];

  // Waiting on You: approvals the person may decide, an Editor's suggested edits, a writer's unanswered questions.
  const waiting: ForYouItem[] = [];
  const due: { item: ForYouItem; at: number }[] = [];
  let nextReviewAt: number | undefined;
  for (const page of pages) {
    const fields = fieldsOf(page) as { approval?: unknown } | undefined;
    const approval = approvalOfFields(fields);
    if (approval?.state === 'pending' && approvalActionsOf(approval, caller).includes('approve')) {
      const person =
        (approval.requestedBy === self ? 'You' : undefined) ??
        input.nameOf(approval.requestedBy) ??
        approval.requestedByName ??
        'Someone';
      const by = approval.requestedByAgent
        ? agentForPerson(approval.requestedByAgent, person)
        : person;
      waiting.push({
        key: `approval:${page.id}:${approval.requestedAt}`,
        kind: 'approval',
        tab: page.id,
        title: titleOf(page),
        reason: `${by} asked for your approval`,
        action: 'review',
        counts: true,
      });
    }
    if (!self) continue;
    const trust = pageTrust(fieldsOf(page), every, now);
    if (trust.fields.owner !== self || trust.reviewAt === undefined) continue;
    if (trust.state === 'review-due' && input.verifies)
      due.push({
        at: trust.reviewAt,
        item: {
          key: `due:${page.id}:${trust.reviewAt}`,
          kind: 'due',
          tab: page.id,
          title: titleOf(page),
          reason: dueLine(trust.reviewAt, now),
          action: 'verify',
          counts: true,
        },
      });
    else if (
      trust.state === 'verified' &&
      (nextReviewAt === undefined || trust.reviewAt < nextReviewAt)
    )
      nextReviewAt = trust.reviewAt;
  }
  for (const s of server?.suggestions ?? []) {
    if (!byId.has(s.tab)) continue;
    waiting.push({
      key: `suggestions:${s.tab}:${s.count}`,
      kind: 'suggestions',
      tab: s.tab,
      title: titleOf(byId.get(s.tab)),
      reason: s.count === 1 ? '1 edit suggested by agents' : `${s.count} edits suggested by agents`,
      action: 'review',
      counts: true,
    });
  }
  for (const q of server?.questions ?? [])
    waiting.push({
      key: `question:${q.key}:${q.asked}`,
      kind: 'question',
      question: q.question,
      title: q.question,
      reason: `${timesAsked(q.asked)}, no page answers it`,
      action: 'write',
      counts: true,
    });
  const waitingShown = waiting.filter(shown);
  if (waitingShown.length) sections.push({ group: 'waiting', items: waitingShown });

  const dueShown = due
    .sort((a, b) => a.at - b.at)
    .map((d) => d.item)
    .filter(shown);
  if (dueShown.length) sections.push({ group: 'due', items: dueShown });

  // Required Reading: its header and bar while anything is asked, read or not.
  const asked = (server?.reading ?? []).filter((r) => byId.has(r.tab));
  if (asked.length) {
    const unread = asked
      .filter((r) => r.readAt === undefined)
      .map<ForYouItem>((r) => ({
        key: `reading:${r.tab}:${r.askedAt}`,
        kind: 'reading',
        tab: r.tab,
        title: titleOf(byId.get(r.tab)),
        reason: askedLine(r.askedAt, now),
        action: 'read',
        counts: true,
      }))
      .filter(shown);
    sections.push({
      group: 'reading',
      items: unread,
      progress: {
        read: asked.length - asked.filter((r) => r.readAt === undefined).length,
        asked: asked.length,
      },
    });
  }

  const watching = (server?.watching ?? [])
    .filter((w) => byId.has(w.tab))
    .map<ForYouItem>((w) => ({
      key: `watching:${w.tab}:${w.latestAt}`,
      kind: 'watching',
      tab: w.tab,
      title: titleOf(byId.get(w.tab)),
      reason: watchedLine(w),
      action: 'open',
      counts: false,
      fresh: w.latestAt > input.watchSeenAt,
    }))
    .filter(shown);
  if (watching.length) sections.push({ group: 'watching', items: watching });

  const jump = input.recent
    .filter((id) => id !== input.activeId && byId.has(id))
    .slice(0, JUMP_BACK_MAX)
    .map<ForYouItem>((id) => ({
      key: `jump:${id}`,
      kind: 'jump',
      tab: id,
      title: titleOf(byId.get(id)),
      reason: '',
      action: null,
      counts: false,
    }));
  if (jump.length) sections.push({ group: 'jump', items: jump });

  const count = sections.reduce((n, s) => n + s.items.filter((i) => i.counts).length, 0);
  return { sections, count, nextReviewAt };
}

/** "Your next review is due in 6 days", "...due tomorrow", "...due today": the reader's calendar days to it. */
export function nextReviewLine(at: number, now: number): string {
  const days = calendarDaysUntil(at, now);
  if (days <= 0) return 'Your next review is due today.';
  if (days === 1) return 'Your next review is due tomorrow.';
  return `Your next review is due in ${days} days.`;
}

/** "99+" past 99. */
export const countLabel = (n: number) => (n > 99 ? '99+' : String(n));

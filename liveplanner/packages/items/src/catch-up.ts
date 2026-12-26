// Catch Up (docs/specs/026-plan/catch-up.md; blueprint catch-up.md C1): what other people changed on a plan in a
// range, from the cards' own history entries, the threads' comments and the cards as they stand, each card listed once
// under the first group it belongs to. Pure: the editor hands in what it read and holds.

import { isArchived, isTrashed, type PlanBoardSetup } from './board-model';
import { doneColumnsOf } from './done-columns';
import { itemStatus, type Item } from './item';
import type { ItemHistoryChange, ItemHistoryTag } from './item-history';
import { dayKey, dayNumber, todayNumber } from './plan-view-dates';
import { dayLabel } from './card-text';
import { timeOfDayText } from './date-time-fields';
import type { StatusPhase } from './plan-views';

const DAY_MS = 86_400_000;

/** The most days back a read covers: an older last visit reads this far (DEFAULTS D188). */
export const CATCH_UP_DAYS_MAX = 30;
/** A first visit's range, and Last 7 Days (D189). */
export const CATCH_UP_FIRST_DAYS = 7;
/** The most entries one read answers, newest first (D190). */
export const CATCH_UP_ENTRIES_MAX = 5_000;
/** How many cards the AI summary is told about (D191). */
export const CATCH_UP_SUMMARY_CARDS_MAX = 12;

export const CATCH_UP_GROUPS = [
  'finished',
  'new',
  'back',
  'overdue',
  'discussed',
  'other',
] as const;
export type CatchUpGroupId = (typeof CATCH_UP_GROUPS)[number];
export const CATCH_UP_GROUP_LABELS: Readonly<Record<CatchUpGroupId, string>> = {
  finished: 'Finished',
  new: 'New',
  back: 'Moved Back or Blocked',
  overdue: 'Now Overdue',
  discussed: 'Discussed',
  other: 'Other Changes',
};

export const CATCH_UP_SINCE = ['last-visit', 'yesterday', 'week'] as const;
export type CatchUpSinceChoice = (typeof CATCH_UP_SINCE)[number];

/** One history entry as the read answers it: the card, when, by whom (name and colour, never an id), its changes. */
export type CatchUpEntry = {
  itemId: string;
  at: number;
  by: { name: string; color: string };
  tag?: ItemHistoryTag;
  changes: ItemHistoryChange[];
};

/** One comment counted in the range, someone else's. */
export type CatchUpComment = { itemId: string; at: number; by: string };

/** What a row says happened. */
export type CatchUpNote =
  | { kind: 'moved'; from: string | null; to: string | null }
  | { kind: 'created'; status?: string }
  | { kind: 'flagged' }
  | { kind: 'due'; day: number }
  | { kind: 'comments'; count: number }
  | { kind: 'changed'; change: ItemHistoryChange };

export type CatchUpRow = {
  itemId: string;
  // The newest change that put it in its group (an Overdue row's: its due day's end).
  at: number;
  // Who made those changes, newest first, each once; an Overdue row's assignee.
  who: string[];
  note: CatchUpNote;
};

export type CatchUpGroup = { id: CatchUpGroupId; rows: CatchUpRow[] };

export type CatchUpCounts = {
  finished: number;
  new: number;
  back: number;
  overdue: number;
  comments: number;
};

export type CatchUp = { groups: CatchUpGroup[]; counts: CatchUpCounts; cards: number };

/** Where each status sits: its phase's rank, and its column on each board that shows it. */
export type CatchUpColumnOrder = {
  phase: ReadonlyMap<string, number>;
  boards: readonly ReadonlyMap<string, number>[];
};

const PHASE_RANK: Readonly<Record<StatusPhase, number>> = { todo: 0, doing: 1, done: 2 };

/** The phases and column orders of the plan's boards (All Cards and Archive boards name none): a board's first column
 *  Not Started, its done columns Done, the rest In Progress; the first board to name a status decides its phase. */
export function catchUpColumnOrder(setups: readonly PlanBoardSetup[]): CatchUpColumnOrder {
  const phase = new Map<string, number>();
  const boards: Map<string, number>[] = [];
  for (const setup of setups) {
    if (setup.allCards || setup.archive) continue;
    const done = new Set(doneColumnsOf(setup));
    const columns = new Map<string, number>();
    setup.columns.forEach((c, i) => {
      columns.set(c.status, i);
      if (phase.has(c.status)) return;
      phase.set(
        c.status,
        done.has(c) ? PHASE_RANK.done : i === 0 ? PHASE_RANK.todo : PHASE_RANK.doing,
      );
    });
    boards.push(columns);
  }
  return { phase, boards };
}

/** A move to an earlier column: an earlier phase, or in one phase left of it on the first board showing both. */
export function movedBack(
  order: CatchUpColumnOrder,
  from: string | null,
  to: string | null,
): boolean {
  if (from === null || to === null || from === to) return false;
  const a = order.phase.get(from);
  const b = order.phase.get(to);
  if (a === undefined || b === undefined) return false;
  if (b !== a) return b < a;
  for (const columns of order.boards) {
    const i = columns.get(from);
    const j = columns.get(to);
    if (i !== undefined && j !== undefined) return j < i;
  }
  return false;
}

const isDone = (order: CatchUpColumnOrder, status: string | null | undefined) =>
  status != null && order.phase.get(status) === PHASE_RANK.done;

// One card's findings over its entries, oldest first.
type Found = {
  group: CatchUpGroupId;
  at: number;
  who: string[];
  note: CatchUpNote;
};

const RANK: Readonly<Record<CatchUpGroupId, number>> = {
  finished: 0,
  new: 1,
  back: 2,
  overdue: 3,
  discussed: 4,
  other: 5,
};

const addWho = (who: string[], name: string) => {
  if (!who.includes(name)) who.unshift(name);
  else {
    who.splice(who.indexOf(name), 1);
    who.unshift(name);
  }
};

// What one change says about its card: its group, and the note a row shows.
function classify(
  change: ItemHistoryChange,
  order: CatchUpColumnOrder,
): { group: CatchUpGroupId; note: CatchUpNote } {
  switch (change.kind) {
    case 'created':
      return {
        group: 'new',
        note: change.status ? { kind: 'created', status: change.status } : { kind: 'created' },
      };
    case 'moved': {
      const note: CatchUpNote = { kind: 'moved', from: change.from, to: change.to };
      if (isDone(order, change.to) && !isDone(order, change.from))
        return { group: 'finished', note };
      if (movedBack(order, change.from, change.to)) return { group: 'back', note };
      return { group: 'other', note };
    }
    case 'flagged':
      return { group: 'back', note: { kind: 'flagged' } };
    default:
      return { group: 'other', note: { kind: 'changed', change } };
  }
}

/**
 * The range's catch up: `entries` (anyone's but the reader's, any order), `comments` (the same), the cards as they
 * stand, the boards' order, and the range `[since, now]`. Each card is listed once, under the first group of
 * CATCH_UP_GROUPS it qualifies for; a card not among `items` (deleted for good) is left out. Finished needs the card
 * still done, and a card in the Trash is listed under Other Changes.
 */
export function catchUpOf(input: {
  entries: readonly CatchUpEntry[];
  comments: readonly CatchUpComment[];
  items: ReadonlyMap<string, Item>;
  order: CatchUpColumnOrder;
  since: number;
  now: number;
}): CatchUp {
  const { entries, comments, items, order, since, now } = input;
  const found = new Map<string, Found>();
  const note = (itemId: string, group: CatchUpGroupId, at: number, by: string, n: CatchUpNote) => {
    const held = found.get(itemId);
    if (!held || RANK[group] < RANK[held.group]) {
      found.set(itemId, { group, at, who: [by], note: n });
      return;
    }
    if (RANK[group] > RANK[held.group]) return;
    addWho(held.who, by);
    if (at >= held.at) {
      held.at = at;
      held.note = n;
    }
  };
  // Oldest first, so a later change of the same group is the row's note.
  const sorted = [...entries].sort((a, b) => a.at - b.at);
  for (const entry of sorted) {
    if (entry.at < since) continue;
    const item = items.get(entry.itemId);
    if (!item) continue;
    // A card in the Trash is listed under Other Changes, whatever else happened to it in the range.
    const trashed = isTrashed(item);
    for (const change of entry.changes) {
      const { group, note: n } = classify(change, order);
      // A finish counts only while the card is still done.
      const g =
        trashed || (group === 'finished' && !isDone(order, itemStatus(item))) ? 'other' : group;
      note(entry.itemId, g, entry.at, entry.by.name, n);
    }
  }
  // Now Overdue: a due day in [the range's first day, today) on a live card not done.
  const today = todayNumber(new Date(now));
  const firstDay = todayNumber(new Date(since));
  for (const item of items.values()) {
    if (isArchived(item) || isTrashed(item) || isDone(order, itemStatus(item))) continue;
    const due = dayNumber(item.fields['due']);
    if (due === undefined || due < firstDay || due >= today) continue;
    const held = found.get(item.id);
    if (held && RANK[held.group] <= RANK.overdue) continue;
    const assignee = item.fields['assignee'];
    const name =
      assignee && typeof assignee === 'object' && !Array.isArray(assignee)
        ? assignee['name']
        : undefined;
    found.set(item.id, {
      group: 'overdue',
      at: (due + 1) * DAY_MS,
      who: typeof name === 'string' && name ? [name] : [],
      note: { kind: 'due', day: due },
    });
  }
  // Discussed: the comments in the range, per card.
  let commentCount = 0;
  const talk = new Map<string, { count: number; at: number; who: string[] }>();
  for (const c of comments) {
    if (c.at < since || !items.has(c.itemId)) continue;
    commentCount++;
    const t = talk.get(c.itemId) ?? { count: 0, at: 0, who: [] };
    t.count++;
    if (c.at >= t.at) {
      t.at = c.at;
      addWho(t.who, c.by);
    } else if (!t.who.includes(c.by)) t.who.push(c.by);
    talk.set(c.itemId, t);
  }
  for (const [itemId, t] of talk) {
    const held = found.get(itemId);
    if (held && RANK[held.group] <= RANK.discussed) continue;
    // A card in the Trash is listed under Other Changes, its comments still counted in the summary line.
    const trashed = isTrashed(items.get(itemId)!);
    if (held && trashed) continue;
    found.set(itemId, {
      group: trashed ? 'other' : 'discussed',
      at: t.at,
      who: t.who,
      note: { kind: 'comments', count: t.count },
    });
  }
  const byGroup = new Map<CatchUpGroupId, CatchUpRow[]>();
  for (const [itemId, f] of found) {
    const rows = byGroup.get(f.group) ?? [];
    rows.push({ itemId, at: f.at, who: f.who, note: f.note });
    byGroup.set(f.group, rows);
  }
  const groups: CatchUpGroup[] = [];
  for (const id of CATCH_UP_GROUPS) {
    const rows = byGroup.get(id);
    if (!rows?.length) continue;
    rows.sort((a, b) => b.at - a.at);
    groups.push({ id, rows });
  }
  const size = (id: CatchUpGroupId) => byGroup.get(id)?.length ?? 0;
  return {
    groups,
    counts: {
      finished: size('finished'),
      new: size('new'),
      back: size('back'),
      overdue: size('overdue'),
      comments: commentCount,
    },
    cards: found.size,
  };
}

/** The range's start for a Since choice. Last Visit with none yet reads the last 7 days (`first`); a last visit older
 *  than CATCH_UP_DAYS_MAX reads that far (`clamped`). Yesterday starts at the viewer's own midnight before today. */
export function catchUpSince(
  choice: CatchUpSinceChoice,
  lastVisit: number | null,
  now: number,
): { since: number; first: boolean; clamped: boolean } {
  const week = now - CATCH_UP_FIRST_DAYS * DAY_MS;
  if (choice === 'week') return { since: week, first: false, clamped: false };
  if (choice === 'yesterday') {
    const d = new Date(now);
    const start = new Date(d.getFullYear(), d.getMonth(), d.getDate() - 1).getTime();
    return { since: start, first: false, clamped: false };
  }
  if (lastVisit === null || !(lastVisit > 0) || lastVisit > now)
    return { since: week, first: lastVisit === null, clamped: false };
  const floor = now - CATCH_UP_DAYS_MAX * DAY_MS;
  return lastVisit < floor
    ? { since: floor, first: false, clamped: true }
    : { since: lastVisit, first: false, clamped: false };
}

const WEEKDAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

/** The range's start in words: "09:14" today ("09:14 AM" in the US), "yesterday", a weekday within the week, else "3 Dec" (with the year
 *  when it is not this one), in the person's own clock and date style as a card's dates read ("Dec 3" in the US). */
export function catchUpStartWords(since: number, now: number): string {
  const s = new Date(since);
  const days = todayNumber(new Date(now)) - todayNumber(s);
  if (days <= 0) return timeOfDayText(since);
  if (days === 1) return 'yesterday';
  if (days < 7) return WEEKDAYS[s.getDay()]!;
  const thisYear = s.getFullYear() === new Date(now).getFullYear();
  return dayLabel(dayKey(todayNumber(s)), thisYear ? 'short' : 'medium');
}

const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

/** The summary line's parts: "9 cards finished, 4 new, 3 moved back, 2 now overdue, 12 comments", parts at 0 left
 *  out; empty when everything is 0. */
export function catchUpCountWords(counts: CatchUpCounts): string {
  const parts: string[] = [];
  const cards = (n: number, rest: string) =>
    parts.length === 0 ? `${plural(n, 'card', 'cards')} ${rest}` : `${n} ${rest}`;
  if (counts.finished) parts.push(cards(counts.finished, 'finished'));
  if (counts.new)
    parts.push(
      parts.length === 0 ? plural(counts.new, 'new card', 'new cards') : `${counts.new} new`,
    );
  if (counts.back) parts.push(cards(counts.back, 'moved back'));
  if (counts.overdue) parts.push(cards(counts.overdue, 'now overdue'));
  if (counts.comments) parts.push(plural(counts.comments, 'comment', 'comments'));
  return parts.join(', ');
}

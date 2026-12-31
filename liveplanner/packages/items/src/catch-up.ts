// Catch Up (docs/specs/026-plan/catch-up.md; blueprint catch-up.md C1): what other people changed on a plan in a
// range, from the cards' own history entries, the threads' comments and the cards as they stand, each card listed once
// under the first group it belongs to. A card's group follows where it stands now, so a look it no longer needs is not
// asked for. Pure: the editor hands in what it read and holds.

import { isFlagged } from './board';
import { isArchived, isTrashed, type PlanBoardSetup } from './board-model';
import { doneColumnsOf } from './done-columns';
import { itemStatus, type Item } from './item';
import type { ItemHistoryChange, ItemHistoryTag } from './item-history';
import { dayKey, dayNumber, dayParts, todayNumber } from './plan-view-dates';
import { AUTOMATION_PERSON_ID } from './automation/types';
import { GITHUB_PERSON_ID } from './pull-request-state';
import { dayLabel } from './card-text';
import { timeOfDayText } from './date-time-fields';
import type { StatusPhase } from './plan-views';

const DAY_MS = 86_400_000;

/** The most days back a read covers: an older last visit reads this far (DEFAULTS D188). */
export const CATCH_UP_DAYS_MAX = 30;
/** A first visit's range, and Last 7 Days: today and the days before it, whole (D189). */
export const CATCH_UP_FIRST_DAYS = 7;
/** The most entries one read answers, newest first (D190). */
export const CATCH_UP_ENTRIES_MAX = 5_000;
/** How many cards the AI summary is told about (D191). */
export const CATCH_UP_SUMMARY_CARDS_MAX = 12;

/** A card's one kind is the first of these it qualifies for, as it stands now: what needs a look, then what is moving
 *  along. A card finished in the range and still done needs no look, so it is Finished. */
export const CATCH_UP_GROUPS = [
  'overdue',
  'back',
  'finished',
  'new',
  'discussed',
  'other',
] as const;
export type CatchUpGroupId = (typeof CATCH_UP_GROUPS)[number];
export const CATCH_UP_GROUP_LABELS: Readonly<Record<CatchUpGroupId, string>> = {
  overdue: 'Now Overdue',
  back: 'Moved Back or Flagged',
  finished: 'Finished',
  new: 'New',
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

/** Someone a row names: their name and colour, and an id only for who is drawn by a mark of their own (Automation,
 *  GitHub, an assigned AI assistant). */
export type CatchUpPerson = { name: string; color: string; id?: string };

/** One comment counted in the range, someone else's. */
export type CatchUpComment = { itemId: string; at: number; by: CatchUpPerson };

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
  // The newest change that put it in its group (an Overdue row's: the viewer's midnight after its due day).
  at: number;
  // Who made those changes, newest first, each once; an Overdue row's assignee.
  who: CatchUpPerson[];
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

export type CatchUp = {
  groups: CatchUpGroup[];
  counts: CatchUpCounts;
  cards: number;
  // Every comment counted, on the cards listed: the chart counts them by day.
  comments: CatchUpComment[];
};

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
  who: CatchUpPerson[];
  note: CatchUpNote;
};

const RANK = Object.fromEntries(CATCH_UP_GROUPS.map((id, i) => [id, i])) as Readonly<
  Record<CatchUpGroupId, number>
>;

// Each person once, the newest first.
const addWho = (who: CatchUpPerson[], person: CatchUpPerson) => {
  const at = who.findIndex((w) => w.name === person.name);
  if (at >= 0) who.splice(at, 1);
  who.unshift(person);
};

// Who an entry is by: a rule's and GitHub's changes carry the id their own marks are drawn by.
const entryBy = ({ by, tag }: CatchUpEntry): CatchUpPerson =>
  tag === 'github' || tag === 'automation_github'
    ? { ...by, id: GITHUB_PERSON_ID }
    : tag === 'automation' || tag === 'automation_ai'
      ? { ...by, id: AUTOMATION_PERSON_ID }
      : by;

/** One row per card commented on, newest first: how many comments, and who wrote them. */
export function discussedRows(comments: readonly CatchUpComment[]): CatchUpRow[] {
  const byCard = new Map<string, { row: CatchUpRow; count: number }>();
  for (const c of [...comments].sort((a, b) => a.at - b.at)) {
    const held = byCard.get(c.itemId);
    const count = (held?.count ?? 0) + 1;
    const who = held?.row.who ?? [];
    addWho(who, c.by);
    byCard.set(c.itemId, {
      count,
      row: { itemId: c.itemId, at: c.at, who, note: { kind: 'comments', count } },
    });
  }
  return [...byCard.values()].map((v) => v.row).sort((a, b) => b.at - a.at);
}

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

// The cards moved into Done in the range and still done: whatever needed a look on them before has been dealt with.
function finishedSince(
  sorted: readonly CatchUpEntry[],
  items: ReadonlyMap<string, Item>,
  order: CatchUpColumnOrder,
  since: number,
): ReadonlySet<string> {
  const out = new Set<string>();
  for (const { itemId, at, changes } of sorted) {
    const item = items.get(itemId);
    if (at < since || !item || !isDone(order, itemStatus(item))) continue;
    if (changes.some((c) => c.kind === 'moved' && classify(c, order).group === 'finished'))
      out.add(itemId);
  }
  return out;
}

// A change's group as its card stands now: a finish counts only while the card is still done, a move back only while
// the card is still behind where it was, a flag only while it is still flagged. Otherwise it is an Other Change.
function standing(
  change: ItemHistoryChange,
  item: Item,
  order: CatchUpColumnOrder,
  finished: boolean,
): { group: CatchUpGroupId; note: CatchUpNote } {
  const said = classify(change, order);
  // A card in the Trash is listed under Other Changes, whatever else happened to it in the range.
  if (isTrashed(item)) return { ...said, group: 'other' };
  const status = itemStatus(item);
  if (said.group === 'finished' && !isDone(order, status)) return { ...said, group: 'other' };
  if (said.group !== 'back') return said;
  const flag = change.kind === 'flagged';
  const holds =
    !finished &&
    (change.kind === 'moved' ? movedBack(order, change.from, status ?? null) : isFlagged(item));
  if (holds) return said;
  // A flag since cleared (by the reader, whose own entries are left out) is never said as a flag still up.
  return flag && !isFlagged(item)
    ? { group: 'other', note: { kind: 'changed', change: { kind: 'unflagged' } } }
    : { ...said, group: 'other' };
}

// Who an overdue card is assigned to, none when unassigned.
function assigneeOf(item: Item): CatchUpPerson[] {
  const a = item.fields['assignee'];
  if (!a || typeof a !== 'object' || Array.isArray(a)) return [];
  const { id, name, color } = a;
  if (typeof name !== 'string' || !name) return [];
  return [
    {
      name,
      color: typeof color === 'string' ? color : '',
      ...(typeof id === 'string' ? { id } : {}),
    },
  ];
}

/**
 * The range's catch up: `entries` (anyone's but the reader's, any order), `comments` (the same), the cards as they
 * stand, the boards' order, and the range `[since, now]`. Each card is listed once, under the first group of
 * CATCH_UP_GROUPS it qualifies for as it stands now; a card not among `items` (deleted for good) is left out. A card
 * in the Trash is listed under Other Changes.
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
  const note = (
    itemId: string,
    group: CatchUpGroupId,
    at: number,
    by: CatchUpPerson,
    n: CatchUpNote,
  ) => {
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
  const finished = finishedSince(sorted, items, order, since);
  for (const entry of sorted) {
    if (entry.at < since) continue;
    const item = items.get(entry.itemId);
    if (!item) continue;
    const by = entryBy(entry);
    for (const change of entry.changes) {
      const { group, note: n } = standing(change, item, order, finished.has(entry.itemId));
      note(entry.itemId, group, entry.at, by, n);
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
    const { year, month, date } = dayParts(due);
    found.set(item.id, {
      group: 'overdue',
      // Overdue from the viewer's own midnight after the day it was due.
      at: new Date(year, month, date + 1).getTime(),
      who: assigneeOf(item),
      note: { kind: 'due', day: due },
    });
  }
  // Discussed: the comments in the range, per card.
  const counted = comments.filter((c) => c.at >= since && items.has(c.itemId));
  for (const row of discussedRows(counted)) {
    const held = found.get(row.itemId);
    if (held && RANK[held.group] <= RANK.discussed) continue;
    // A card in the Trash is listed under Other Changes, its comments still counted.
    const trashed = isTrashed(items.get(row.itemId)!);
    if (held && trashed) continue;
    found.set(row.itemId, {
      group: trashed ? 'other' : 'discussed',
      at: row.at,
      who: row.who,
      note: row.note,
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
      comments: counted.length,
    },
    cards: found.size,
    comments: counted,
  };
}

/** The range's start for a Since choice. Last Visit with none yet reads the last 7 days (`first`); a last visit older
 *  than CATCH_UP_DAYS_MAX reads that far (`clamped`). Yesterday and the last 7 days start at the viewer's own midnight. */
export function catchUpSince(
  choice: CatchUpSinceChoice,
  lastVisit: number | null,
  now: number,
): { since: number; first: boolean; clamped: boolean } {
  const midnight = (daysAgo: number) => {
    const d = new Date(now);
    return new Date(d.getFullYear(), d.getMonth(), d.getDate() - daysAgo).getTime();
  };
  const week = midnight(CATCH_UP_FIRST_DAYS - 1);
  if (choice === 'week') return { since: week, first: false, clamped: false };
  if (choice === 'yesterday') return { since: midnight(1), first: false, clamped: false };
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

import { timeOfDayText } from './date-time-fields';
import { describe, expect, it } from 'vitest';
import { cpuBudgetMs, cpuMsOf } from '@liveworkspace/vitest-config/cpu-time';
import {
  CATCH_UP_DAYS_MAX,
  CATCH_UP_FIRST_DAYS,
  catchUpColumnOrder,
  catchUpOf,
  catchUpSince,
  catchUpStartWords,
  movedBack,
  type CatchUpComment,
  type CatchUpEntry,
} from './catch-up';
import { dayLabel } from './card-text';
import { AUTOMATION_PERSON_ID } from './automation/types';
import { GITHUB_PERSON_ID } from './pull-request-state';
import type { Item, ItemFields } from './item';
import type { ItemHistoryChange } from './item-history';
import type { PlanBoardSetup } from './board-model';
import { item } from './test-items';

// Catch Up's grouping (docs/specs/026-plan/catch-up.md "The kinds"): one row per card, under the first group it
// belongs to as it stands now: Now Overdue, Moved Back or Flagged, Finished, New, Discussed, Other.

const HOUR = 3_600_000;
const DAY = 24 * HOUR;
// A Thursday, 15:00 local.
const NOW = new Date(2026, 11, 17, 15, 0).getTime();
const SINCE = NOW - 2 * DAY;

const board = (statuses: string[], done: string[] = ['done']): PlanBoardSetup =>
  ({
    title: 'Board',
    columns: statuses.map((s) => ({ id: s, name: s, status: s, done: done.includes(s) })),
    swimlaneBy: 'none',
    cardFields: [],
    hideWriting: false,
  }) as unknown as PlanBoardSetup;

const ORDER = catchUpColumnOrder([board(['todo', 'doing', 'review', 'done'])]);

const by = (name: string) => ({ name, color: '#000' });
const map = (...items: Item[]) => new Map(items.map((i) => [i.id, i]));
const entry = (it: Item, at: number, changes: ItemHistoryChange[], name = 'Sam'): CatchUpEntry => ({
  itemId: it.id,
  at,
  by: { name, color: '#000' },
  changes,
});
const card = (fields: ItemFields) => item({ title: 'Card', ...fields });
const run = (
  items: Map<string, Item>,
  entries: CatchUpEntry[],
  comments: CatchUpComment[] = [],
  since = SINCE,
) => catchUpOf({ entries, comments, items, order: ORDER, since, now: NOW });
const groupOf = (r: ReturnType<typeof run>, id: string) =>
  r.groups.find((g) => g.rows.some((row) => row.itemId === id))?.id;

describe('catchUpColumnOrder and movedBack', () => {
  it('reads an earlier phase as back', () => {
    expect(movedBack(ORDER, 'done', 'doing')).toBe(true);
    expect(movedBack(ORDER, 'doing', 'todo')).toBe(true);
    expect(movedBack(ORDER, 'todo', 'doing')).toBe(false);
  });
  it('reads a column to the left in one phase as back, on the first board showing both', () => {
    expect(movedBack(ORDER, 'review', 'doing')).toBe(true);
    expect(movedBack(ORDER, 'doing', 'review')).toBe(false);
  });
  it('is never back for an unknown status, none, or no move', () => {
    expect(movedBack(ORDER, 'ghost', 'todo')).toBe(false);
    expect(movedBack(ORDER, null, 'todo')).toBe(false);
    expect(movedBack(ORDER, 'todo', 'todo')).toBe(false);
  });
  it('skips All Cards and Archive boards, and the first board decides a phase', () => {
    const order = catchUpColumnOrder([
      { ...board(['x']), allCards: true },
      board(['a', 'b']),
      board(['b', 'a', 'c'], ['c']),
    ]);
    expect(order.boards).toHaveLength(2);
    expect(order.phase.get('b')).toBe(1);
    expect(order.phase.get('c')).toBe(2);
    // a is Not Started and b In Progress (the first board decides), so b to a is back.
    expect(movedBack(order, 'b', 'a')).toBe(true);
  });
  it('compares columns in one phase only on a board holding both', () => {
    const order = catchUpColumnOrder([board(['t', 'x', 'y', 'd']), board(['t', 'z', 'd'])]);
    expect(movedBack(order, 'z', 'x')).toBe(false);
    expect(movedBack(order, 'y', 'x')).toBe(true);
  });
});

describe('catchUpOf groups', () => {
  it('puts a card finished and still done under Finished, and one moved back out under Other', () => {
    const a = card({ status: 'done' });
    const b = card({ status: 'doing' });
    const r = run(map(a, b), [
      entry(a, NOW - HOUR, [{ kind: 'moved', from: 'doing', to: 'done' }]),
      entry(b, NOW - 3 * HOUR, [{ kind: 'moved', from: 'doing', to: 'done' }]),
    ]);
    expect(groupOf(r, a.id)).toBe('finished');
    expect(groupOf(r, b.id)).toBe('other');
    expect(r.counts.finished).toBe(1);
  });

  it('orders the groups and lists each card once, under its first group', () => {
    const fin = card({ status: 'done' });
    const made = card({ status: 'todo' });
    const back = card({ status: 'doing' });
    const flagged = card({ status: 'todo', flagged: true });
    const late = card({
      status: 'doing',
      due: '2026-12-16',
      assignee: { id: 'x', name: 'Ali', color: '#111' },
    });
    const talked = card({ status: 'todo' });
    const edited = card({ status: 'todo' });
    const r = run(
      map(fin, made, back, flagged, late, talked, edited),
      [
        entry(fin, NOW - HOUR, [{ kind: 'created', status: 'todo' }]),
        entry(fin, NOW - 30 * 60_000, [{ kind: 'moved', from: 'todo', to: 'done' }]),
        entry(made, NOW - 2 * HOUR, [{ kind: 'created', status: 'todo' }]),
        entry(back, NOW - 4 * HOUR, [{ kind: 'moved', from: 'done', to: 'doing' }]),
        entry(flagged, NOW - 5 * HOUR, [{ kind: 'flagged' }]),
        entry(edited, NOW - 6 * HOUR, [{ kind: 'set', field: 'priority', value: 'High' }]),
      ],
      [
        { itemId: talked.id, at: NOW - HOUR, by: by('Kim') },
        { itemId: talked.id, at: NOW - 2 * HOUR, by: by('Lee') },
        { itemId: fin.id, at: NOW - HOUR, by: by('Kim') },
      ],
    );
    expect(r.groups.map((g) => g.id)).toEqual([
      'overdue',
      'back',
      'finished',
      'new',
      'discussed',
      'other',
    ]);
    expect(groupOf(r, fin.id)).toBe('finished');
    expect(groupOf(r, made.id)).toBe('new');
    expect(r.groups[1]!.rows.map((x) => x.itemId)).toEqual([back.id, flagged.id]);
    const overdue = r.groups[0]!.rows[0]!;
    expect(overdue).toMatchObject({
      itemId: late.id,
      who: [{ id: 'x', name: 'Ali', color: '#111' }],
      // Overdue from the viewer's own midnight after its due day.
      at: new Date(2026, 11, 17).getTime(),
      note: { kind: 'due' },
    });
    const discussed = r.groups[4]!.rows[0]!;
    expect(discussed).toMatchObject({
      who: [by('Kim'), by('Lee')],
      note: { kind: 'comments', count: 2 },
    });
    expect(r.groups[5]!.rows[0]!.note).toMatchObject({ kind: 'changed' });
    expect(r.counts).toEqual({ finished: 1, new: 1, back: 2, overdue: 1, comments: 3 });
    expect(r.cards).toBe(7);
  });

  it('notes the newest change of a group and every person once, newest first', () => {
    const a = card({ status: 'todo' });
    const r = run(map(a), [
      entry(a, NOW - 3 * HOUR, [{ kind: 'set', field: 'title', value: 'A' }], 'Sam'),
      entry(a, NOW - 2 * HOUR, [{ kind: 'set', field: 'priority', value: 'Low' }], 'Ali'),
      entry(a, NOW - HOUR, [{ kind: 'archived' }], 'Sam'),
    ]);
    const row = r.groups[0]!.rows[0]!;
    expect(row.who).toEqual([by('Sam'), by('Ali')]);
    expect(row.note).toEqual({ kind: 'changed', change: { kind: 'archived' } });
    expect(row.at).toBe(NOW - HOUR);
  });

  it('keeps a card in its higher group when a lower one comes later', () => {
    const a = card({ status: 'todo' });
    const r = run(map(a), [
      entry(a, NOW - 2 * HOUR, [{ kind: 'created', status: 'todo' }]),
      entry(a, NOW - HOUR, [{ kind: 'set', field: 'title', value: 'A' }], 'Ali'),
    ]);
    expect(r.groups[0]!.rows[0]).toMatchObject({ who: [by('Sam')], note: { kind: 'created' } });
  });

  it('lets a card that needs a look now win over moving along, whatever came later', () => {
    const flagged = card({ status: 'todo', flagged: true });
    const late = card({ status: 'doing', due: '2026-12-16' });
    const r = run(map(flagged, late), [
      entry(flagged, NOW - 4 * HOUR, [{ kind: 'flagged' }]),
      entry(flagged, NOW - HOUR, [{ kind: 'created', status: 'todo' }]),
      entry(late, NOW - HOUR, [{ kind: 'moved', from: 'review', to: 'doing' }]),
    ]);
    expect(groupOf(r, flagged.id)).toBe('back');
    expect(groupOf(r, late.id)).toBe('overdue');
    expect(r.cards).toBe(2);
  });

  it('reads a card moved back and finished since as Finished, on the day it was finished', () => {
    const a = card({ status: 'done' });
    const r = run(map(a), [
      entry(a, NOW - 30 * HOUR, [{ kind: 'moved', from: 'review', to: 'doing' }], 'Ali'),
      entry(a, NOW - HOUR, [{ kind: 'moved', from: 'doing', to: 'done' }]),
    ]);
    expect(groupOf(r, a.id)).toBe('finished');
    expect(r.groups[0]!.rows[0]).toMatchObject({ at: NOW - HOUR, who: [by('Sam')] });
    expect(r.counts.back).toBe(0);
  });

  it('reads a finished card as Finished even while it is still flagged', () => {
    const a = card({ status: 'done', flagged: true });
    const r = run(map(a), [
      entry(a, NOW - 2 * HOUR, [{ kind: 'flagged' }]),
      entry(a, NOW - HOUR, [{ kind: 'moved', from: 'doing', to: 'done' }]),
    ]);
    expect(groupOf(r, a.id)).toBe('finished');
  });

  it('counts a move back only while the card is still behind where it was', () => {
    const forward = card({ status: 'review' });
    const partly = card({ status: 'doing' });
    const r = run(map(forward, partly), [
      // Moved back, then forward again to where it was.
      entry(forward, NOW - 3 * HOUR, [{ kind: 'moved', from: 'review', to: 'doing' }]),
      entry(forward, NOW - HOUR, [{ kind: 'moved', from: 'doing', to: 'review' }]),
      // Two steps back, one forward: still behind Done.
      entry(partly, NOW - 4 * HOUR, [{ kind: 'moved', from: 'done', to: 'todo' }]),
      entry(partly, NOW - HOUR, [{ kind: 'moved', from: 'todo', to: 'doing' }]),
    ]);
    expect(groupOf(r, forward.id)).toBe('other');
    expect(groupOf(r, partly.id)).toBe('back');
    expect(r.groups[0]!.rows[0]!.at).toBe(NOW - 4 * HOUR);
    expect(r.counts.back).toBe(1);
  });

  it('counts a flag only while the card is still flagged, and never says a cleared one is up', () => {
    const cleared = card({ status: 'todo' });
    const made = card({ status: 'todo' });
    const r = run(map(cleared, made), [
      entry(cleared, NOW - 2 * HOUR, [{ kind: 'flagged' }]),
      entry(made, NOW - 3 * HOUR, [{ kind: 'created', status: 'todo' }]),
      entry(made, NOW - HOUR, [{ kind: 'flagged' }]),
    ]);
    expect(groupOf(r, cleared.id)).toBe('other');
    expect(r.groups.find((g) => g.id === 'other')!.rows[0]!.note).toEqual({
      kind: 'changed',
      change: { kind: 'unflagged' },
    });
    expect(groupOf(r, made.id)).toBe('new');
    expect(r.counts.back).toBe(0);
  });

  it('counts overdue only while the card is still overdue and not done', () => {
    const finished = card({ status: 'done', due: '2026-12-16' });
    const redated = card({ status: 'doing', due: '2026-12-20' });
    const r = run(map(finished, redated), [
      entry(finished, NOW - HOUR, [{ kind: 'moved', from: 'doing', to: 'done' }]),
      entry(redated, NOW - HOUR, [{ kind: 'set', field: 'due', value: '2026-12-20' }]),
    ]);
    expect(groupOf(r, finished.id)).toBe('finished');
    expect(groupOf(r, redated.id)).toBe('other');
    expect(r.counts.overdue).toBe(0);
  });

  it('carries the marks of Automation and GitHub, and an overdue card with no usable assignee names nobody', () => {
    const a = card({ status: 'todo' });
    const b = card({ status: 'todo' });
    const c = card({ status: 'todo', due: '2026-12-16', assignee: { id: 'x', name: '' } });
    const d = card({ status: 'todo', due: '2026-12-16', assignee: { name: 'Bo' } });
    const set: ItemHistoryChange[] = [{ kind: 'set', field: 'priority', value: 'High' }];
    const r = run(map(a, b, c, d), [
      { ...entry(a, NOW - HOUR, set), tag: 'automation' },
      { ...entry(b, NOW - HOUR, set), tag: 'automation_github' },
    ]);
    const who = (id: string) => r.groups.flatMap((g) => g.rows).find((x) => x.itemId === id)!.who;
    expect(who(a.id)[0]).toMatchObject({ name: 'Sam', id: AUTOMATION_PERSON_ID });
    expect(who(b.id)[0]).toMatchObject({ name: 'Sam', id: GITHUB_PERSON_ID });
    expect(who(c.id)).toEqual([]);
    expect(who(d.id)).toEqual([{ name: 'Bo', color: '' }]);
  });

  it('notes a creation with no status, and a forward move under Other', () => {
    const a = card({ status: 'todo' });
    const b = card({ status: 'review' });
    const r = run(map(a, b), [
      entry(a, NOW - HOUR, [{ kind: 'created' }]),
      entry(b, NOW - HOUR, [{ kind: 'moved', from: 'doing', to: 'review' }]),
    ]);
    expect(r.groups[0]!.rows[0]!.note).toEqual({ kind: 'created' });
    expect(groupOf(r, b.id)).toBe('other');
  });

  it('lists a card in the Trash under Other Changes, whatever else it went through', () => {
    const made = card({ status: 'trash' });
    const flagged = card({ status: 'trash' });
    const talked = card({ status: 'trash' });
    const r = run(
      map(made, flagged, talked),
      [
        entry(made, NOW - 2 * HOUR, [{ kind: 'created', status: 'todo' }]),
        entry(made, NOW - HOUR, [{ kind: 'trashed' }], 'Ali'),
        entry(flagged, NOW - HOUR, [{ kind: 'flagged' }]),
      ],
      [{ itemId: talked.id, at: NOW - HOUR, by: by('Kim') }],
    );
    expect(r.groups.map((g) => g.id)).toEqual(['other']);
    expect(groupOf(r, made.id)).toBe('other');
    expect(r.groups[0]!.rows.find((x) => x.itemId === made.id)!.note).toEqual({
      kind: 'changed',
      change: { kind: 'trashed' },
    });
    expect(groupOf(r, flagged.id)).toBe('other');
    expect(groupOf(r, talked.id)).toBe('other');
    expect(r.counts).toEqual({ finished: 0, new: 0, back: 0, overdue: 0, comments: 1 });
  });

  it('leaves out entries and comments before the range and cards deleted for good', () => {
    const a = card({ status: 'todo' });
    const gone = card({ status: 'todo' });
    const r = run(
      map(a),
      [entry(a, SINCE - 1, [{ kind: 'created' }]), entry(gone, NOW - HOUR, [{ kind: 'created' }])],
      [
        { itemId: a.id, at: SINCE - 1, by: by('Kim') },
        { itemId: gone.id, at: NOW, by: by('Kim') },
      ],
    );
    expect(r.groups).toEqual([]);
    expect(r.counts.comments).toBe(0);
    expect(r.cards).toBe(0);
  });

  it('reads Now Overdue only for a due day in the range, before today, on a live card not done', () => {
    const inRange = card({ status: 'todo', due: '2026-12-15' });
    const today = card({ status: 'todo', due: '2026-12-17' });
    const before = card({ status: 'todo', due: '2026-12-14' });
    const done = card({ status: 'done', due: '2026-12-16' });
    const archived = card({ status: 'todo', due: '2026-12-16', archived: true });
    const trashed = card({ status: 'trash', due: '2026-12-16' });
    const noDue = card({ status: 'todo' });
    const r = run(map(inRange, today, before, done, archived, trashed, noDue), []);
    expect(r.groups).toHaveLength(1);
    expect(r.groups[0]!.rows.map((x) => x.itemId)).toEqual([inRange.id]);
    expect(r.groups[0]!.rows[0]!.who).toEqual([]);
  });

  it('reads an overdue card that was also discussed, or made in the range, as overdue', () => {
    const a = card({ status: 'todo', due: '2026-12-16' });
    const b = card({ status: 'todo', due: '2026-12-16' });
    const r = run(
      map(a, b),
      [entry(b, NOW - HOUR, [{ kind: 'created' }])],
      [{ itemId: a.id, at: NOW - HOUR, by: by('Kim') }],
    );
    expect(groupOf(r, a.id)).toBe('overdue');
    expect(groupOf(r, b.id)).toBe('overdue');
    expect(r.counts.comments).toBe(1);
  });

  it('keeps the newest commenter first however the comments are ordered', () => {
    const a = card({ status: 'todo' });
    const r = run(
      map(a),
      [],
      [
        { itemId: a.id, at: NOW - HOUR, by: by('Kim') },
        { itemId: a.id, at: NOW - 3 * HOUR, by: by('Lee') },
        { itemId: a.id, at: NOW - 2 * HOUR, by: by('Kim') },
      ],
    );
    expect(r.groups[0]!.rows[0]).toMatchObject({ at: NOW - HOUR, who: [by('Kim'), by('Lee')] });
  });

  it('works through 2,000 cards and 5,000 entries well inside a frame budget', () => {
    const items: Item[] = [];
    for (let i = 0; i < 2_000; i++)
      items.push(card({ status: i % 3 === 0 ? 'done' : 'doing', due: '2026-12-16' }));
    const m = map(...items);
    const entries: CatchUpEntry[] = [];
    for (let i = 0; i < 5_000; i++) {
      const it = items[i % items.length]!;
      entries.push(
        entry(it, NOW - (i % 40) * HOUR, [
          i % 2
            ? { kind: 'moved', from: 'doing', to: 'done' }
            : { kind: 'set', field: 'title', value: 'x' },
        ]),
      );
    }
    const comments: CatchUpComment[] = items.map((it, i) => ({
      itemId: it.id,
      at: NOW - i,
      by: by('Kim'),
    }));
    const ms = cpuMsOf(() =>
      catchUpOf({ entries, comments, items: m, order: ORDER, since: NOW - 7 * DAY, now: NOW }),
    );
    expect(ms).toBeLessThan(cpuBudgetMs(50));
  });
});

describe('catchUpSince', () => {
  it('reads Last Visit from the last visit', () => {
    expect(catchUpSince('last-visit', NOW - HOUR, NOW)).toEqual({
      since: NOW - HOUR,
      first: false,
      clamped: false,
    });
  });
  it('reads a first visit as the last 7 days', () => {
    expect(catchUpSince('last-visit', null, NOW)).toEqual({
      since: new Date(2026, 11, 17 - CATCH_UP_FIRST_DAYS + 1).getTime(),
      first: true,
      clamped: false,
    });
  });
  it('clamps an old last visit to 30 days', () => {
    expect(catchUpSince('last-visit', NOW - 90 * DAY, NOW)).toEqual({
      since: NOW - CATCH_UP_DAYS_MAX * DAY,
      first: false,
      clamped: true,
    });
  });
  it('reads a last visit in the future as the week, not a first visit', () => {
    expect(catchUpSince('last-visit', NOW + DAY, NOW)).toMatchObject({ first: false });
  });
  it('starts Yesterday at the local midnight before today, and Last 7 Days six before today, whole', () => {
    expect(catchUpSince('yesterday', null, NOW).since).toBe(new Date(2026, 11, 16).getTime());
    expect(catchUpSince('week', null, NOW).since).toBe(new Date(2026, 11, 11).getTime());
  });
});

describe('the summary words', () => {
  it('names the start as a time today, yesterday, a weekday, else a date', () => {
    expect(catchUpStartWords(new Date(2026, 11, 17, 9, 4).getTime(), NOW)).toBe(
      timeOfDayText(new Date(2026, 11, 17, 9, 4).getTime()),
    );
    expect(catchUpStartWords(NOW - DAY, NOW)).toBe('yesterday');
    expect(catchUpStartWords(NOW - 2 * DAY, NOW)).toBe('Tuesday');
    expect(catchUpStartWords(new Date(2026, 11, 3).getTime(), NOW)).toBe(dayLabel('2026-12-03'));
    expect(catchUpStartWords(new Date(2025, 11, 3).getTime(), NOW)).toBe(
      dayLabel('2025-12-03', 'medium'),
    );
  });
});

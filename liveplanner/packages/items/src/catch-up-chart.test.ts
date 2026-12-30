import { describe, expect, it } from 'vitest';
import { cpuBudgetMs, cpuMsOf } from '@liveworkspace/vitest-config/cpu-time';
import { catchUpColumnOrder, catchUpOf, type CatchUpComment, type CatchUpEntry } from './catch-up';
import {
  CATCH_UP_BLOCK_ROWS_MAX,
  CATCH_UP_BLOCK_ROWS_MAX_PHONE,
  CATCH_UP_HOUR_COLUMNS_MAX,
  catchUpBlocksShown,
  catchUpColumns,
  catchUpKindRows,
  catchUpSpans,
} from './catch-up-chart';
import type { Item, ItemFields } from './item';
import type { ItemHistoryChange } from './item-history';
import type { PlanBoardSetup } from './board-model';
import { item } from './test-items';

// Catch Up's chart (docs/specs/026-plan/catch-up.md "The chart"): the range cut into days or hours in the viewer's own
// time, each card one block on the day its kind comes from, every comment found on its own day.

const HOUR = 3_600_000;
const at = (day: number, hour = 12, minute = 0) => new Date(2026, 11, day, hour, minute).getTime();
// Thursday 17 December 2026, 15:20 local.
const NOW = at(17, 15, 20);
const ORDER = catchUpColumnOrder([
  {
    columns: ['todo', 'doing', 'done'].map((s) => ({
      id: s,
      name: s,
      status: s,
      done: s === 'done',
    })),
  } as unknown as PlanBoardSetup,
]);
const card = (fields: ItemFields) => item({ title: 'Card', ...fields });
const entry = (it: Item, when: number, ...changes: ItemHistoryChange[]): CatchUpEntry => ({
  itemId: it.id,
  at: when,
  by: { name: 'Sam', color: '#000' },
  changes,
});
const said = (it: Item, when: number): CatchUpComment => ({
  itemId: it.id,
  at: when,
  by: { name: 'Kim', color: '#111' },
});
const picture = (
  items: Item[],
  entries: CatchUpEntry[],
  comments: CatchUpComment[] = [],
  since = at(14, 9),
) => {
  const catchUp = catchUpOf({
    entries,
    comments,
    items: new Map(items.map((i) => [i.id, i])),
    order: ORDER,
    since,
    now: NOW,
  });
  return { catchUp, columns: catchUpColumns(catchUp, since, NOW) };
};
const FINISH: ItemHistoryChange = { kind: 'moved', from: 'doing', to: 'done' };

describe('catchUpSpans', () => {
  it('cuts a range into the viewer’s own days, the first and today included', () => {
    const spans = catchUpSpans(at(14, 9), NOW);
    expect(spans.map((s) => new Date(s.start).getDate())).toEqual([14, 15, 16, 17]);
    expect(spans.map((s) => s.last)).toEqual([false, false, false, true]);
    expect(spans[0]).toMatchObject({ unit: 'day', start: at(14, 0), end: at(15, 0) });
  });

  it('draws Last 7 Days as seven columns and 30 days as one each', () => {
    expect(catchUpSpans(at(11, 0), NOW)).toHaveLength(7);
    expect(catchUpSpans(NOW - 30 * 24 * HOUR, NOW)).toHaveLength(31);
  });

  it('cuts under a day into hours, ending with this one', () => {
    const spans = catchUpSpans(at(17, 11, 14), NOW);
    expect(spans.map((s) => s.start)).toEqual([11, 12, 13, 14, 15].map((h) => at(17, h)));
    expect(spans.at(-1)).toMatchObject({ unit: 'hour', end: at(17, 16), last: true });
    expect(catchUpSpans(NOW, NOW)).toHaveLength(1);
  });

  it('covers more hours a column past seven, over midnight, never leaving a gap', () => {
    for (let back = 0; back < 24; back++) {
      const since = NOW - back * HOUR;
      const spans = catchUpSpans(since, NOW);
      expect(spans.length).toBeLessThanOrEqual(CATCH_UP_HOUR_COLUMNS_MAX);
      expect(spans[0]!.start).toBeLessThanOrEqual(since);
      expect(since - spans[0]!.start).toBeLessThan(HOUR);
      spans.slice(1).forEach((s, i) => expect(s.start).toBe(spans[i]!.end));
      expect(spans.at(-1)!.end).toBeGreaterThan(NOW);
    }
    // Eight hours: two to a column.
    expect(catchUpSpans(at(17, 8), NOW).map((s) => new Date(s.start).getHours())).toEqual([
      8, 10, 12, 14,
    ]);
  });
});

describe('a phone', () => {
  it('caps its columns lower', () => {
    expect(catchUpBlocksShown(17, 1, CATCH_UP_BLOCK_ROWS_MAX_PHONE)).toEqual({
      shown: 6,
      more: 11,
      rows: 7,
    });
  });
});

describe('catchUpColumns', () => {
  it('stacks what is moving along above the line and what needs a look below it, nearest first', () => {
    const fin = card({ status: 'done' });
    const made = card({ status: 'todo' });
    const edited = card({ status: 'todo' });
    const back = card({ status: 'todo' });
    const late = card({ status: 'doing', due: '2026-12-16' });
    const { columns } = picture(
      [edited, made, fin, late, back],
      [
        entry(edited, at(17, 14), { kind: 'archived' }),
        entry(made, at(17, 13), { kind: 'created' }),
        entry(fin, at(17, 10), FINISH),
        entry(back, at(17, 9), { kind: 'moved', from: 'doing', to: 'todo' }),
      ],
    );
    const today = columns.at(-1)!;
    expect(today.above.map((r) => r.kind)).toEqual(['finished', 'new', 'other']);
    // Due on the 16th, so overdue from today.
    expect(today.below.map((r) => r.kind)).toEqual(['back', 'overdue']);
    expect(today.rows.map((r) => r.kind)).toEqual(['overdue', 'back', 'finished', 'new', 'other']);
    expect(columns.slice(0, 3).every((c) => c.rows.length === 0)).toBe(true);
  });

  it('draws a card that changed on several days once, on the day its kind comes from', () => {
    const c = card({ status: 'done' });
    const { columns } = picture(
      [c],
      [
        entry(c, at(15), { kind: 'moved', from: 'doing', to: 'todo' }),
        entry(c, at(16), FINISH),
        entry(c, at(17), { kind: 'set', field: 'title', value: 'x' }),
      ],
    );
    // Finished since it moved back, so it is above the line on the day it was finished, and nowhere else.
    expect(columns.map((x) => x.above.length)).toEqual([0, 0, 1, 0]);
    expect(columns.every((x) => x.below.length === 0)).toBe(true);
  });

  it('counts comments on their own day and lists their cards there, once each', () => {
    const fin = card({ status: 'done' });
    const talked = card({ status: 'todo' });
    const { columns, catchUp } = picture(
      [fin, talked],
      [entry(fin, at(16), FINISH)],
      [
        said(fin, at(16)),
        said(fin, at(17)),
        said(talked, at(17, 9)),
        said(talked, at(17, 10)),
        said(talked, at(14, 10)),
      ],
    );
    expect(columns.map((c) => c.comments)).toEqual([1, 0, 1, 3]);
    expect(columns[2]!.rows.map((r) => r.kind)).toEqual(['finished']);
    expect(columns[3]!.rows.map((r) => [r.itemId, r.kind, r.note])).toEqual([
      [fin.id, 'discussed', { kind: 'comments', count: 1 }],
      [talked.id, 'discussed', { kind: 'comments', count: 2 }],
    ]);
    // Pressing Comments lists every card commented on, whatever its kind.
    expect(catchUpKindRows(catchUp, 'discussed').map((r) => r.itemId)).toEqual([fin.id, talked.id]);
    expect(catchUpKindRows(catchUp, 'finished').map((r) => r.itemId)).toEqual([fin.id]);
    expect(catchUpKindRows(catchUp, 'overdue')).toEqual([]);
  });

  it('puts a change stamped past now in the last column', () => {
    const c = card({ status: 'done' });
    const { columns } = picture([c], [entry(c, NOW + 48 * HOUR, FINISH)]);
    expect(columns.at(-1)!.above).toHaveLength(1);
  });

  it('puts 500 changes on their days well inside a frame, with every card reachable', () => {
    const items = Array.from({ length: 2_000 }, () => card({ status: 'done' }));
    const entries = items.slice(0, 500).map((it, i) => entry(it, NOW - (i % 70) * HOUR, FINISH));
    const comments = items.slice(0, 500).map((it, i) => said(it, NOW - (i % 70) * HOUR));
    const { catchUp, columns } = picture(items, entries, comments);
    const listed = new Set(columns.flatMap((c) => c.rows.map((r) => r.itemId)));
    expect(listed.size).toBe(500);
    expect(columns.reduce((n, c) => n + c.above.length, 0)).toBe(500);
    const ms = cpuMsOf(() => catchUpColumns(catchUp, at(14, 9), NOW));
    expect(ms).toBeLessThan(cpuBudgetMs(20));
  });
});

describe('catchUpBlocksShown', () => {
  it('caps a side at eight rows, then counts the rest', () => {
    expect(catchUpBlocksShown(0, 1)).toEqual({ shown: 0, more: 0, rows: 0 });
    expect(catchUpBlocksShown(8, 1)).toEqual({ shown: 8, more: 0, rows: 8 });
    expect(catchUpBlocksShown(42, 1)).toEqual({ shown: 8, more: 34, rows: 9 });
    expect(catchUpBlocksShown(3, 2)).toEqual({ shown: 3, more: 0, rows: 2 });
    expect(catchUpBlocksShown(50, 2)).toEqual({
      shown: CATCH_UP_BLOCK_ROWS_MAX * 2,
      more: 34,
      rows: 9,
    });
  });
});

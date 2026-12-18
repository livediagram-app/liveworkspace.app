// Back-links across plans (docs/specs/026-plan/item-types.md "Back-links"): a burst of writes to linking cards tells
// each linked plan once what was added and removed; a card in the Trash keeps its links, one deleted for good drops
// them; a plan that could not be told is told again on the card's next write; a plan with no cross-plan field pays
// for nothing after its first look.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ITEM_TYPES, TRASH_STATUS } from '@liveplanner/items';
import { sqliteD1, type SqliteD1 } from '../test-sqlite-d1';
import { backLinksOf, CrossPlanLinks, recordBackLinks, type TellLinked } from './cross-plan-links';
import { setPlanItemTypes } from './plan-content';

let sql: SqliteD1;
const TASK = ITEM_TYPES.find((t) => t.id === 'task')!;
const FIXES = {
  id: 'f-fixes',
  label: 'Fixes',
  kind: 'card' as const,
  linkType: 'work-item',
  linkPlan: 'p2',
  multiple: true,
};

beforeEach(async () => {
  vi.useFakeTimers();
  sql = sqliteD1();
  sql.sql.exec(`INSERT INTO test_plans (id, owner_id, name, shareable, saved_at, created_at)
                VALUES ('p1', 'owner', 'Feedback', 1, 1, 1)`);
});
afterEach(() => vi.useRealTimers());

const withField = () =>
  setPlanItemTypes(sql.env, 'p1', {
    version: 1,
    types: [
      { ...TASK, fields: [...TASK.fields, FIXES.id], custom: [...(TASK.custom ?? []), FIXES] },
    ],
  });

const card = (id: string, links: string[], status = 'todo') => ({
  id,
  type: 'task',
  fields: { title: id, status, [FIXES.id]: links },
});
const items = (upserts: unknown[], removed: string[] = []) => ({
  kind: 'items',
  upserts,
  removed,
  rev: 1,
});

function links(tell: TellLinked) {
  return new CrossPlanLinks(
    () => sql.env,
    () => 'p1',
    () => tell,
  );
}

describe('cross-plan back-links', () => {
  it('tells each linked plan once a burst, what was added and removed', async () => {
    await withField();
    const tell = vi.fn<TellLinked>(async () => {});
    const store = links(tell);
    store.changed(items([card('a', ['w1'])]));
    store.changed(items([card('a', ['w1', 'w2']), card('b', ['w1'])]));
    await vi.runAllTimersAsync();
    expect(tell).toHaveBeenCalledTimes(1);
    expect(tell).toHaveBeenCalledWith(
      'p2',
      'p1',
      [
        { target: 'w1', item: 'a', field: FIXES.id },
        { target: 'w2', item: 'a', field: FIXES.id },
        { target: 'w1', item: 'b', field: FIXES.id },
      ],
      [],
    );
    tell.mockClear();
    // One link dropped; a card in the Trash keeps its own.
    store.changed(items([card('a', ['w2']), card('b', ['w1'], TRASH_STATUS)]));
    await vi.runAllTimersAsync();
    expect(tell).toHaveBeenCalledWith(
      'p2',
      'p1',
      [],
      [{ target: 'w1', item: 'a', field: FIXES.id }],
    );
    tell.mockClear();
    // A card deleted for good drops every link.
    store.changed(items([], ['b']));
    await vi.runAllTimersAsync();
    expect(tell).toHaveBeenCalledWith(
      'p2',
      'p1',
      [],
      [{ target: 'w1', item: 'b', field: FIXES.id }],
    );
  });

  it('tells again on the next write when a plan could not be told', async () => {
    await withField();
    const tell = vi.fn<TellLinked>(async () => {
      throw new Error('down');
    });
    const store = links(tell);
    store.changed(items([card('a', ['w1'])]));
    await vi.runAllTimersAsync();
    tell.mockImplementation(async () => {});
    store.changed(items([card('a', ['w1'])]));
    await vi.runAllTimersAsync();
    expect(tell).toHaveBeenLastCalledWith(
      'p2',
      'p1',
      [{ target: 'w1', item: 'a', field: FIXES.id }],
      [],
    );
  });

  it('costs nothing once a plan with no cross-plan field is seen, until its card types change', async () => {
    const tell = vi.fn<TellLinked>(async () => {});
    const store = links(tell);
    const read = vi.spyOn(sql.env.PLAN_DB, 'prepare');
    store.changed(items([card('a', ['w1'])]));
    await vi.runAllTimersAsync();
    const after = read.mock.calls.length;
    store.changed(items([card('a', ['w1'])]));
    await vi.runAllTimersAsync();
    expect(read.mock.calls.length).toBe(after);
    expect(tell).not.toHaveBeenCalled();
    // The catalogue changes: the next write is read again.
    await withField();
    store.changed({ kind: 'item-types' });
    store.changed(items([card('a', ['w1'])]));
    await vi.runAllTimersAsync();
    expect(tell).toHaveBeenCalledTimes(1);
  });

  it('ignores anything but items ops, and a room with no plan', async () => {
    const tell = vi.fn<TellLinked>(async () => {});
    const none = new CrossPlanLinks(
      () => sql.env,
      () => null,
      () => tell,
    );
    none.changed({ kind: 'tabs' });
    none.changed(items([card('a', ['w1'])]));
    await vi.runAllTimersAsync();
    expect(tell).not.toHaveBeenCalled();
  });
});

describe('the linked plan’s record', () => {
  it('keeps each back-link once, removes it, and lists at most the cap', async () => {
    await recordBackLinks(sql.env, 'p1', [{ target: 'w1', item: 'a', field: 'f' }], []);
    await recordBackLinks(sql.env, 'p1', [{ target: 'w1', item: 'a', field: 'f' }], []);
    await recordBackLinks(sql.env, 'p3', [{ target: 'w1', item: 'z', field: 'g' }], []);
    expect(await backLinksOf(sql.env, 'w1', 10)).toEqual([
      { plan: 'p1', item: 'a', field: 'f' },
      { plan: 'p3', item: 'z', field: 'g' },
    ]);
    expect(await backLinksOf(sql.env, 'w1', 1)).toHaveLength(1);
    await recordBackLinks(sql.env, 'p1', [], [{ target: 'w1', item: 'a', field: 'f' }]);
    expect(await backLinksOf(sql.env, 'w1', 10)).toEqual([{ plan: 'p3', item: 'z', field: 'g' }]);
  });
});

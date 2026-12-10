import { describe, expect, it } from 'vitest';
import type { Item, ItemTypeDef } from '@liveplanner/items';
import {
  changedGroups,
  fullestStage,
  nextStageHint,
  orList,
  orderWords,
  queuePoints,
  saveLine,
  settingsLine,
  stageChanged,
  startLine,
} from './setup-words';
import { toggled, withTarget, withTimebox } from './setup-edits';

// docs/specs/026-plan/session-tabs.md "Making one": what the set-up dialog marks and says.
const type = (id: string, statuses: string[], fields = ['title', 'status']): ItemTypeDef => ({
  id,
  label: id[0]!.toUpperCase() + id.slice(1),
  newTitle: `New ${id}`,
  glyph: 'task',
  color: '#7c3aed',
  fields,
  statuses,
});
const card = (fields: Record<string, unknown>) =>
  ({ id: 'x', type: 't', fields }) as unknown as Item;

describe('changedGroups', () => {
  const was = { typeIds: ['a', 'b'], statuses: ['s1'], targets: { a: 'x', b: 'y' } };
  it('names only the groups whose picks differ, whatever order they were picked in', () => {
    expect([
      ...changedGroups(was, { ...was, typeIds: ['b', 'a'], targets: { b: 'y', a: 'x' } }),
    ]).toEqual([]);
    expect([...changedGroups(was, { ...was, statuses: ['s1', 's2'] })]).toEqual(['cards']);
    expect([...changedGroups(was, { ...was, since: 5 })]).toEqual(['cards']);
    expect([
      ...changedGroups(was, { ...was, sortBy: [{ field: 'priority', dir: 'desc' }] }),
    ]).toEqual(['order']);
    expect([...changedGroups(was, { ...was, personOrder: 'shuffled' })]).toEqual(['order']);
    expect([...changedGroups(was, { ...was, closeTargets: { a: 'z' } })]).toEqual(['outcomes']);
    expect([...changedGroups(was, { ...was, presenter: 'none' })]).toEqual(['outcomes']);
    expect([...changedGroups(was, { ...was, capacity: 30, timeboxMs: 60_000 })]).toEqual([
      'limits',
    ]);
    expect(stageChanged(was, { ...was, statuses: [] }, 's1')).toBe(true);
    expect(stageChanged(was, was, 's1')).toBe(false);
  });
});

describe('fullestStage', () => {
  it('offers the unticked stage holding the most cards, the earlier on a tie, none when all are empty', () => {
    const counts = new Map([
      ['a', 3],
      ['b', 5],
      ['c', 5],
    ]);
    expect(fullestStage(['a', 'b', 'c'], [], counts)).toEqual({ stage: 'b', count: 5 });
    expect(fullestStage(['a', 'b', 'c'], ['b'], counts)).toEqual({ stage: 'c', count: 5 });
    expect(fullestStage(['d'], [], counts)).toBeNull();
  });
});

describe('nextStageHint', () => {
  const sprint = type('story', ['todo', 'doing', 'done', 'backlog', 'ready']);
  const names = new Map([
    ['todo', 'To Do'],
    ['doing', 'Doing'],
    ['done', 'Done'],
    ['backlog', 'Backlog'],
    ['ready', 'Ready'],
  ]);
  const hint = (ticked: string[], closing = false) =>
    nextStageHint({
      type: sprint,
      ticked,
      types: [sprint],
      planStatuses: [...names.keys()],
      info: { names },
      closing,
    });
  it('names the stage every ticked stage leads to, else none', () => {
    // Ready wraps round to To Do.
    expect(hint(['ready'])).toBe('todo');
    expect(hint(['todo'])).toBe('doing');
    // Two ticked stages leading to different ones.
    expect(hint(['todo', 'ready'])).toBeNull();
    // None of the type's stages ticked.
    expect(hint(['elsewhere'])).toBeNull();
  });
});

describe('the dialog’s words', () => {
  it('counts points apart from cards with no estimate', () => {
    expect(queuePoints([card({ estimate: 3 }), card({ estimate: 5 }), card({})])).toEqual({
      points: 8,
      unestimated: 1,
    });
  });

  it('says the order, a list, and each footer line', () => {
    const t = [type('task', ['a'], ['title', 'status', 'priority'])];
    expect(orderWords(undefined, t)).toBe('Board Order');
    expect(
      orderWords(
        [
          { field: 'priority', dir: 'desc' },
          { field: 'createdAt', dir: 'asc' },
        ],
        t,
      ),
    ).toBe('Priority, Highest First, then Created At, Earliest First');
    expect(orList(['A'])).toBe('A');
    expect(orList(['A', 'B', 'C'])).toBe('A, B or C');
    const base = {
      ready: true,
      hasTypes: true,
      toGo: 3,
      firstRef: 'WI-1',
      kindLabel: 'Refinement',
      renames: false,
      capped: false,
    };
    expect(startLine({ ...base, hasTypes: false })).toBe('Nothing to queue yet');
    expect(startLine({ ...base, ready: false })).toBe('No cards queued');
    expect(startLine({ ...base, toGo: 0, firstRef: null })).toBe('No cards match yet.');
    expect(startLine({ ...base, renames: true })).toBe(
      'Names the tab Refinement and starts on WI-1.',
    );
    expect(startLine({ ...base, capped: true })).toBe('Starts on WI-1. Queues the first 500.');
    expect(
      startLine({ ...base, toGo: 9, people: { count: 5, unassigned: true, minutes: 2 } }),
    ).toBe('5 people, 9 cards, about 10 min. Unassigned speaks last.');
    expect(
      startLine({ ...base, toGo: 1, people: { count: 1, unassigned: false, minutes: 0 } }),
    ).toBe('1 person, 1 card.');
    expect(saveLine(0, 4)).toBe('No changes yet.');
    expect(saveLine(1, 1)).toBe('1 change. Saving sorts the 1 card still to go afresh.');
    expect(settingsLine('Bug Triage', 5, 11)).toBe(
      'Bug Triage · 5 of 11 decided. Decided cards keep their outcome.',
    );
  });

  it('edits drop a value back at its default', () => {
    expect(toggled(['a'], 'a')).toEqual([]);
    expect(toggled(['a'], 'b')).toEqual(['a', 'b']);
    expect(withTarget({ typeIds: [], statuses: [], targets: { a: 'x' } }, 'a', '')).toEqual({
      typeIds: [],
      statuses: [],
    });
    expect(withTimebox({ typeIds: [], statuses: [] }, 0)).toEqual({ typeIds: [], statuses: [] });
  });
});

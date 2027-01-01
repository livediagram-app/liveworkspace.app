import { describe, expect, it } from 'vitest';
import { actionsIn, actionsOf, agreedIn, isOverdue, sourceWord, withActions } from './actions';
import type { Action, PersonRecord } from './records';

const action = (id: string, over: Partial<Action> = {}): Action => ({
  id,
  text: id,
  due: null,
  doneOn: null,
  assignee: null,
  ...over,
});
const catchup = (id: string, date: string, actions: Action[], draft = false) => ({
  id,
  record: {
    kind: 'catchup',
    date,
    time: null,
    minutes: null,
    draft,
    sentiment: null,
    headline: '',
    parts: [],
    themes: [],
    actions,
  } satisfies PersonRecord,
});

describe('the action list', () => {
  it('holds every action with the record it came from, soonest due first and undated last', () => {
    const rows = [
      catchup('c2', '2026-12-17', [action('late', { due: '2027-01-12' }), action('none')]),
      { id: 'm', record: { kind: 'comment', date: '2026-12-01', text: 'x' } as PersonRecord },
      catchup('c1', '2026-12-03', [action('soon', { due: '2026-12-22' })]),
    ];
    expect(actionsOf(rows)).toEqual([
      { recordId: 'c1', from: '2026-12-03', action: action('soon', { due: '2026-12-22' }) },
      { recordId: 'c2', from: '2026-12-17', action: action('late', { due: '2027-01-12' }) },
      { recordId: 'c2', from: '2026-12-17', action: action('none') },
    ]);
  });
  it('leaves out a draft, whose actions are not agreed yet', () => {
    expect(actionsOf([catchup('d', '2026-12-17', [action('x')], true)])).toEqual([]);
  });
  it('puts undated actions in the order they were agreed', () => {
    const rows = [
      catchup('b', '2026-12-17', [action('second')]),
      catchup('a', '2026-12-03', [action('first')]),
    ];
    expect(actionsOf(rows).map((r) => r.action.id)).toEqual(['first', 'second']);
  });
  it('is overdue the day after it is due, never once finished', () => {
    const due = action('x', { due: '2026-12-22' });
    expect(isOverdue(due, '2026-12-22')).toBe(false);
    expect(isOverdue(due, '2026-12-23')).toBe(true);
    expect(isOverdue({ ...due, doneOn: '2026-12-30' }, '2026-12-31')).toBe(false);
    expect(isOverdue(action('y'), '2030-01-01')).toBe(false);
  });
});

describe('the actions in a record', () => {
  const meeting: PersonRecord = { kind: 'meeting', date: '2026-12-01', title: 'x', text: '' };
  const comment: PersonRecord = { kind: 'comment', date: '2026-12-01', text: 'x' };
  const solo: PersonRecord = { kind: 'action', date: '2026-12-01', actions: [action('only')] };
  const done = (a: Action): Action => ({ ...a, doneOn: '2026-12-02' });

  it('are none in a meeting from before they had any, a comment, or what a draft has agreed', () => {
    expect(actionsIn(meeting)).toEqual([]);
    expect(actionsIn(comment)).toEqual([]);
    const { record } = catchup('c', '2026-12-01', [action('a')], true);
    expect(actionsIn(record)).toHaveLength(1);
    expect(agreedIn(record)).toEqual([]);
  });

  it('are changed where there are any, and nothing else is', () => {
    expect(withActions(solo, done)).toEqual({ ...solo, actions: [done(action('only'))] });
    expect(withActions({ ...meeting, actions: [action('a')] }, done)).toEqual({
      ...meeting,
      actions: [done(action('a'))],
    });
    expect(withActions(comment, done)).toBe(comment);
  });

  it('say what they came from', () => {
    expect(
      (['meeting', 'journey', 'action', 'catchup', undefined] as const).map(sourceWord),
    ).toEqual(['Meeting', 'Journey', 'Action', 'Catchup', 'Catchup']);
  });
});

import { describe, expect, it } from 'vitest';
import { cardTypesTakenOnTab } from './board-card-types';

describe('the card types a tab’s boards take', () => {
  it('is none without a board', () => {
    expect(cardTypesTakenOnTab([])).toEqual({ kind: 'none' });
    expect(cardTypesTakenOnTab([null, undefined])).toEqual({ kind: 'none' });
  });

  it('is every type when a board names none', () => {
    expect(cardTypesTakenOnTab([{ addTypes: ['task'] }, {}])).toEqual({ kind: 'all' });
  });

  it('is the union of the boards’ Card Types', () => {
    expect(cardTypesTakenOnTab([{ addTypes: ['task'] }, { addTypes: ['note', 'task'] }])).toEqual({
      kind: 'some',
      types: new Set(['task', 'note']),
    });
  });

  it('takes nothing from an Archive board', () => {
    expect(cardTypesTakenOnTab([{ archive: true }])).toEqual({ kind: 'some', types: new Set() });
    expect(cardTypesTakenOnTab([{ archive: true }, { addTypes: ['task'] }])).toEqual({
      kind: 'some',
      types: new Set(['task']),
    });
  });
});

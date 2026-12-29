import { describe, expect, it } from 'vitest';
import { quickLeft, quickRestored } from './widget-narrowing';

// docs/specs/026-plan/board-widgets.md "The board's filter" and "The widget menu": taking a widget off clears what it
// narrowed; Undo puts back what was cleared, over the filter as it is by then.
describe('quickLeft', () => {
  it('clears the narrowing of each widget that goes, and nothing else', () => {
    const quick = { text: 'bug', mine: 'p', type: 'task', person: 'a', priority: 'high' as const };
    expect(quickLeft(['mine', 'types', 'people', 'priorities'], quick)).toEqual({
      kept: { mine: 'p', type: 'task', person: 'a', priority: 'high' },
      changed: true,
    });
    expect(quickLeft(['filter', 'mine', 'types', 'people', 'priorities'], quick).changed).toBe(
      false,
    );
  });

  it('keeps the person while either People or Unassigned stays', () => {
    expect(quickLeft(['unassigned'], { person: '-' }).changed).toBe(false);
    expect(quickLeft([], { person: '-' })).toEqual({ kept: {}, changed: true });
  });
});

describe('quickRestored', () => {
  it('puts back only what the removal cleared, over the filter as it is now', () => {
    const before = { mine: 'p', type: 'task' };
    const { kept } = quickLeft(['types'], before);
    expect(quickRestored({ type: 'bug', text: 'x' }, before, kept)).toEqual({
      type: 'bug',
      text: 'x',
      mine: 'p',
    });
  });
});

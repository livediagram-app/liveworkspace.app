import { describe, expect, it } from 'vitest';
import { bothKeep, quickFilterSets } from './pages-quick-filter';

// docs/specs/030-knowledgebase/sidebar-views.md "Pages".
describe('the quick filters', () => {
  it('names each filter’s pages, and narrows with the label filter', () => {
    const sets = quickFilterSets({
      pages: [{ id: 'a' }, { id: 'b' }, { id: 'c' }, { id: 'd' }],
      marks: new Map([['b', 'review-due' as const]]),
      approvalMarks: new Map([['c', 'pending' as const]]),
      suggestionCounts: { d: 2 },
    });
    // No Mine (Work Tracker 1692): Due and Waiting alone.
    expect(Object.keys(sets)).toEqual(['due', 'waiting']);
    expect([...sets.due]).toEqual(['b']);
    expect([...sets.waiting]).toEqual(['c', 'd']);
    expect(bothKeep(null, null)).toBeNull();
    expect([...bothKeep(new Set(['b', 'c']), sets.waiting)!]).toEqual(['c']);
    expect([...bothKeep(new Set(['b']), null)!]).toEqual(['b']);
    expect([...bothKeep(null, sets.due)!]).toEqual(['b']);
  });
});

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
      ownerOf: (id) => (id === 'a' || id === 'b' ? 'me' : undefined),
      self: 'me',
    });
    expect([...sets.mine]).toEqual(['a', 'b']);
    expect([...sets.due]).toEqual(['b']);
    expect([...sets.waiting]).toEqual(['c', 'd']);
    expect(bothKeep(null, null)).toBeNull();
    expect([...bothKeep(new Set(['b', 'c']), sets.mine)!]).toEqual(['b']);
  });
});

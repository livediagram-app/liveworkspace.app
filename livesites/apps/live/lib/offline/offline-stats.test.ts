import { describe, expect, it } from 'vitest';
import type { Tab } from '@livesites/design';
import { offlineSiteStats } from './offline-stats';

// docs/specs/013-workspace/explorer-details-view.md: a site in this browser is counted from its
// own record, the same way the api counts a stored tab.

const tab = (id: string, extra: Record<string, unknown>, comments: number[] = []): Tab =>
  ({
    id,
    name: id,
    ...extra,
    elements: comments.map((n, i) => ({
      id: `${id}-${i}`,
      commentThread: { comments: Array.from({ length: n }, () => ({})) },
    })),
  }) as unknown as Tab;

const bytesOf = (t: Tab) => {
  const { id: _id, name: _name, ...rest } = t;
  return new TextEncoder().encode(JSON.stringify(rest)).length;
};

describe('offlineSiteStats', () => {
  it('sums elements, comments and bytes over the tabs, in the first tab mode', () => {
    const a = tab('a', { opensIn: 'pages' }, [2, 0]);
    const b = tab('b', {}, [1]);
    expect(offlineSiteStats({ id: 'd', savedAt: 1, tabs: [a, b] })).toEqual({
      mode: 'pages',
      elements: 3,
      comments: 3,
      bytes: bytesOf(a) + bytesOf(b),
    });
  });

  it('is null for a site with no tab', () => {
    expect(offlineSiteStats({ id: 'no-tabs', savedAt: 1, tabs: [] })).toBeNull();
  });

  it('answers the same object for the same saved record, so a list re-read costs nothing', () => {
    const rec = { id: 'cached', savedAt: 5, tabs: [tab('a', {})] };
    expect(offlineSiteStats(rec)).toBe(offlineSiteStats({ ...rec, tabs: [...rec.tabs] }));
    expect(offlineSiteStats({ ...rec, savedAt: 6 })).not.toBe(offlineSiteStats(rec));
  });
});

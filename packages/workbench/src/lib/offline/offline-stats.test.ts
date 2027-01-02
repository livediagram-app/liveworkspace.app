// What the Explorer's Details view shows of an item saved only here (each product's
// docs/specs/013-workspace/explorer-details-view.md).

import { describe, expect, it, vi } from 'vitest';
import { createOfflineStats } from './offline-stats';

type Tab = { id: string; name: string; kind: string; elements: number };
const tab = (id: string, elements: number, kind = 'board'): Tab => ({
  id,
  name: id,
  kind,
  elements,
});
const statsOf = vi.fn((body: Omit<Tab, 'id' | 'name'>, json: string) => ({
  elementCount: body.elements,
  commentCount: 1,
  dataBytes: json.length,
}));

describe('offline stats', () => {
  it("adds up every tab's body, its id and name left out", () => {
    const stats = createOfflineStats<Tab, object>(statsOf, null);
    const bytes = JSON.stringify({ kind: 'board', elements: 2 }).length;
    expect(stats({ id: 'd1', savedAt: 1, tabs: [tab('a', 2), tab('b', 3)] })).toEqual({
      elements: 5,
      comments: 2,
      bytes: bytes * 2,
    });
  });

  it('says what the product reads of the first tab', () => {
    const stats = createOfflineStats<Tab, { mode: string }>(statsOf, (first) => ({
      mode: first.kind,
    }));
    const rec = { id: 'd2', savedAt: 1, tabs: [tab('a', 0, 'sheet'), tab('b', 0)] };
    expect(stats(rec)?.mode).toBe('sheet');
  });

  it('answers null for an item with no tab', () => {
    expect(createOfflineStats<Tab, object>(statsOf, null)({ id: 'd3', savedAt: 1, tabs: [] })).toBe(
      null,
    );
  });

  it('counts a record once per save, and holds no more than 500', () => {
    const stats = createOfflineStats<Tab, object>(statsOf, null);
    const rec = (id: string, savedAt = 1) => ({ id, savedAt, tabs: [tab('a', 1)] });
    statsOf.mockClear();
    stats(rec('d0'));
    stats(rec('d0'));
    expect(statsOf).toHaveBeenCalledTimes(1);
    stats(rec('d0', 2));
    expect(statsOf).toHaveBeenCalledTimes(2);
    for (let i = 1; i <= 500; i++) stats(rec(`d${i}`));
    statsOf.mockClear();
    stats(rec('d500'));
    expect(statsOf).not.toHaveBeenCalled();
    stats(rec('d0'));
    expect(statsOf).toHaveBeenCalledTimes(1);
  });
});

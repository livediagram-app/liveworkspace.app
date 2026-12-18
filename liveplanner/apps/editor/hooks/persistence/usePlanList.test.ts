// @vitest-environment jsdom
import { act, renderHook, waitFor } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

// The person's plans as the index lists them, each with its team, so In Plan keeps to one space
// (docs/specs/026-plan/item-types.md "The same space").
const index = vi.hoisted(() => ({ listItems: vi.fn(), getItem: vi.fn() }));
vi.mock('@liveworkspace/workbench/lib/index-client', () => ({ indexClient: index }));

import { usePlanList } from './usePlanList';

const item = (id: string, teamId: string | null, trashedAt: number | null = null) => ({
  id,
  title: id.toUpperCase(),
  folderId: null,
  updatedAt: 2,
  sharedVia: null,
  ownerId: 'me',
  teamId,
  createdAt: 1,
  trashedAt,
});

describe('usePlanList', () => {
  it('lists the live plans with their team and owner, once enabled', async () => {
    index.listItems.mockResolvedValue({
      items: [item('a', null), item('b', 'T'), item('gone', null, 5)],
      nextCursor: null,
    });
    const { result, rerender } = renderHook(({ on }) => usePlanList(on, 'me'), {
      initialProps: { on: false },
    });
    expect(index.listItems).not.toHaveBeenCalled();
    rerender({ on: true });
    await waitFor(() => expect(result.current.projectList).toHaveLength(2));
    expect(index.listItems).toHaveBeenCalledWith({ app: 'liveplanner', limit: 100 });
    expect(result.current.projectList.map((p) => [p.id, p.ownerId, p.teamId])).toEqual([
      ['a', 'me', null],
      ['b', 'me', 'T'],
    ]);
    // A failed read again leaves the list as it was.
    index.listItems.mockRejectedValueOnce(new Error('offline'));
    act(() => result.current.refreshProjectList());
    await waitFor(() => expect(index.listItems).toHaveBeenCalledTimes(2));
    expect(result.current.projectList).toHaveLength(2);
  });
});

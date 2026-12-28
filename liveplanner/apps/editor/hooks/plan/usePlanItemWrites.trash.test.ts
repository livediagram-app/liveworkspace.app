// @vitest-environment jsdom
import { describe, expect, it, vi } from 'vitest';
import { act, renderHook } from '@testing-library/react';
import { TRASH_STATUS, type Item } from '@liveplanner/items';
import { usePlanItemWrites } from './usePlanItemWrites';
import type { PlanItems } from './usePlanItems';
import type { ItemTypesSlice } from './useItemTypes';

vi.mock('@/lib/telemetry', () => ({ track: vi.fn(), titleCaseType: (t: string) => t }));

const ME = { id: 'p', name: 'P', color: '#000000' };
const trashed = (id: string): Item => ({
  id,
  type: 'task',
  key: 1,
  rank: id,
  fields: { title: id, status: TRASH_STATUS },
  rev: 1,
  createdAt: 0,
  updatedAt: 0,
  createdBy: ME,
  updatedBy: ME,
});

// docs/specs/026-plan/items.md "Trash": Empty Trash deletes a few cards at a time, for good.
describe('Empty Trash', () => {
  it('keeps a card restored while it runs', async () => {
    const cards = Array.from({ length: 40 }, (_, i) => trashed(`c${i}`));
    const answers: (() => void)[] = [];
    const deleted: string[] = [];
    const writeQuiet = vi.fn((w: { id: string }) => {
      deleted.push(w.id);
      return new Promise<boolean>((done) => answers.push(() => done(true)));
    });
    const planOf = (items: Item[]) =>
      ({
        write: writeQuiet,
        writeQuiet,
        items: new Map(items.map((i) => [i.id, i])),
        practiceIds: new Set<string>(),
        capturesPractice: () => false,
      }) as unknown as PlanItems;
    const itemTypes = { types: [] } as unknown as ItemTypesSlice;
    const { result, rerender } = renderHook(
      ({ items }) => usePlanItemWrites(planOf(items), itemTypes, vi.fn()),
      { initialProps: { items: cards } },
    );
    let all: boolean | undefined;
    act(() => void result.current.emptyTrash().then((ok) => (all = ok)));
    expect(all).toBeUndefined();
    expect(deleted).not.toContain('c39');
    rerender({
      items: cards.map((c) =>
        c.id === 'c39' ? { ...c, fields: { title: 'c39', status: 'todo' } } : c,
      ),
    });
    while (answers.length) await act(async () => answers.splice(0).forEach((a) => a()));
    expect(all).toBe(true);
    expect(deleted).toHaveLength(39);
    expect(deleted).not.toContain('c39');
  });
});

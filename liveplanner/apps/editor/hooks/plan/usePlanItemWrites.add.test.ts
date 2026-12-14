// @vitest-environment jsdom
import { describe, expect, it, vi } from 'vitest';
import { renderHook } from '@testing-library/react';
import { readItemCreate, type ItemCreate } from '@liveplanner/items';
import { usePlanItemWrites } from './usePlanItemWrites';
import type { PlanItems } from './usePlanItems';
import type { ItemTypesSlice } from './useItemTypes';

// docs/specs/026-plan/plan-board.md "Duplicate": a card with no status (on the canvas, in an All Cards board's No status
// row) is duplicated as one too. addItem's '' status is no status, never an empty one the api refuses (place_invalid).
vi.mock('@/lib/telemetry', () => ({ track: vi.fn(), titleCaseType: (t: string) => t }));

describe('usePlanItemWrites addItem', () => {
  it('makes a card with no status when asked for none, in a create the api reads', () => {
    const write = vi.fn((_w: { kind: 'create'; creates: ItemCreate[] }) => Promise.resolve(true));
    const planItems = {
      write,
      writeQuiet: write,
      items: new Map(),
      practiceIds: new Set<string>(),
      capturesPractice: () => false,
    } as unknown as PlanItems;
    const itemTypes = { types: [] } as unknown as ItemTypesSlice;
    const { result } = renderHook(() => usePlanItemWrites(planItems, itemTypes, vi.fn()));
    void result.current.addItem({
      type: 'task',
      fields: { title: 'Copy' },
      status: '',
      after: 'a1b2c3d4e5f6',
    });
    const create = write.mock.calls[0]![0].creates[0]!;
    expect(create.place).toEqual({ after: 'a1b2c3d4e5f6' });
    expect(typeof readItemCreate(create)).toBe('object');
  });
});

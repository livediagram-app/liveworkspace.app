// @vitest-environment jsdom
import { act, cleanup, render } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cpuBudgetMs, cpuMsOf } from '@liveworkspace/vitest-config/cpu-time';
import { ITEM_TYPES, presetSetup, type Item } from '@liveplanner/items';
import type { ShapeElement } from '@liveplanner/project';
import { PlanBoardView } from './PlanBoardView';
import { CARD_RUN_MAX } from './card-runs';
import { PlanProvider, type PlanContextValue } from './PlanContext';
import { createSelectionStore } from '@liveworkspace/workbench/lib/selection-store';
import { SelectionStoreProvider } from '@liveworkspace/workbench/hooks/canvas/useSelectionStore';
import { stubBoardLayout } from '../../test/board-layout';

// docs/specs/026-plan/board-layouts.md "Everything else in Rows" (AC 14): a Rows board of several hundred cards, at a
// phone's width, builds only the runs of rows near the view, as a busy Columns board builds its cards.

const STATUSES = ['todo', 'doing', 'review', 'done'];
function items(n: number): Map<string, Item> {
  const m = new Map<string, Item>();
  for (let i = 0; i < n; i++)
    m.set(`i${i}`, {
      id: `i${i}`,
      key: i + 1,
      type: 'task',
      fields: {
        title: `Card number ${i + 1} with a reasonably long title`,
        status: STATUSES[i % STATUSES.length],
        priority: ['low', 'medium', 'high'][i % 3],
        labels: ['ui', 'api', 'bug'].slice(0, (i % 3) + 1),
        estimate: (i % 8) + 1,
        due: '2026-12-01',
      },
      rank: `a${String(i).padStart(5, '0')}`,
      createdAt: 0,
      updatedAt: 0,
      createdBy: { id: 'Sam', name: 'Sam', color: '#7c3aed' },
    } as unknown as Item);
  return m;
}

const plan = (n: number): PlanContextValue =>
  ({
    items: items(n),
    types: ITEM_TYPES,
    status: 'ready',
    self: null,
    people: [],
    canEdit: true,
    canEditCards: true,
    canVote: true,
    presence: new Map(),
    statusNames: new Map(),
    statusBoards: new Map(),
    openItemId: null,
    retry: vi.fn(),
    openItem: vi.fn(),
    openNewItem: vi.fn(),
    addItem: vi.fn(),
    moveItem: vi.fn(),
    updateBoard: vi.fn(),
    createTypeForBoard: vi.fn(),
    announce: vi.fn(),
    setDragging: vi.fn(),
  }) as unknown as PlanContextValue;

const element = {
  id: 'b1',
  type: 'shape',
  shape: 'plan-board',
  x: 0,
  y: 0,
  width: 390,
  height: 800,
  planBoard: { ...presetSetup('kanban'), widgets: [], layout: 'rows' },
} as unknown as ShapeElement;

beforeEach(stubBoardLayout);
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

const ROWS = 600;
const MOUNT_BUDGET_MS = 1000;

describe('Opening a busy Rows board', () => {
  it(`builds only the rows near the view (${ROWS} cards)`, async () => {
    let r: ReturnType<typeof render> | undefined;
    const ms = cpuMsOf(() => {
      r = render(
        <SelectionStoreProvider store={createSelectionStore()}>
          <PlanProvider value={plan(ROWS)}>
            <PlanBoardView element={element} />
          </PlanProvider>
        </SelectionStoreProvider>,
      );
    });
    await act(async () => {});
    const root = r!.container.querySelector('[data-plan-rows]');
    expect(root).toBeTruthy();
    const runs = r!.container.querySelectorAll('[data-plan-rows] [data-plan-run]');
    const near = r!.container.querySelectorAll(
      '[data-plan-rows] [data-plan-run][data-plan-run-near]',
    );
    const rows = r!.container.querySelectorAll('[data-plan-row]').length;
    console.info(`[rows mount] ${ms.toFixed(0)} ms, ${rows} rows, ${runs.length} runs`);
    expect(runs.length).toBeGreaterThanOrEqual(ROWS / CARD_RUN_MAX);
    expect(rows).toBeLessThanOrEqual(near.length * CARD_RUN_MAX);
    expect(rows).toBeLessThan(ROWS);
    expect(ms).toBeLessThan(cpuBudgetMs(MOUNT_BUDGET_MS));
  });
});

// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import type { ReactNode } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { createShape, type ShapeElement } from '@liveplanner/project';
import { ITEM_TYPES, presetSetup, type PlanBoardSetup } from '@liveplanner/items';
import { PlanBoardMenuSections } from './PlanBoardMenuSection';
import {
  PlanRowFieldsSettings,
  PlanRowSectionsSettings,
  PlanTickCirclesSettings,
} from './PlanRowsSettings';
import { BoardLayoutPicker } from '@/components/plan/configure/BoardLayoutPicker';
import { boardSectionSummary } from '@/components/plan/configure/board-summary';

// docs/specs/026-plan/board-layouts.md "Configure Board": Layout first, then only the parts the layout uses.
const plan: Record<string, unknown> = {};
vi.mock('@/components/plan/PlanContext', () => ({ usePlan: () => plan }));
vi.mock('@liveworkspace/workbench/components/primitives/MenuFlyoutSection', () => ({
  MenuFlyoutSection: ({ title, children }: { title: string; children: ReactNode }) => (
    <div data-flyout={title}>{children}</div>
  ),
}));

afterEach(cleanup);

const rowsBoard = (over: Partial<PlanBoardSetup> = {}) =>
  ({
    ...createShape('plan-board', 0, 0),
    id: 'board',
    planBoard: { ...presetSetup('kanban'), layout: 'rows', ...over },
  }) as ShapeElement;

const reset = () => {
  for (const key of Object.keys(plan)) delete plan[key];
  Object.assign(plan, {
    canEdit: true,
    updateBoard: vi.fn(),
    announce: vi.fn(),
    types: ITEM_TYPES,
  });
};
const written = () =>
  (plan['updateBoard'] as ReturnType<typeof vi.fn>).mock.calls.at(-1)![1] as PlanBoardSetup;

describe('Rows settings', () => {
  it('leads the menu with Layout, then the parts Rows uses', () => {
    reset();
    render(<PlanBoardMenuSections element={rowsBoard()} flyoutProps={() => ({})} />);
    expect(
      [...document.querySelectorAll('[data-flyout]')].map((f) => f.getAttribute('data-flyout')),
    ).toEqual([
      'Layout',
      'Sections',
      'Columns',
      'Fields',
      'Tick Circles',
      'Sort Cards',
      'Supported Cards',
    ]);
  });

  it('switches the layout and keeps every other setting', () => {
    reset();
    const el = rowsBoard({ swimlaneBy: 'assignee', rows: { ticks: false } });
    render(<BoardLayoutPicker element={el} />);
    expect(screen.getByRole('button', { name: /Rows/ }).getAttribute('aria-pressed')).toBe('true');
    fireEvent.click(screen.getByRole('button', { name: /Columns/ }));
    const next = written();
    expect(next.layout).toBeUndefined();
    expect(next.swimlaneBy).toBe('assignee');
    expect(next.rows).toEqual({ ticks: false });
  });

  it('sections by a field, or by column again', () => {
    reset();
    render(<PlanRowSectionsSettings element={rowsBoard()} />);
    expect(screen.getByRole('radio', { name: 'Column' }).getAttribute('aria-checked')).toBe('true');
    fireEvent.click(screen.getByRole('radio', { name: 'Assignee' }));
    expect(written().rows).toEqual({ sectionBy: 'assignee' });
    cleanup();
    reset();
    render(<PlanRowSectionsSettings element={rowsBoard({ rows: { sectionBy: 'assignee' } })} />);
    fireEvent.click(screen.getByRole('radio', { name: 'Column' }));
    expect(written().rows).toBeUndefined();
  });

  it('orders, removes and adds row fields', () => {
    reset();
    render(<PlanRowFieldsSettings element={rowsBoard({ rows: { fields: ['key', 'due'] } })} />);
    fireEvent.click(screen.getByRole('button', { name: 'Move Down, Number' }));
    expect(written().rows?.fields).toEqual(['due', 'key']);
    fireEvent.click(screen.getByRole('button', { name: 'Remove, Due Date' }));
    expect(written().rows?.fields).toEqual(['key']);
    fireEvent.click(screen.getByRole('button', { name: 'Add Assignee' }));
    expect(written().rows?.fields).toEqual(['key', 'due', 'assignee']);
    expect(
      screen.getByRole<HTMLButtonElement>('button', { name: 'Move Up, Number' }).disabled,
    ).toBe(true);
  });

  it('dims Add a Field at the most fields', () => {
    reset();
    const fields = ['key', 'priority', 'type', 'assignee', 'status', 'start', 'due', 'estimate'];
    render(<PlanRowFieldsSettings element={rowsBoard({ rows: { fields } })} />);
    expect(screen.getByText('Up to 8 fields.')).toBeTruthy();
    expect(screen.getByRole<HTMLButtonElement>('button', { name: 'Add Labels' }).disabled).toBe(
      true,
    );
  });

  it('turns tick circles off and on again', () => {
    reset();
    render(<PlanTickCirclesSettings element={rowsBoard()} />);
    fireEvent.click(screen.getByRole('radio', { name: 'Off' }));
    expect(written().rows).toEqual({ ticks: false });
    cleanup();
    reset();
    render(<PlanTickCirclesSettings element={rowsBoard({ rows: { ticks: false } })} />);
    fireEvent.click(screen.getByRole('radio', { name: 'Move to Done' }));
    expect(written().rows).toBeUndefined();
  });

  it('says how to get tick circles on a board with no done column', () => {
    reset();
    const columns = presetSetup('kanban').columns.map((c) => ({ ...c, done: false }));
    render(<PlanTickCirclesSettings element={rowsBoard({ columns, doneColumnId: undefined })} />);
    expect(screen.getByText('Mark a column Counts as Done to tick cards off.')).toBeTruthy();
  });

  it('sums up each Rows tile', () => {
    const setup = { ...presetSetup('kanban'), layout: 'rows' as const };
    expect(boardSectionSummary('row-sections', setup, ITEM_TYPES)).toBe('By column');
    expect(
      boardSectionSummary(
        'row-sections',
        { ...setup, rows: { sectionBy: 'assignee' } },
        ITEM_TYPES,
      ),
    ).toBe('By Assignee');
    expect(boardSectionSummary('row-fields', { ...setup, rows: { fields: [] } }, ITEM_TYPES)).toBe(
      'No fields',
    );
    expect(
      boardSectionSummary('row-fields', { ...setup, rows: { fields: ['key', 'due'] } }, ITEM_TYPES),
    ).toBe('Number, Due Date');
    expect(boardSectionSummary('tick-circles', setup, ITEM_TYPES)).toBe('On, moves to Done');
    expect(
      boardSectionSummary('tick-circles', { ...setup, rows: { ticks: false } }, ITEM_TYPES),
    ).toBe('Off');
  });
});

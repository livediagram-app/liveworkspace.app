// @vitest-environment jsdom
import { render } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import type { TableElement } from '@livedocuments/document';
import { describeTableEditing } from '@liveworkspace/workbench/lib/testing/table-view-suite';
import { TableView } from './TableView';

describeTableEditing(TableView, { animates: true });

const table = (animation?: string): TableElement =>
  ({
    id: 't',
    type: 'table',
    x: 0,
    y: 0,
    width: 200,
    height: 80,
    cells: [
      ['a', 'b'],
      ['c', 'd'],
    ],
    ...(animation ? { animation } : {}),
  }) as TableElement;

const view = (element: TableElement) => (
  <TableView
    element={element}
    isSelected
    readOnly={false}
    tabSummaries={[]}
    onCommitTable={vi.fn()}
  />
);

// docs/specs/008-canvas/canvas-and-palette.md "Table rules" (Work Tracker 1733): a table whose rules are rows draws a
// rule under each row but the last, no column rules and no frame, its highlighted column with no frame.
describe('TableView rules between rows only', () => {
  const rowsTable = (o: Partial<TableElement> = {}) =>
    ({ ...table(), headerRow: true, highlightColumn: 1, ...o }) as TableElement;

  it('keeps the rules under the rows and drops the column rules, the frame and the column frame', () => {
    const grid = render(view(rowsTable())).container;
    const rows = render(view(rowsTable({ tableRules: 'rows' }))).container;
    const cellsOf = (c: HTMLElement) =>
      [...c.querySelectorAll('[role="cell"], [role="columnheader"]')] as HTMLElement[];
    expect(cellsOf(grid)[0]!.style.borderRight).not.toBe('');
    expect(cellsOf(rows).every((cell) => cell.style.borderRight === '')).toBe(true);
    expect(cellsOf(rows)[0]!.style.borderBottom).not.toBe('');
    expect((rows.querySelector('[role="table"]') as HTMLElement).style.border).toBe('');
    expect(grid.querySelector('[data-table-highlight]')).not.toBeNull();
    expect(rows.querySelector('[data-table-highlight]')).toBeNull();
  });
});

// @vitest-environment jsdom
import { act, fireEvent, render } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import type { TableElement } from '@livedocuments/document';
import { TableView } from './TableView';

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

// docs/specs/028-animation/element-animations.md: the Table animation restarts by remounting the
// grid, but never while a cell is being edited (the editor's draft would be lost).
describe('TableView while a cell is edited', () => {
  it('keeps the cell editor mounted when the Table animation changes', () => {
    const { container, rerender } = render(view(table('rows')));
    const cell = container.querySelector('[role="cell"]')!;
    act(() => {
      fireEvent.doubleClick(cell);
    });
    const editor = container.querySelector('[contenteditable]');
    expect(editor).not.toBeNull();
    rerender(view(table('columns')));
    expect(container.querySelector('[contenteditable]')).toBe(editor);
  });
});

// docs/specs/004-interface-design/design-principles.md "A key that confirms a word is the input method's": Enter and
// Escape pressed while an input method composes pick or drop the word, and the cell stays open.
describe('TableView cell editor while an input method composes', () => {
  const open = () => {
    const onCommitTable = vi.fn();
    const { container } = render(
      <TableView
        element={table()}
        isSelected
        readOnly={false}
        tabSummaries={[]}
        onCommitTable={onCommitTable}
      />,
    );
    act(() => {
      fireEvent.doubleClick(container.querySelector('[role="cell"]')!);
    });
    return { container, onCommitTable };
  };

  it.each([
    ['Enter', { isComposing: true }],
    ['Escape', { isComposing: true }],
    // Safari ends the composition first, then sends the confirming Enter as keyCode 229.
    ['Enter', { keyCode: 229 }],
  ])('leaves %s to the input method (%o)', (key, init) => {
    const { container, onCommitTable } = open();
    const editor = container.querySelector('[contenteditable]')!;
    const pressed = fireEvent.keyDown(editor, { key, ...init });
    expect(pressed).toBe(true);
    expect(container.querySelector('[contenteditable]')).toBe(editor);
    expect(onCommitTable).not.toHaveBeenCalled();
  });

  it('still takes a plain Enter', () => {
    const { container } = open();
    const editor = container.querySelector('[contenteditable]')!;
    expect(fireEvent.keyDown(editor, { key: 'Enter' })).toBe(false);
  });
});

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

// liveworkspace/docs/specs/011-workbench/label-editor.md "Someone else's change under an open editor".
describe('TableView while someone else changes the table', () => {
  const open = () => {
    const onCommitTable = vi.fn();
    const at = (cells: string[][]) => (
      <TableView
        element={{ ...table(), cells }}
        isSelected
        readOnly={false}
        tabSummaries={[]}
        onCommitTable={onCommitTable}
      />
    );
    const { container, rerender } = render(at(table().cells));
    act(() => {
      fireEvent.doubleClick(container.querySelectorAll('[role="cell"]')[2]!);
    });
    const editor = () => container.querySelector<HTMLElement>('[contenteditable]');
    return { editor, peer: (cells: string[][]) => rerender(at(cells)), onCommitTable };
  };
  const [top, bottom] = [
    ['a', 'b'],
    ['c', 'd'],
  ] as const;

  it('keeps the typing in its own cell when a row is added above it', () => {
    const { editor, peer, onCommitTable } = open();
    editor()!.textContent = 'mine';
    peer([['', ''], [...top], [...bottom]]);
    expect(editor()!.textContent).toBe('mine');
    fireEvent.blur(editor()!);
    expect(onCommitTable).toHaveBeenCalledWith('t', {
      cells: [
        ['', ''],
        ['a', 'b'],
        ['mine', 'd'],
      ],
    });
  });

  it('writes nothing into another cell when its row is deleted, or when nothing was typed', () => {
    const gone = open();
    gone.editor()!.textContent = 'mine';
    gone.peer([[...top]]);
    expect(gone.editor()).toBeNull();
    expect(gone.onCommitTable).not.toHaveBeenCalled();
    const untouched = open();
    untouched.peer([[...top], ['theirs', 'd']]);
    fireEvent.blur(untouched.editor()!);
    expect(untouched.onCommitTable).not.toHaveBeenCalled();
  });
});

// docs/specs/013-workspace/share-roles.md: a Participant writes a table's cells and never adds a row or a column, so
// nothing they type or paste may ask for one (the whole change would be held back, their words with it).
describe('TableView for a Participant', () => {
  const openLast = () => {
    const onCommitTable = vi.fn();
    const { container } = render(
      <TableView
        element={table()}
        isSelected
        readOnly={false}
        cellsOnly
        tabSummaries={[]}
        onCommitTable={onCommitTable}
      />,
    );
    act(() => {
      fireEvent.doubleClick([...container.querySelectorAll('[role="cell"]')].at(-1)!);
    });
    return { onCommitTable, editor: container.querySelector('[contenteditable]')! };
  };

  it('keeps the text and the shape on Tab off the last cell', () => {
    const { onCommitTable, editor } = openLast();
    editor.textContent = 'typed';
    act(() => {
      fireEvent.keyDown(editor, { key: 'Tab' });
    });
    expect(onCommitTable.mock.calls[0]).toEqual([
      't',
      {
        cells: [
          ['a', 'b'],
          ['c', 'typed'],
        ],
      },
    ]);
  });

  it('stops a pasted grid at the edges of the table', () => {
    const { onCommitTable, editor } = openLast();
    act(() => {
      fireEvent.paste(editor, { clipboardData: { getData: () => '1\t2\n3\t4' } });
    });
    expect(onCommitTable.mock.calls[0]).toEqual([
      't',
      {
        cells: [
          ['a', 'b'],
          ['c', '1'],
        ],
      },
    ]);
  });
});

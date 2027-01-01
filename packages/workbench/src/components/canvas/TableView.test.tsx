// @vitest-environment jsdom
import { act, fireEvent, render, screen } from '@testing-library/react';
import type { CanvasSurface } from '@liveworkspace/element-model/colour-math';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { describeGridTracks, describeTableEditing } from '../../lib/testing/table-view-suite';
import { TableCellEditor } from './TableCellEditor';
import {
  createTableView,
  gridTrackTemplate,
  plainColumns,
  useStillTable,
  type TableCellCtx,
  type TableViewConfig,
  type TableViewProps,
  type ViewedTable,
} from './TableView';
import { useTableStructure } from './useTableStructure';

// The table every editor draws and edits (docs/specs/008-canvas/canvas-and-palette.md "Table"), over a plain cell and
// menu here; each editor runs the same suites over its own.

type Table = ViewedTable & { animation?: string };
type Ctx = TableCellCtx<Table, string>;

function CellView({ r, c, text, ctx }: { r: number; c: number; text: string; ctx: Ctx }) {
  const editing = ctx.editing?.r === r && ctx.editing.c === c;
  return (
    <div
      role="cell"
      data-preview={JSON.stringify(ctx.previewStyle)}
      onMouseEnter={() => {
        ctx.cancelHoverClear();
        ctx.setHoveredCol(c);
        ctx.setHoveredRow(r);
      }}
      onClick={() => ctx.setSelectedCell({ r, c })}
      onContextMenu={() => {
        ctx.setSelectedCell({ r, c });
        ctx.setCellMenuPos({ x: 1, y: 2 });
      }}
      onDoubleClick={() => ctx.beginEdit(r, c)}
    >
      {editing ? <TableCellEditor {...ctx} r={r} c={c} /> : text}
    </div>
  );
}
type Menu = React.ComponentProps<TableViewConfig<Table, string, object>['CellMenu']>;
const CellMenu = (p: Menu) => (
  <div role="dialog">
    <button onClick={() => p.onPreviewStyle({ bg: '#fff' })}>preview</button>
    <button onClick={p.onClose}>close</button>
    <button onClick={() => p.onSetText('x')}>mark</button>
  </div>
);
const parts = {
  CellView,
  CellMenu,
  useSurface: (): CanvasSurface => 'light',
  defaultStrokeColor: () => '#111111',
  defaultTextColor: () => '#222222',
  isCanvasPaste: () => false,
  useStructure: useTableStructure,
  columnLook: plainColumns,
};
const Still = createTableView<Table, string>({
  ...parts,
  useAnimation: useStillTable,
  faceHover: false,
});
const Animated = createTableView<Table, string>({
  ...parts,
  useAnimation: (el) => ({
    ...useStillTable(),
    gridClass: el.animation && `anim-${el.animation}`,
  }),
});
const Highlighted = createTableView<Table, string>({
  ...parts,
  useAnimation: useStillTable,
  columnLook: () => ({
    cells: {},
    framed: false,
    columnFrame: { column: 1, colour: 'rgb(1, 2, 3)' },
  }),
});

describeTableEditing(Animated, { animates: true });
describeGridTracks(gridTrackTemplate);

const table = (over: Partial<Table> = {}): Table => ({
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
  ...over,
});
const setup = (
  over: Partial<Table> = {},
  props: Partial<TableViewProps<Table, string>> = {},
  View = Still,
) => {
  const onCommitTable = vi.fn();
  const ui = (el: Table, more: Partial<TableViewProps<Table, string>> = {}) => (
    <View
      element={el}
      isSelected
      readOnly={false}
      tabSummaries={[]}
      onCommitTable={onCommitTable}
      {...props}
      {...more}
    />
  );
  const view = render(ui(table(over)));
  return {
    onCommitTable,
    again: (o: Partial<Table> = {}, more = {}) => view.rerender(ui(table(o), more)),
  };
};
const grid = () => screen.getByRole('table');
const cell = (n: number) => screen.getAllByRole('cell')[n]!;
const press = (node: Element) => act(() => void fireEvent.click(node));

beforeEach(() => vi.useFakeTimers());
afterEach(() => vi.useRealTimers());

describe('the grid', () => {
  it('is announced with its size, and takes its own look over the paper’s', () => {
    setup();
    expect(grid().getAttribute('aria-label')).toBe('Table, 2 rows by 2 columns');
    expect(grid().style.border).toBe('1px solid rgb(17, 17, 17)');
    expect(grid().style.color).toBe('rgb(34, 34, 34)');
  });

  it('draws no lines where the border is None, and the stored colours where there are some', () => {
    setup({ strokeWidth: 'none', textColor: '#ff0000', strokeColor: '#00ff00', textAlignY: 'top' });
    expect(grid().style.border).toBe('');
    expect(grid().style.color).toBe('rgb(255, 0, 0)');
  });

  it('draws a table with no rows', () => {
    setup({ cells: [], textAlignY: 'bottom' });
    expect(grid().getAttribute('aria-colcount')).toBe('0');
  });

  it('frames the column the editor highlights', () => {
    setup({}, {}, Highlighted);
    const frame = document.querySelector<HTMLElement>('[data-table-highlight]')!;
    expect(frame.style.border).toBe('2px solid rgb(1, 2, 3)');
    expect(frame.style.gridColumn).toBe('2');
    expect(grid().style.border).toBe('');
  });
});

describe('the Table animation', () => {
  it('restarts the grid when it changes, and leaves it alone while it does not', () => {
    const { again } = setup({ animation: 'rows' }, {}, Animated);
    const first = grid();
    again({ animation: 'rows', width: 300 });
    expect(grid()).toBe(first);
    again({ animation: 'columns' });
    expect(grid()).not.toBe(first);
    expect(grid().className).toContain('anim-columns');
  });
});

describe('the column and row menus', () => {
  const options = (axis: 'Column' | 'Row') =>
    screen.queryAllByRole('button', { name: `${axis} options` });

  it('show their triggers for the hovered cell, and a while after it is left', () => {
    setup();
    expect(options('Column')).toHaveLength(0);
    fireEvent.mouseEnter(cell(1));
    expect([options('Column').length, options('Row').length]).toEqual([1, 1]);
    fireEvent.mouseLeave(grid());
    // Reaching a trigger keeps it.
    fireEvent.mouseEnter(options('Column')[0]!.parentElement!);
    act(() => void vi.advanceTimersByTime(300));
    expect(options('Column')).toHaveLength(1);
    fireEvent.mouseEnter(options('Row')[0]!.parentElement!);
    fireEvent.mouseLeave(grid());
    act(() => void vi.advanceTimersByTime(300));
    expect(options('Column')).toHaveLength(0);
  });

  it('open from their triggers, one at a time, and close on a press elsewhere', () => {
    setup();
    fireEvent.mouseEnter(cell(0));
    press(options('Column')[0]!);
    expect(screen.getByRole('menuitem', { name: 'Insert Left' })).toBeTruthy();
    press(options('Row')[0]!);
    expect(screen.getByRole('menuitem', { name: 'Insert Above' })).toBeTruthy();
    act(() => void fireEvent.pointerDown(screen.getByRole('menu')));
    expect(screen.queryByRole('menu')).not.toBeNull();
    act(() => void fireEvent.pointerDown(document.body));
    expect(screen.queryByRole('menu')).toBeNull();
    press(options('Row')[0]!);
    press(options('Row')[0]!);
    expect(screen.queryByRole('menu')).toBeNull();
  });

  it('change the table, and close with the selection or on Escape', () => {
    const { onCommitTable, again } = setup();
    fireEvent.mouseEnter(cell(0));
    press(options('Column')[0]!);
    press(screen.getByRole('menuitem', { name: 'Delete Column' }));
    expect(onCommitTable).toHaveBeenCalledWith('t', { cells: [['b'], ['d']] });
    press(options('Column')[0]!);
    act(() => void fireEvent.keyDown(screen.getByRole('menu'), { key: 'Escape' }));
    expect(screen.queryByRole('menu')).toBeNull();
    press(options('Column')[0]!);
    again({}, { isSelected: false });
    again();
    expect(screen.queryByRole('menu')).toBeNull();
  });

  it('stay away from a reader, a Participant and a locked table', () => {
    for (const [over, props] of [
      [{}, { readOnly: true }],
      [{}, { cellsOnly: true }],
      [{ locked: true }, {}],
      [{}, { isSelected: false }],
    ] as const) {
      setup(over, props);
      const cells = screen.getAllByRole('cell');
      fireEvent.mouseEnter(cells.at(-1)!);
      expect(options('Column')).toHaveLength(0);
    }
  });
});

describe('the cell menu', () => {
  const open = (props = {}) => {
    const s = setup({}, props);
    act(() => void fireEvent.contextMenu(cell(0)));
    return s;
  };

  it('previews over the selected cells, marks them, and closes', () => {
    const { onCommitTable } = open();
    press(screen.getByText('preview'));
    expect(cell(0).dataset.preview).toBe('{"bg":"#fff"}');
    press(screen.getByText('mark'));
    expect(onCommitTable).toHaveBeenCalledWith('t', {
      cells: [
        ['x', 'b'],
        ['c', 'd'],
      ],
    });
    press(screen.getByText('close'));
    expect(screen.queryByRole('dialog')).toBeNull();
  });
});

describe('a cell being edited', () => {
  it('waits for a cell that mounts no editor', () => {
    const Bare = createTableView<Table, string>({
      ...parts,
      CellView: ({ r, c, ctx }) => <i role="cell" onClick={() => ctx.beginEdit(r, c)} />,
      useAnimation: useStillTable,
    });
    setup({}, {}, Bare);
    press(cell(0));
    expect(document.activeElement).toBe(document.body);
  });

  it('opens on a typed letter with the caret after it, and closes when its row goes', () => {
    const { again } = setup();
    press(cell(3));
    act(() => void fireEvent.keyDown(document, { key: 'q' }));
    const editor = document.querySelector('[contenteditable]')!;
    expect(editor.textContent).toBe('q');
    expect(window.getSelection()!.isCollapsed).toBe(true);
    again({ cells: [['a', 'b']] });
    expect(document.querySelector('[contenteditable]')).toBeNull();
  });
});

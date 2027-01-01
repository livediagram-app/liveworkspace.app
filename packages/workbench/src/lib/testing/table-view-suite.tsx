import { act, fireEvent, render, screen } from '@testing-library/react';
import type { ComponentType } from 'react';
import { describe, expect, it, vi } from 'vitest';
import type { TableViewProps, ViewedTable } from '../../components/canvas/TableView';

/** An editor's own table, whose element type the shared one stands in for here. */
const shared = (TableView: ComponentType<never>) =>
  TableView as ComponentType<TableViewProps<ViewedTable, unknown>>;

const table = (animation?: string) =>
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
  }) satisfies ViewedTable & { animation?: string };

/** Writing in a table's cells, over an editor's own binding of the table. */
export function describeTableEditing(
  View: ComponentType<never>,
  // Whether the editor's tables take a Table animation (liveplanner's do not).
  { animates }: { animates: boolean },
): void {
  const TableView = shared(View);
  const view = (element: ViewedTable) => (
    <TableView
      element={element}
      isSelected
      readOnly={false}
      tabSummaries={[]}
      onCommitTable={vi.fn()}
    />
  );

  if (animates)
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
}

/** The column and row menu. The test file makes the screen a phone's (`vi.mock` of `useIsMobileViewport`), which keeps
 *  the triggers on screen without a hover. */
export function describeTableAxisMenu(
  View: ComponentType<never>,
  // The items the editor's column menu ends with, after the shared ones.
  columnItems: string[] = [],
): void {
  const TableView = shared(View);
  // docs/specs/004-interface-design/menus.md: the column / row ⋯ menu is a command menu.
  describe('TableView column and row menu', () => {
    it('opens as a menu of items, takes focus, and closes on Escape back to its trigger', async () => {
      render(
        <TableView
          element={table()}
          isSelected
          readOnly={false}
          tabSummaries={[]}
          onCommitTable={vi.fn()}
        />,
      );
      const trigger = screen.getAllByRole('button', { name: 'Column options' })[0]!;
      expect(trigger.getAttribute('aria-haspopup')).toBe('menu');
      trigger.focus();
      act(() => {
        fireEvent.click(trigger);
      });
      const menu = await screen.findByRole('menu');
      expect(trigger.getAttribute('aria-expanded')).toBe('true');
      const items = screen.getAllByRole('menuitem').map((i) => i.textContent);
      expect(items).toEqual([
        'Insert Left',
        'Insert Right',
        'Move Left',
        'Move Right',
        'Delete Column',
        ...columnItems,
      ]);
      // The first column cannot move left: still an item (the arrow keys reach it), marked disabled.
      expect(
        screen.getByRole('menuitem', { name: 'Move Left' }).getAttribute('aria-disabled'),
      ).toBe('true');
      expect(menu.contains(document.activeElement)).toBe(true);
      act(() => {
        fireEvent.keyDown(document.activeElement!, { key: 'Escape' });
      });
      expect(screen.queryByRole('menu')).toBeNull();
      expect(document.activeElement).toBe(trigger);
    });
  });
}

/** The size of each track, from the sizes a table stores. */
export function describeGridTracks(
  gridTrackTemplate: (count: number, sizes?: (number | null)[]) => string,
): void {
  // Column/row track sizing for the table element: pinned widths/heights
  // (set by dragging a divider) render as explicit px; the rest stay
  // `minmax(0, 1fr)` so they share the remaining space evenly.
  describe('gridTrackTemplate', () => {
    it('makes every track flexible when no sizes are pinned', () => {
      expect(gridTrackTemplate(3)).toBe('minmax(0, 1fr) minmax(0, 1fr) minmax(0, 1fr)');
      expect(gridTrackTemplate(2, undefined)).toBe('minmax(0, 1fr) minmax(0, 1fr)');
    });

    it('pins explicit px tracks and leaves nulls flexible', () => {
      expect(gridTrackTemplate(3, [120, null, 80])).toBe('120px minmax(0, 1fr) 80px');
    });

    it('treats a short sizes array as flexible past its end', () => {
      expect(gridTrackTemplate(3, [120])).toBe('120px minmax(0, 1fr) minmax(0, 1fr)');
    });

    it('ignores sizes beyond the track count', () => {
      expect(gridTrackTemplate(1, [50, 60, 70])).toBe('50px');
    });

    it('returns an empty string for zero tracks', () => {
      expect(gridTrackTemplate(0)).toBe('');
    });
  });
}

// @vitest-environment jsdom
import { renderHook } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { createTable, type Element, type Tab, type TableElement } from '@liveknowledge/document';
import { useSelectionEditing } from './useSelectionEditing';

// liveworkspace/docs/specs/011-workbench/two-people-one-element.md: a cell is committed onto the table as it is now.

function setup(el: Element) {
  let elements: Element[] = [el];
  const tab = { id: 't', name: 'Tab 1', elements } as Tab;
  const { result } = renderHook(() =>
    useSelectionEditing({
      readSelection: () => ({ selectedId: null, multiSelectedIds: new Set() }) as never,
      isReadOnly: false,
      tabLocked: false,
      layerInertIds: new Set(),
      adoptLayerName: vi.fn(),
      formatSourceId: null,
      formatToolActive: false,
      documentName: 'Doc',
      tabs: [tab],
      activeTab: tab,
      editingId: null,
      commit: (fn) => {
        elements = fn(elements);
      },
      discardLastStep: vi.fn(),
      tickTabs: vi.fn(),
      applyFormatFromSource: vi.fn(),
      lockedByOther: () => false,
      set: {
        setFormatSourceId: vi.fn(),
        setSelectedId: vi.fn(),
        setEditingId: vi.fn(),
        setEditCursorAtEnd: vi.fn(),
        setMultiSelectedIds: vi.fn(),
        setDocumentName: vi.fn(),
        setContextMenu: vi.fn(),
      },
    }),
  );
  return {
    editing: result.current,
    table: () => elements[0] as TableElement,
    arrives: (el: Element) => {
      elements = [el];
    },
  };
}

describe('commitTable', () => {
  it('keeps the words someone else put in another cell since this table was drawn', () => {
    const base = createTable(40, 60);
    const cell = (row: number, text: string) =>
      base.cells.map((cells, r) => (r === row ? [text, ...cells.slice(1)] : cells));
    const s = setup(base);
    s.arrives({ ...base, cells: cell(2, 'theirs') });
    s.editing.commitTable(base.id, { cells: cell(1, 'mine') });
    expect(s.table().cells[1]![0]).toBe('mine');
    expect(s.table().cells[2]![0]).toBe('theirs');
  });
});

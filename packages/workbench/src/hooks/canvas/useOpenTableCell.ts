'use client';

import { useLayoutEffect, useRef, type Dispatch, type RefObject, type SetStateAction } from 'react';
import { followCell } from '../../lib/open-row';
import { useToast } from '../ui/useToast';

type Cell = { r: number; c: number } | null;

export const CELL_TAKEN_AWAY =
  'Someone deleted the row or column you were typing in, so what you typed there was not kept.';

/** Keeps a table's open cell and its selected cells on the cells they were opened on while somebody else adds, moves or
 *  deletes rows and columns around them (liveworkspace/docs/specs/011-workbench/label-editor.md "Someone else's change
 *  under an open editor"). Returns what an open cell should save: its typed text, or null when nothing was typed. */
export function useOpenTableCell({
  cells,
  editing,
  setEditing,
  selectedCell,
  setSelectedCell,
  extraCells,
  setExtraCells,
  editorRef,
  initialTextRef,
  typeToEditRef,
}: {
  cells: string[][];
  editing: Cell;
  setEditing: Dispatch<SetStateAction<Cell>>;
  selectedCell: Cell;
  setSelectedCell: Dispatch<SetStateAction<Cell>>;
  // "r:c" keys, as the selection keeps them.
  extraCells: ReadonlySet<string>;
  setExtraCells: Dispatch<SetStateAction<Set<string>>>;
  editorRef: RefObject<HTMLDivElement | null>;
  // The text the cell editor opens with, and whether the caret goes after it.
  initialTextRef: RefObject<string>;
  typeToEditRef: RefObject<boolean>;
}): (typed: string) => string | null {
  const toast = useToast();
  // The table as it was last drawn, and the open cell's own text when it was opened.
  const seen = useRef<{ cells: string[][]; editing: Cell; opened: string }>({
    cells,
    editing: null,
    opened: '',
  });
  const textToSave = (typed: string) =>
    typed === initialTextRef.current && typed === seen.current.opened ? null : typed;

  useLayoutEffect(() => {
    const was = seen.current;
    const sameEdit = was.editing === editing;
    seen.current = {
      cells,
      editing,
      opened: sameEdit ? was.opened : editing ? (cells[editing.r]?.[editing.c] ?? '') : '',
    };
    if (was.cells === cells) return;
    if (selectedCell) {
      const to = followCell(was.cells, cells, selectedCell);
      if (to?.r !== selectedCell.r || to.c !== selectedCell.c) setSelectedCell(to);
    }
    if (extraCells.size > 0) {
      const moved = [...extraCells].flatMap((key) => {
        const [r, c] = key.split(':').map(Number);
        const to = followCell(was.cells, cells, { r: r ?? 0, c: c ?? 0 });
        return to ? [`${to.r}:${to.c}`] : [];
      });
      if (moved.some((key) => !extraCells.has(key)) || moved.length !== extraCells.size)
        setExtraCells(new Set(moved));
    }
    if (!editing || !sameEdit) return;
    const to = followCell(was.cells, cells, editing);
    if (to?.r === editing.r && to.c === editing.c) return;
    const typed = editorRef.current?.textContent ?? '';
    if (to) {
      // The editor opens again on the cell where it went, holding what was typed so far, the caret after it.
      initialTextRef.current = typed;
      typeToEditRef.current = true;
    } else if (typed !== initialTextRef.current || typed !== was.opened) {
      toast.warning(CELL_TAKEN_AWAY);
    }
    setEditing(to);
  }, [
    cells,
    editing,
    setEditing,
    selectedCell,
    setSelectedCell,
    extraCells,
    setExtraCells,
    editorRef,
    initialTextRef,
    typeToEditRef,
    toast,
  ]);
  return textToSave;
}

'use client';

// A column's settings on a Rows board (docs/specs/026-plan/board-layouts.md "Column settings in Rows"): Columns'
// column heads are not drawn, so this takes the column settings requests (Configure Board's Columns list, Add Column,
// a section head's cog or right-click; column-settings-request.ts) and opens the same PlanColumnPopover, hung from the
// column's section head when the board is sectioned by column, else from the board's headings line.
import { useEffect, useState, type RefObject } from 'react';
import {
  subscribeColumnSettingsRequest,
  takeColumnSettingsRequestOf,
} from '../column-settings-request';
import { columnSettingsHandlers } from '../PlanBoardColumnHeads';
import { PlanColumnPopover } from '../PlanColumnPopover';
import type { PlanBoardViewValues } from '../plan-board-view-values';

// The element a column's settings hang from: its section head's cog, else its head, else the headings line, else
// the board's rows root.
export function rowsColumnAnchor(root: HTMLElement | null, columnId: string): HTMLElement | null {
  if (!root) return null;
  const head = root.querySelector<HTMLElement>(`[data-section-column="${CSS.escape(columnId)}"]`);
  return (
    head?.querySelector<HTMLElement>('[data-section-cog]') ??
    head ??
    root.querySelector<HTMLElement>('[data-rows-headings]') ??
    root
  );
}

export function RowsColumnSettings({
  v,
  rootRef,
}: {
  v: PlanBoardViewValues;
  rootRef: RefObject<HTMLElement | null>;
}) {
  const { setup, setUpHere, projection } = v;
  const [open, setOpen] = useState<{ columnId: string; fresh: boolean } | null>(null);
  const ids = setup.columns.map((c) => c.id).join('\u0000');
  useEffect(() => {
    if (!setUpHere) return;
    const take = () => {
      for (const id of ids.split('\u0000')) {
        const request = takeColumnSettingsRequestOf(id);
        if (request) {
          setOpen({ columnId: id, fresh: request.fresh });
          return;
        }
      }
    };
    take();
    return subscribeColumnSettingsRequest(take);
  }, [ids, setUpHere]);
  const column = open ? setup.columns.find((c) => c.id === open.columnId) : undefined;
  if (!open || !column) return null;
  const { onRestoreColumn: _r, ...handlers0 } = columnSettingsHandlers(v, column.id);
  const handlers = { ...handlers0, onRestoreColumn: _r };
  const count = projection.columns.find((c) => c.column.id === column.id)?.count ?? 0;
  return (
    <PlanColumnPopover
      getAnchor={() => rowsColumnAnchor(rootRef.current, column.id)}
      setup={setup}
      column={column}
      selectName={open.fresh}
      cardCount={count}
      {...handlers}
      onRestore={handlers.onRestoreColumn}
      onClose={(restoreFocus) => {
        const anchor = rowsColumnAnchor(rootRef.current, column.id);
        setOpen(null);
        // Back to the cog that opened it; the headings line is no place for focus.
        if (restoreFocus && anchor?.matches('button')) anchor.focus();
      }}
    />
  );
}

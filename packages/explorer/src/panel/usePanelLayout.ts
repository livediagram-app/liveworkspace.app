'use client';

// Where the editors' panel's widgets sit (liveworkspace/docs/specs/004-index/one-explorer.md "The editors' panel: a mini
// dashboard"), as Home's layout store (home/useHomeLayout.ts) keeps a guest's: in this browser (ui/storage), under a
// key of its own per person, so each person on a shared browser keeps theirs and it never mixes with Home's or a
// space's. There is no edit mode (Work Tracker 2039): each change from a widget's menu, Add Widget or a widget's own
// Change or Remove is saved at once, and the panel's Undo puts the layout before it back. Nothing is read or written
// over the network: the panel opens with nothing to wait for.

import { useCallback, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { readStored, writeStored } from '../ui/storage';
import { useBrowserValue } from '../ui/useChanged';
import { sameLayout } from '../explorer/home/dashboard';
import {
  isDefaultPanel,
  normalisePanelColumns,
  PANEL_COLUMNS_DEFAULT,
  type PanelColumns,
} from './panel-layout';

/** The panel's layout key for a person (a guest's is `guest`). */
export const panelLayoutKey = (viewerId: string | null) =>
  `liveworkspace:explorer-panel-layout:${viewerId ?? 'guest'}`;

export type PanelLayoutState = {
  /** The saved layout, which the panel draws. */
  columns: PanelColumns;
  /** Saves a whole layout at once (a move, an Undo). */
  set: (next: PanelColumns) => void;
  /** Saves the layout `fn` makes of the saved one (Add Widget, a Remove, a Change Folder). */
  update: (fn: (columns: PanelColumns) => PanelColumns) => void;
  /** Saves the default. */
  reset: () => void;
  isDefault: boolean;
};

export const freshPanelColumns = (): PanelColumns => ({
  main: [...PANEL_COLUMNS_DEFAULT.main],
  side: [...PANEL_COLUMNS_DEFAULT.side],
});

export function usePanelLayout(viewerId: string | null): PanelLayoutState {
  const key = panelLayoutKey(viewerId);
  const raw = useBrowserValue(
    useCallback(() => readStored(key), [key]),
    null,
  );
  // What this panel saved last, for this person: shown at once.
  const [mine, setMine] = useState<{ key: string; columns: PanelColumns } | null>(null);
  const columns = useMemo<PanelColumns>(() => {
    if (mine?.key === key) return mine.columns;
    if (!raw) return freshPanelColumns();
    try {
      return normalisePanelColumns(JSON.parse(raw));
    } catch {
      return freshPanelColumns();
    }
  }, [mine, key, raw]);

  // Read when a change lands, not when it was made: an Undo's toast holds `set` long after this render.
  // `latestRef` also takes a change at once, so two in one handler build on each other.
  const latestRef = useRef(columns);
  useLayoutEffect(() => {
    latestRef.current = columns;
  });
  const set = useCallback(
    (next: PanelColumns) => {
      if (sameLayout(next, latestRef.current)) return;
      latestRef.current = next;
      setMine({ key, columns: next });
      writeStored(key, JSON.stringify(next));
    },
    [key],
  );
  const update = useCallback(
    (fn: (columns: PanelColumns) => PanelColumns) => set(fn(latestRef.current)),
    [set],
  );
  const reset = useCallback(() => set(freshPanelColumns()), [set]);
  return { columns, set, update, reset, isDefault: isDefaultPanel(columns) };
}

'use client';

// Where the editors' panel's widgets sit (liveworkspace/docs/specs/004-index/one-explorer.md "The editors' panel: a mini
// dashboard"), as Home's layout store (home/useHomeLayout.ts) keeps a guest's: in this browser (ui/storage), under a
// key of its own per person, so each person on a shared browser keeps theirs and it never mixes with Home's or a
// space's. Two ways change it, and they share every step (Work Tracker 2039 and 2053): a widget's menu saves each
// change at once (the panel's Undo puts the layout before it back), and Edit Widgets lays the same changes on a draft
// that Done saves and Cancel (Escape) drops. `set`, `update` and `reset` go to the draft while Edit Widgets is on,
// else straight to the saved layout. Nothing is read or written over the network: the panel opens with nothing to wait
// for.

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
  /** What the panel draws: the draft while Edit Widgets is on, else the saved layout. */
  columns: PanelColumns;
  /** Edit Widgets is on: changes go to a draft. */
  editing: boolean;
  /** Turns Edit Widgets on, the draft starting as the saved layout. */
  start: () => void;
  /** Saves the draft and turns Edit Widgets off. */
  done: () => void;
  /** Drops the draft and turns Edit Widgets off. */
  cancel: () => void;
  /** Lays a whole layout in place (a move, a drag, an Undo): the draft while editing, else saved at once. */
  set: (next: PanelColumns) => void;
  /** Lays the layout `fn` makes of the one drawn (Add Widget, a Remove, a Change Folder), as `set` does. */
  update: (fn: (columns: PanelColumns) => PanelColumns) => void;
  /** Lays the default, as `set` does. */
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
  const settled = useMemo<PanelColumns>(() => {
    if (mine?.key === key) return mine.columns;
    if (!raw) return freshPanelColumns();
    try {
      return normalisePanelColumns(JSON.parse(raw));
    } catch {
      return freshPanelColumns();
    }
  }, [mine, key, raw]);
  const [draft, setDraft] = useState<PanelColumns | null>(null);
  const columns = draft ?? settled;

  // Read when a change lands, not when it was made: an Undo's toast holds `set` long after this render. The refs also
  // take a change at once, so two in one handler build on each other.
  const settledRef = useRef(settled);
  const draftRef = useRef<PanelColumns | null>(draft);
  useLayoutEffect(() => {
    settledRef.current = settled;
    draftRef.current = draft;
  });
  const persist = useCallback(
    (next: PanelColumns) => {
      if (sameLayout(next, settledRef.current)) return;
      settledRef.current = next;
      setMine({ key, columns: next });
      writeStored(key, JSON.stringify(next));
    },
    [key],
  );
  const set = useCallback(
    (next: PanelColumns) => {
      if (draftRef.current) {
        draftRef.current = next;
        setDraft(next);
      } else persist(next);
    },
    [persist],
  );
  const update = useCallback(
    (fn: (columns: PanelColumns) => PanelColumns) =>
      set(fn(draftRef.current ?? settledRef.current)),
    [set],
  );
  const reset = useCallback(() => set(freshPanelColumns()), [set]);
  const start = useCallback(() => {
    draftRef.current = settledRef.current;
    setDraft(settledRef.current);
  }, []);
  const cancel = useCallback(() => {
    draftRef.current = null;
    setDraft(null);
  }, []);
  const done = useCallback(() => {
    const next = draftRef.current;
    draftRef.current = null;
    setDraft(null);
    if (next) persist(next);
  }, [persist]);
  return {
    columns,
    editing: draft !== null,
    start,
    done,
    cancel,
    set,
    update,
    reset,
    isDefault: isDefaultPanel(columns),
  };
}

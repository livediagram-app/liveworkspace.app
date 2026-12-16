'use client';

// Where the editors' panel's widgets sit, and Edit Widgets (liveworkspace/docs/specs/004-index/one-explorer.md "The
// editors' panel: a mini dashboard"), as Home's layout store (home/useHomeLayout.ts) keeps a guest's: in this browser
// (ui/storage), under a key of its own per person, so each person on a shared browser keeps theirs and it never mixes
// with Home's or a space's. While editing, moves change a draft only: Done saves it, Cancel (Escape) drops it, and Reset
// puts the default in the draft. Nothing is read or written over the network: the panel opens with nothing to wait for.

import { useCallback, useMemo, useState } from 'react';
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
  /** What the panel draws: the draft while editing, else the saved layout. */
  columns: PanelColumns;
  editing: boolean;
  start: () => void;
  /** Lays a moved draft in place (the grips' drags and keys). */
  change: (next: PanelColumns) => void;
  /** The draft while editing, else saved at once (Add Widget, a widget's own Remove or Change Folder). */
  update: (fn: (columns: PanelColumns) => PanelColumns) => void;
  done: () => void;
  cancel: () => void;
  reset: () => void;
  isDefault: boolean;
};

const fresh = (): PanelColumns => ({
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
    if (!raw) return fresh();
    try {
      return normalisePanelColumns(JSON.parse(raw));
    } catch {
      return fresh();
    }
  }, [mine, key, raw]);
  const [draft, setDraft] = useState<PanelColumns | null>(null);
  const editing = draft !== null;

  const persist = useCallback(
    (next: PanelColumns) => {
      if (sameLayout(next, settled)) return;
      setMine({ key, columns: next });
      writeStored(key, JSON.stringify(next));
    },
    [settled, key],
  );
  const start = useCallback(() => setDraft(settled), [settled]);
  const cancel = useCallback(() => setDraft(null), []);
  const reset = useCallback(() => setDraft(fresh()), []);
  const change = useCallback((next: PanelColumns) => setDraft(next), []);
  const done = useCallback(() => {
    if (!draft) return;
    setDraft(null);
    persist(draft);
  }, [draft, persist]);
  const update = useCallback(
    (fn: (columns: PanelColumns) => PanelColumns) => {
      if (draft) setDraft(fn(draft));
      else persist(fn(settled));
    },
    [draft, settled, persist],
  );
  const columns = draft ?? settled;
  return {
    columns,
    editing,
    start,
    change,
    update,
    done,
    cancel,
    reset,
    isDefault: isDefaultPanel(columns),
  };
}

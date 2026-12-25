'use client';

// Where a space's Dashboard widgets sit, and its Edit Layout (liveworkspace/docs/specs/004-index/one-explorer.md "One
// set of widgets", owner 2026-12-12), as Home's: moves change a draft, Done saves it, Cancel (Escape) drops it, Reset
// puts the default in the draft. Each person's own view of each space: signed in, kept in the account's shared settings
// (`spaceLayouts`, @liveworkspace/settings/space-layouts) through the host, so it follows them to every device and app;
// with no host (a guest, an app that keeps no settings) in this browser.

import { useCallback, useContext, useMemo, useState } from 'react';
import {
  PERSONAL_SPACE,
  readSpaceLayouts,
  withSpaceLayout,
} from '@liveworkspace/settings/space-layouts';
import { readStored, writeStored } from '../../ui/storage';
import { useBrowserValue } from '../../ui/useChanged';
import { useExplorer } from '../context';
import { normaliseSpaceColumns, sameColumns, type SpaceColumns } from './space-layout';
import { SpaceLayoutsContext } from './space-layouts-context';

export type { SpaceLayoutsHost } from './space-layouts-context';

const LOCAL_KEY = 'liveworkspace:explorer-space-layouts';
const readLocalRaw = () => readStored(LOCAL_KEY);

export type SpaceLayoutState = {
  columns: SpaceColumns;
  editing: boolean;
  /** Whether the saved layout is known: until then there is nothing to arrange, as saving would write over it. */
  ready: boolean;
  start: () => void;
  change: (next: SpaceColumns) => void;
  /** The draft while editing, else saved at once. */
  update: (fn: (columns: SpaceColumns) => SpaceColumns) => void;
  done: () => void;
  cancel: () => void;
  reset: () => void;
  isDefault: boolean;
};

/** `team`: the space (null for My Work); `fallback`: its default, the Dashboard as it always was. */
export function useSpaceLayout(team: string | null, fallback: SpaceColumns): SpaceLayoutState {
  const host = useContext(SpaceLayoutsContext);
  const { toast } = useExplorer();
  const space = team ?? PERSONAL_SPACE;
  const localRaw = useBrowserValue(readLocalRaw, null);
  const local = useMemo(() => {
    if (host || !localRaw) return {};
    try {
      return readSpaceLayouts(JSON.parse(localRaw));
    } catch {
      return {};
    }
  }, [host, localRaw]);
  const stored = (host ? host.layouts : local)?.[space] ?? null;
  // What this page saved last for this space: shown at once, whatever the next read says.
  const [mine, setMine] = useState<{ space: string; columns: SpaceColumns } | null>(null);
  const settled = useMemo<SpaceColumns>(() => {
    if (mine?.space === space) return mine.columns;
    return stored ? normaliseSpaceColumns(stored.columns) : fallback;
  }, [mine, space, stored, fallback]);
  const [draft, setDraft] = useState<{ space: string; columns: SpaceColumns } | null>(null);
  const editing = draft?.space === space;
  const ready = !host || host.layouts !== null || mine?.space === space;

  const persist = useCallback(
    (next: SpaceColumns) => {
      if (sameColumns(next, settled)) return;
      setMine({ space, columns: next });
      const isDefault = sameColumns(next, fallback);
      if (host) {
        void host.save(space, isDefault ? null : next).then((kept) => {
          if (!kept) toast.error('Couldn’t save this Dashboard’s layout. It is kept on this page.');
        });
        return;
      }
      writeStored(
        LOCAL_KEY,
        JSON.stringify(withSpaceLayout(local, space, isDefault ? null : next, Date.now())),
      );
    },
    [settled, space, fallback, host, local, toast],
  );
  const start = useCallback(() => setDraft({ space, columns: settled }), [space, settled]);
  const cancel = useCallback(() => setDraft(null), []);
  const reset = useCallback(() => setDraft({ space, columns: fallback }), [space, fallback]);
  const change = useCallback((next: SpaceColumns) => setDraft({ space, columns: next }), [space]);
  const done = useCallback(() => {
    if (!editing || !draft) return;
    setDraft(null);
    persist(draft.columns);
  }, [editing, draft, persist]);
  const update = useCallback(
    (fn: (columns: SpaceColumns) => SpaceColumns) => {
      if (editing && draft) setDraft({ space, columns: fn(draft.columns) });
      else persist(fn(settled));
    },
    [editing, draft, space, settled, persist],
  );
  const columns = editing && draft ? draft.columns : settled;
  return {
    columns,
    editing,
    ready,
    start,
    change,
    update,
    done,
    cancel,
    reset,
    isDefault: sameColumns(columns, fallback),
  };
}

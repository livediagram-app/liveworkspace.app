'use client';

// The open card's history (docs/specs/026-plan/items.md "History", blueprint item-store.md "History"): read when its
// panel shows activity, and again, after a short pause, whenever the card changes (its `rev` moves: someone's write,
// or yours) or this screen writes its history without changing it (a session's Skip). An answer for a card no longer
// shown is dropped. An offline plan keeps none ('offline').

import { useEffect, useRef, useState } from 'react';
import type { ItemHistoryEntry } from '@liveplanner/items';
import { fetchItemHistory } from '@/lib/api/item-history';
import { onHistoryWritten } from '@/lib/api/history-written';
import type { ItemsScope } from '@/lib/api/items';
import { debugLog } from '@liveworkspace/workbench/lib/debug-log';

// A burst of writes to the card (a drag, a run of field edits) reads its history once.
export const ITEM_HISTORY_REFETCH_MS = 400;

export type CardHistoryStatus = 'idle' | 'loading' | 'ready' | 'error' | 'offline';

export type CardHistory = {
  status: CardHistoryStatus;
  entries: readonly ItemHistoryEntry[];
  // Every state the card has been in, read before the entries are grouped (the status track's ticks).
  visited: readonly string[];
  retry: () => void;
};

const NONE: readonly ItemHistoryEntry[] = [];
const NO_STATES: readonly string[] = [];

export function useCardHistory(opts: {
  scope: ItemsScope | null;
  itemId: string;
  rev: number;
  enabled: boolean;
}): CardHistory {
  const { scope, itemId, rev, enabled } = opts;
  const [state, setState] = useState<{
    status: CardHistoryStatus;
    entries: readonly ItemHistoryEntry[];
    visited: readonly string[];
  }>({ status: 'idle', entries: NONE, visited: NO_STATES });
  const [attempt, setAttempt] = useState(0);
  // Bumped when this card's history is written without its `rev` moving: read again, after the pause.
  const [written, setWritten] = useState(0);
  useEffect(() => {
    if (!enabled) return;
    return onHistoryWritten((id) => {
      if (id === itemId) setWritten((n) => n + 1);
    });
  }, [enabled, itemId]);
  // Whether this card's history has been read once: the first read goes at once, later ones after the pause.
  const readFor = useRef<string | null>(null);

  useEffect(() => {
    if (!enabled || !scope) return;
    let live = true;
    const first = readFor.current !== itemId;
    const read = () => {
      readFor.current = itemId;
      if (first)
        setState((s) =>
          s.status === 'ready' ? s : { status: 'loading', entries: NONE, visited: NO_STATES },
        );
      fetchItemHistory(scope, itemId).then(
        (answer) => {
          if (!live) return;
          setState(
            answer === 'offline'
              ? { status: 'offline', entries: NONE, visited: NO_STATES }
              : { status: 'ready', entries: answer.entries, visited: answer.visited },
          );
        },
        (error: unknown) => {
          if (!live) return;
          debugLog('[items] items.history.failed', { error: String(error) });
          setState((s) =>
            s.status === 'ready' ? s : { status: 'error', entries: NONE, visited: NO_STATES },
          );
        },
      );
    };
    const timer = first ? null : setTimeout(read, ITEM_HISTORY_REFETCH_MS);
    if (first) read();
    return () => {
      live = false;
      if (timer) clearTimeout(timer);
    };
  }, [enabled, scope, itemId, rev, attempt, written]);

  return {
    status: enabled && scope ? state.status : 'idle',
    entries: enabled && scope ? state.entries : NONE,
    visited: enabled && scope ? state.visited : NO_STATES,
    retry: () => {
      readFor.current = null;
      setAttempt((n) => n + 1);
    },
  };
}

'use client';

// A verb pressed on one row of the Inbox's reading pane. The pane is one component patched in place, so a press can
// finish after the choice has moved on: what is out and what failed are kept by row, never shown on another.

import { useCallback, useMemo, useRef, useState } from 'react';

type Press<V, F> = { busy: V | null; failed: F | null };

export type RowPress<V, F> = Press<V, F> & {
  /** Starts a verb on the row on show; null while one of its own is out. Answers how to end it: with why it failed, or
   *  with nothing. */
  start: (verb: V) => ((failed?: F) => void) | null;
};

export function useRowPress<V, F>(key: string): RowPress<V, F> {
  const [rows, setRows] = useState<ReadonlyMap<string, Press<V, F>>>(() => new Map());
  const out = useRef(new Set<string>());
  // A failure read once is not shown again; one that came after the choice moved on waits for the row.
  const [shown, setShown] = useState(key);
  if (shown !== key) {
    setShown(key);
    if (rows.get(shown)?.failed) setRows(without(rows, shown));
  }
  const start = useCallback(
    (verb: V) => {
      if (out.current.has(key)) return null;
      out.current.add(key);
      setRows((now) => new Map(now).set(key, { busy: verb, failed: null }));
      return (failed?: F) => {
        out.current.delete(key);
        setRows((now) =>
          failed === undefined ? without(now, key) : new Map(now).set(key, { busy: null, failed }),
        );
      };
    },
    [key],
  );
  const { busy = null, failed = null } = rows.get(key) ?? {};
  return useMemo(() => ({ busy, failed, start }), [busy, failed, start]);
}

function without<V>(map: ReadonlyMap<string, V>, key: string): ReadonlyMap<string, V> {
  const next = new Map(map);
  next.delete(key);
  return next;
}

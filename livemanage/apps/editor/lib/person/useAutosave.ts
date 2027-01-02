'use client';

// Saves what is being written a moment after typing stops, one save at a time, each on the version it was made from.
// When someone else saved first, nothing is overwritten: what was typed is kept, and the writer chooses.
import { tellOfLeaving } from '@liveworkspace/workbench/lib/offline/leaving';
import { isPageGoing, isPageLeaving, onLeaveKeep } from '@liveworkspace/workbench/lib/page-leave';
import { useCallback, useEffect, useEffectEvent, useRef, useState } from 'react';
import type { Refusal } from './client';

const WAIT_MS = 800;

export type Saved<T> = { version: number; value: T };
export type SaveAnswer<T> =
  { ok: true; saved: Saved<T> } | { ok: false; refusal: Refusal; current?: Saved<T> };
type SaveState = 'saved' | 'saving' | 'conflict' | 'failed';

export type Autosave<T> = {
  value: T;
  change: (next: T | ((now: T) => T)) => void;
  state: SaveState;
  /** Why the last save was refused, while `state` is failed. */
  refusal: Refusal | null;
  /** Saves now what is still unsaved, and answers whether everything is safe. */
  flush: () => Promise<boolean>;
  keepMine: () => void;
  useTheirs: () => void;
};

export function useAutosave<T>(
  server: Saved<T>,
  save: (value: T, version: number) => Promise<SaveAnswer<T>>,
): Autosave<T> {
  const [value, setValue] = useState(server.value);
  const [state, setState] = useState<SaveState>('saved');
  const [refusal, setRefusal] = useState<Refusal | null>(null);
  const now = useRef({ value: server.value, version: server.version, dirty: false });
  const theirs = useRef<Saved<T> | null>(null);
  const running = useRef<Promise<boolean> | null>(null);
  const timer = useRef<number | undefined>(undefined);
  const send = useRef(save);
  useEffect(() => {
    send.current = save;
  }, [save]);

  const run = useCallback(async (): Promise<boolean> => {
    while (now.current.dirty) {
      if (theirs.current) return false;
      now.current.dirty = false;
      setState('saving');
      const answer = await send.current(now.current.value, now.current.version);
      if (answer.ok) {
        now.current.version = answer.saved.version;
        continue;
      }
      now.current.dirty = true;
      setRefusal(answer.refusal);
      theirs.current = answer.current ?? null;
      setState(answer.current ? 'conflict' : 'failed');
      return false;
    }
    setRefusal(null);
    setState('saved');
    return true;
  }, []);

  const flush = useCallback(
    async function saveNow(): Promise<boolean> {
      window.clearTimeout(timer.current);
      if (running.current) {
        await running.current;
        return now.current.dirty ? saveNow() : true;
      }
      if (!now.current.dirty) return true;
      if (theirs.current) return false;
      running.current = run().finally(() => {
        running.current = null;
      });
      return running.current;
    },
    [run],
  );

  const change = useCallback(
    (next: T | ((held: T) => T)) => {
      const made = typeof next === 'function' ? (next as (held: T) => T)(now.current.value) : next;
      now.current = { ...now.current, value: made, dirty: true };
      setValue(made);
      window.clearTimeout(timer.current);
      timer.current = window.setTimeout(() => void flush(), WAIT_MS);
    },
    [flush],
  );

  // A newer copy from the server shows at once, unless something here is still to be saved.
  const adopt = useCallback((next: Saved<T>) => {
    now.current = { value: next.value, version: next.version, dirty: false };
    theirs.current = null;
    setValue(next.value);
    setRefusal(null);
    setState('saved');
  }, []);
  const arrived = useEffectEvent(() => {
    if (server.version > now.current.version && !now.current.dirty && !running.current)
      adopt(server);
  });
  useEffect(() => arrived(), [server.version]);

  // Leaving saves what was typed in the last moment.
  useEffect(() => {
    // Heard before this page's own listener, so the save made as it goes waits for nothing (item-moves.ts).
    const untell = onLeaveKeep(tellOfLeaving(isPageLeaving, isPageGoing));
    const leave = () => void flush();
    window.addEventListener('pagehide', leave);
    return () => {
      untell();
      window.removeEventListener('pagehide', leave);
      void flush();
    };
  }, [flush]);

  return {
    value,
    change,
    state,
    refusal,
    flush,
    keepMine: () => {
      if (!theirs.current) return;
      now.current.version = theirs.current.version;
      theirs.current = null;
      void flush();
    },
    useTheirs: () => {
      if (theirs.current) adopt(theirs.current);
    },
  };
}

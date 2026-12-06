// The surfaces' shared reads: who is signed in (asked fresh on opening), and a call's result with its state.
import { useCallback, useEffect, useMemo, useState } from 'react';
import type { Session } from '../background/auth';
import { RpcError } from '../shared/rpc';
import { rpc } from './rpc';

export function useSession(): { session: Session | null; recheck: () => void } {
  const [session, setSession] = useState<Session | null>(null);
  const take = useCallback((next: Session) => {
    if (!next.signedIn) forgetCached();
    setSession(next);
  }, []);
  const recheck = useCallback(() => {
    void rpc.session({ fresh: true }).then(take, () => take({ signedIn: false }));
  }, [take]);
  useEffect(() => {
    // The held token paints at once; the fresh check (two reads over the network) follows and corrects it.
    void rpc.session({}).then(
      (held) => setSession((s) => s ?? held),
      () => undefined,
    );
    recheck();
    // Signing in happens in another tab: look again when the person comes back.
    const onFocus = () => recheck();
    globalThis.addEventListener('focus', onFocus);
    return () => globalThis.removeEventListener('focus', onFocus);
  }, [recheck]);
  return { session, recheck };
}

export type Loaded<T> = {
  data: T | undefined;
  error: RpcError | null;
  loading: boolean;
  reload: () => void;
};

// The extension's own pages keep their last answers (`useLoad`'s `cache`) so a page paints at once and the network
// answer replaces it: localStorage, read synchronously before the first paint, dropped on sign-out. Never in a content
// script, where localStorage is the visited site's.
const CACHE_PREFIX = 'lw-cache:';
const CACHE_MAX_BYTES = 400_000;

function readCached<T>(name: string | undefined): T | undefined {
  if (!name) return undefined;
  try {
    const raw = localStorage.getItem(CACHE_PREFIX + name);
    return raw ? (JSON.parse(raw) as T) : undefined;
  } catch {
    return undefined;
  }
}

function writeCached(name: string | undefined, data: unknown) {
  if (!name) return;
  try {
    const raw = JSON.stringify(data);
    if (raw.length <= CACHE_MAX_BYTES) localStorage.setItem(CACHE_PREFIX + name, raw);
  } catch {
    // Full or unavailable: the page just loads as it did.
  }
}

/** Drops every kept answer: on sign-out, so another account never sees the last one's items. */
export function forgetCached() {
  try {
    for (const k of Object.keys(localStorage))
      if (k.startsWith(CACHE_PREFIX)) localStorage.removeItem(k);
  } catch {
    // Unavailable: nothing was kept.
  }
}

/**
 * `load()`'s answer, again whenever `deps` change; an older answer never overwrites a newer one. With `cache`, a name
 * for this list (the deps folded in by the caller), the last answer shows at once while the new one loads.
 */
export function useLoad<T>(load: () => Promise<T>, deps: unknown[], cache?: string): Loaded<T> {
  const [tick, setTick] = useState(0);
  const key = JSON.stringify([...deps, tick]);
  // The latest answer and the key it answered; a different key reads as loading, keeping the last data on show.
  const [held, setHeld] = useState<{ key: string; data: T | undefined; error: RpcError | null }>(
    () => ({ key: '', data: readCached<T>(cache), error: null }),
  );
  useEffect(() => {
    let live = true;
    load().then(
      (data) => {
        if (!live) return;
        writeCached(cache, data);
        setHeld({ key, data, error: null });
      },
      (e: unknown) =>
        live &&
        setHeld((h) => ({
          key,
          data: h.data,
          error: e instanceof RpcError ? e : new RpcError('failed', String(e)),
        })),
    );
    return () => {
      live = false;
    };
    // oxlint-disable-next-line react-hooks/exhaustive-deps -- the caller names what the load reads, in `key`
  }, [key]);
  // Before this key's answer: its kept one, read once per key, else the last data on show.
  // oxlint-disable-next-line react-hooks/exhaustive-deps -- read again per key: a reload's kept answer is the newest
  const kept = useMemo(() => readCached<T>(cache), [cache, key]);
  return {
    data: held.key === key ? held.data : (kept ?? held.data),
    error: held.key === key ? held.error : null,
    loading: held.key !== key,
    reload: () => setTick((t) => t + 1),
  };
}

/** A value that settles `ms` after its last change: search as the person types. */
export function useDebounced<T>(value: T, ms: number): T {
  const [settled, setSettled] = useState(value);
  useEffect(() => {
    const id = setTimeout(() => setSettled(value), ms);
    return () => clearTimeout(id);
  }, [value, ms]);
  return settled;
}

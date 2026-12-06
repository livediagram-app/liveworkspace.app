// The surfaces' shared reads: who is signed in (asked fresh on opening), and a call's result with its state.
import { useCallback, useEffect, useRef, useState } from 'react';
import type { Session } from '../background/auth';
import { RpcError } from '../shared/rpc';
import { rpc } from './rpc';

export function useSession(): { session: Session | null; recheck: () => void } {
  const [session, setSession] = useState<Session | null>(null);
  const recheck = useCallback(() => {
    void rpc.session({ fresh: true }).then(setSession, () => setSession({ signedIn: false }));
  }, []);
  useEffect(() => {
    recheck();
    // Signing in happens in another tab: look again when the person comes back.
    const onFocus = () => recheck();
    globalThis.addEventListener('focus', onFocus);
    return () => globalThis.removeEventListener('focus', onFocus);
  }, [recheck]);
  return { session, recheck };
}

export type Loaded<T> = { data: T | undefined; error: RpcError | null; loading: boolean; reload: () => void };

/** `load()`'s answer, again whenever `deps` change; an older answer never overwrites a newer one. */
export function useLoad<T>(load: () => Promise<T>, deps: unknown[]): Loaded<T> {
  const [data, setData] = useState<T | undefined>(undefined);
  const [error, setError] = useState<RpcError | null>(null);
  const [loading, setLoading] = useState(true);
  const [tick, setTick] = useState(0);
  const turn = useRef(0);
  useEffect(() => {
    const mine = ++turn.current;
    setLoading(true);
    load().then(
      (value) => {
        if (mine !== turn.current) return;
        setData(value);
        setError(null);
        setLoading(false);
      },
      (e: unknown) => {
        if (mine !== turn.current) return;
        setError(e instanceof RpcError ? e : new RpcError('failed', String(e)));
        setLoading(false);
      },
    );
    // oxlint-disable-next-line react-hooks/exhaustive-deps -- the caller names what the load reads
  }, [...deps, tick]);
  return { data, error, loading, reload: () => setTick((t) => t + 1) };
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

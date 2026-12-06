// The surfaces' shared reads: who is signed in (asked fresh on opening), and a call's result with its state.
import { useCallback, useEffect, useState } from 'react';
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

export type Loaded<T> = {
  data: T | undefined;
  error: RpcError | null;
  loading: boolean;
  reload: () => void;
};

/** `load()`'s answer, again whenever `deps` change; an older answer never overwrites a newer one. */
export function useLoad<T>(load: () => Promise<T>, deps: unknown[]): Loaded<T> {
  const [tick, setTick] = useState(0);
  const key = JSON.stringify([...deps, tick]);
  // The latest answer and the key it answered; a different key reads as loading, keeping the last data on show.
  const [held, setHeld] = useState<{ key: string; data: T | undefined; error: RpcError | null }>({
    key: '',
    data: undefined,
    error: null,
  });
  useEffect(() => {
    let live = true;
    load().then(
      (data) => live && setHeld({ key, data, error: null }),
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
  return {
    data: held.data,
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

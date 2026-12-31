import { useCallback, useEffect, useMemo, useState } from 'react';
import type { BlogSearchEntry } from '@liveworkspace/help-registry/blog';
import { MIN_QUERY } from '@liveworkspace/help-registry/query';

type Engine = Pick<typeof import('./engine'), 'GuideDrop' | 'GuideResults'> & {
  find: (query: string) => readonly BlogSearchEntry[];
};

const loadEngine = async (): Promise<Engine> => {
  const engine = await import('./engine');
  return { ...engine, find: await engine.loadFind() };
};

export type BlogSearchState = {
  /** Whether the query is long enough to search. */
  active: boolean;
  /** The guides it finds, best first, with what draws them; null while they load. */
  ready: (Engine & { found: readonly BlogSearchEntry[] }) | null;
  /** The search could not load for this query. */
  failed: boolean;
  retry: () => void;
};

/** What `query` finds in the blog. The search loads with the first query long enough; one that fails is tried again with
 *  the next change to the query, by `retry`, or when the connection comes back. */
export function useBlogSearch(query: string): BlogSearchState {
  const q = query.trim();
  const active = q.length >= MIN_QUERY;
  const [engine, setEngine] = useState<Engine | null>(null);
  const [failedFor, setFailedFor] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    if (!active || engine) return;
    let live = true;
    loadEngine().then(
      (loaded) => live && setEngine(loaded),
      () => live && setFailedFor(q),
    );
    return () => {
      live = false;
    };
  }, [active, engine, q, attempt]);
  const retry = useCallback(() => {
    setFailedFor(null);
    setAttempt((n) => n + 1);
  }, []);
  const failed = active && !engine && failedFor === q;
  useEffect(() => {
    if (!failed) return;
    window.addEventListener('online', retry);
    return () => window.removeEventListener('online', retry);
  }, [failed, retry]);
  const ready = useMemo(
    () => (active && engine ? { ...engine, found: engine.find(q) } : null),
    [active, engine, q],
  );
  return { active, ready, failed, retry };
}

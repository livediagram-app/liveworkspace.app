'use client';

// One Explorer list: the first page in one request, the next page only when the person scrolls near the end
// (LIST_PAGE a page, the index's maximum), a superseded request cancelled rather than left to land late, and
// the optimistic overlay laid over what came back. `belongs` says whether an item still belongs in the view
// once patched (a folder's list drops an item moved out; the Trash drops one restored), so a change shows at
// once and its rollback brings the row back. A read that raced a move (overlay.raced), or a `fresh` bump (the editors'
// panel on a return to the page), reads again, quietly: its rows stay on screen until the new read lands, and stay when
// it fails.

import {
  useCallback,
  useEffect,
  useInsertionEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
} from 'react';
import type { Item, ListCounts } from '@liveworkspace/index-client';
import { LIST_LIMIT_MAX } from '@liveworkspace/index-client';
import type { ItemOverlay, ShownItem } from './overlay';
import { IndexError } from '@liveworkspace/index-client';
import { isAbort } from './errors';

export const LIST_PAGE = LIST_LIMIT_MAX;

// `counts`: how many the whole list holds, read beside its first page (a space root's, `counts=1`).
export type ListPage = { items: Item[]; nextCursor: string | null; counts?: ListCounts };
export type ListLoader = (cursor: string | null, signal: AbortSignal) => Promise<ListPage>;

type ItemListState = {
  items: ShownItem[];
  loading: boolean;
  loadingMore: boolean;
  error: boolean;
  // The read was refused as not found (404): a folder or team that is gone or out of reach, which no retry fixes.
  missing: boolean;
  hasMore: boolean;
  /** How many the whole list holds, from its last first-page read (a space root's), less what the overlay has taken
   *  out of the loaded rows since (a Trash, a move out); null when the read brought none. */
  counts: ListCounts | null;
  loadMore: () => void;
  retry: () => void;
  // The next page's read failed: the list is not complete, and only a press of Try again (`retryMore`) asks
  // for that page again. `loadMore` does nothing meanwhile, so a scroll never turns into a retry loop.
  moreFailed: boolean;
  retryMore: () => void;
};

type Loaded = {
  key: string;
  // When its first page's read started (overlay.stamp), for overlay.raced.
  startedAt: number;
  items: Item[];
  counts: ListCounts | null;
  // How many of `items` its first page gave: the rest came from later pages.
  firstLen: number;
  cursor: string | null;
  error: boolean;
  missing: boolean;
  done: boolean;
  moreError: boolean;
};

export function useItemList({
  key,
  load,
  overlay,
  belongs,
  cap,
  epoch = 0,
  fresh = 0,
  enabled = true,
}: {
  // What the list is: a new key starts again from the first page.
  key: string;
  load: ListLoader;
  overlay: ItemOverlay;
  belongs?: (item: ShownItem) => boolean;
  // At most this many shown, counted after `belongs`: a row that leaves lets the next one in.
  cap?: number;
  // Bumped to reload every list (after a copy, a restore, a folder delete).
  epoch?: number;
  // Bumped to read the same list again quietly, its rows kept on screen (no loading state).
  fresh?: number;
  enabled?: boolean;
}): ItemListState {
  const [attempt, setAttempt] = useState(0);
  // A retry is part of the key, so the failed read stops counting as current and the list shows as loading
  // again until the new one lands.
  const fullKey = `${key}#${epoch}@${attempt}`;
  const [loaded, setLoaded] = useState<Loaded | null>(null);
  // Bumped when the read on screen raced a move: the same list, read again without showing it as loading.
  const [quiet, setQuiet] = useState(0);
  const [loadingMore, setLoadingMore] = useState(false);
  const loadRef = useRef(load);
  useInsertionEffect(() => {
    loadRef.current = load;
  });
  const overlayRef = useRef(overlay);
  useInsertionEffect(() => {
    overlayRef.current = overlay;
  });
  const more = useRef<AbortController | null>(null);

  useEffect(() => {
    if (!enabled) return;
    const controller = new AbortController();
    more.current?.abort();
    const startedAt = overlayRef.current.stamp();
    loadRef
      .current(null, controller.signal)
      .then((page) => {
        // What the index says now retires the person's patches it already took.
        overlayRef.current.observe(page.items, startedAt);
        setLoaded((had) => firstPageRead(had, fullKey, startedAt, page));
      })
      .catch((error: unknown) => {
        if (isAbort(error)) return;
        // A quiet read again that fails keeps the rows this list already shows.
        setLoaded((had) =>
          had && had.key === fullKey && !had.error
            ? had
            : {
                key: fullKey,
                startedAt,
                items: [],
                counts: null,
                firstLen: 0,
                cursor: null,
                error: true,
                missing: error instanceof IndexError && error.status === 404,
                done: true,
                moreError: false,
              },
        );
      });
    return () => controller.abort();
  }, [fullKey, enabled, quiet, fresh]);

  useEffect(() => () => more.current?.abort(), []);

  const current = loaded?.key === fullKey ? loaded : null;

  const fetchMore = useCallback((from: Loaded) => {
    const controller = new AbortController();
    more.current = controller;
    setLoadingMore(true);
    const startedAt = overlayRef.current.stamp();
    loadRef
      .current(from.cursor, controller.signal)
      .then((page) => {
        overlayRef.current.observe(page.items, startedAt);
        setLoaded((prev) =>
          // A first page read again meanwhile starts the list from its own cursor: the page after the old one would
          // skip what lies between.
          prev && prev.key === from.key && prev.cursor === from.cursor
            ? {
                ...prev,
                // A row already listed (it changed while paging) is not listed twice.
                items: appendNew(prev.items, page.items),
                cursor: page.nextCursor,
                done: page.nextCursor === null,
                moreError: false,
              }
            : prev,
        );
      })
      .catch((error: unknown) => {
        // The page is still there to read: the list stays incomplete, with Try again.
        if (!isAbort(error)) {
          setLoaded((prev) =>
            prev && prev.key === from.key ? { ...prev, moreError: true } : prev,
          );
        }
      })
      .finally(() => {
        if (more.current === controller) more.current = null;
        setLoadingMore(false);
      });
  }, []);

  const loadMore = useCallback(() => {
    if (!current || current.done || current.error || current.moreError || more.current) return;
    fetchMore(current);
  }, [current, fetchMore]);

  // One read of the failed page per press.
  const retryMore = useCallback(() => {
    if (!current || !current.moreError || more.current) return;
    setLoaded((prev) => (prev && prev.key === current.key ? { ...prev, moreError: false } : prev));
    fetchMore(current);
  }, [current, fetchMore]);

  const version = useSyncExternalStore(overlay.subscribe, overlay.version, overlay.version);
  // A move settled after this list's read went out and was laid before it: the read may lack the moved item.
  const racedAt = current && !current.error ? current.startedAt : null;
  // Once per read: a second change landing while the new read is out doesn't start it over.
  const reread = useRef<number | null>(null);
  useEffect(() => {
    if (racedAt === null || reread.current === racedAt || !overlay.raced(racedAt)) return;
    reread.current = racedAt;
    setQuiet((n) => n + 1);
  }, [racedAt, version, overlay]);
  const raw = current?.items;
  const readCounts = current?.counts ?? null;
  const { items, counts } = useMemo(() => {
    if (!raw) return { items: EMPTY, counts: readCounts };
    const out: ShownItem[] = [];
    // The loaded rows the overlay has taken out since the read: the list's count drops each at once, and its app's
    // count (the space at every depth) each that left the space (a Trash, an archive, a move to another space), not
    // one moved into a folder of it.
    const taken: Partial<Record<Item['app'], number>> = {};
    let dropped = 0;
    for (const item of raw) {
      const shown = overlay.apply(item);
      if (shown.gone || (belongs && !belongs(shown))) {
        dropped++;
        if (leftSpace(item, shown)) taken[item.app] = (taken[item.app] ?? 0) + 1;
        continue;
      }
      if (out.length === cap) {
        if (!readCounts) break;
        continue;
      }
      out.push(shown);
    }
    return { items: out, counts: readCounts && countsLess(readCounts, taken, dropped) };
    // oxlint-disable-next-line react/exhaustive-deps -- `version` re-runs the overlay when a patch lands: the overlay is a store that changes in place
  }, [raw, readCounts, version, belongs, overlay, cap]);

  const retry = useCallback(() => setAttempt((n) => n + 1), []);

  return {
    items,
    loading: enabled && !current,
    loadingMore,
    error: current?.error ?? false,
    missing: current?.missing ?? false,
    hasMore: current ? !current.done : false,
    counts,
    loadMore,
    retry,
    moreFailed: current?.moreError ?? false,
    retryMore,
  };
}

const EMPTY: ShownItem[] = [];

/** Whether a row the overlay took out of a list left its space too, rather than moving within it. */
const leftSpace = (item: Item, shown: ShownItem) =>
  Boolean(shown.gone) ||
  shown.trashedAt !== null ||
  Boolean(shown.archivedAt) ||
  (shown.teamId ?? null) !== (item.teamId ?? null);

/** `counts` less the rows taken out: `dropped` off the list's count, `out` off each app's (an app left with none drops
 *  out); the same object when none were. */
export function countsLess(
  counts: ListCounts,
  out: Partial<Record<Item['app'], number>>,
  dropped: number,
): ListCounts {
  if (dropped === 0) return counts;
  const apps: ListCounts['apps'] = {};
  for (const [app, n] of Object.entries(counts.apps) as [Item['app'], number][]) {
    const left = n - (out[app] ?? 0);
    if (left > 0) apps[app] = left;
  }
  return { ...counts, apps, total: Math.max(0, counts.total - dropped) };
}

/**
 * The list once its first page is read. A quiet read again of the same list (a raced move, a return to the page)
 * swaps in the new first page and keeps the later pages already loaded, less any row the new page now holds, with
 * their cursor: rows the person scrolled to never drop, and the next scroll goes on from where the list was. New rows at
 * the top push as many off the end of the first page, which neither page then holds: they stay, between the two.
 */
function firstPageRead(had: Loaded | null, key: string, startedAt: number, page: ListPage): Loaded {
  const first: Loaded = {
    key,
    startedAt,
    items: page.items,
    counts: page.counts ?? null,
    firstLen: page.items.length,
    cursor: page.nextCursor,
    error: false,
    missing: false,
    done: page.nextCursor === null,
    moreError: false,
  };
  if (!had || had.key !== key || had.error || had.items.length <= had.firstLen) return first;
  const fresh = new Set(page.items.map((i) => i.id));
  const last = page.items.at(-1);
  const end = last ? had.items.findIndex((i) => i.id === last.id) + 1 : had.firstLen;
  const later = had.items.slice(Math.min(end, had.firstLen)).filter((i) => !fresh.has(i.id));
  return {
    ...first,
    items: [...page.items, ...later],
    cursor: had.cursor,
    done: had.done,
    moreError: had.moreError,
  };
}

function appendNew(have: Item[], next: Item[]): Item[] {
  const seen = new Set(have.map((i) => i.id));
  return [...have, ...next.filter((i) => !seen.has(i.id))];
}

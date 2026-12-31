'use client';

// The person's pins (one-explorer.md "Pinned"), one store for every surface: Home's Pinned panel, Recent's pin buttons
// and Pin to Home in every item's menu. Home's one read fills it (`seed`); a menu opened away from Home asks the index
// once (`GET /pins`). Every change shows at once and is taken back if the index refuses it. A seventh pin opens
// "Pinned is full" (the index says so too, `pins_full`, when another tab got there first).

import {
  createContext,
  lazy,
  Suspense,
  useCallback,
  useContext,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { IndexError, PINS_MAX, type IndexClient, type Item } from '@liveworkspace/index-client';
import { createChangeLog } from '../../data/change-log';
import type { ToastApi } from '../../ui/Toasts';

const PinsFullDialog = lazy(() =>
  import('./PinsFullDialog').then((m) => ({ default: m.PinsFullDialog })),
);

export type PinsStore = {
  /** The pinned ids in order, or null until known. */
  ids: readonly string[] | null;
  /** The pinned items, by id (what the index last said of each). */
  items: ReadonlyMap<string, Item>;
  isPinned: (id: string) => boolean;
  /** Asks the index for the pins once, where nothing has read them yet (a menu away from Home). */
  ensure: () => void;
  /** What Home's read said: taken unless a change made here is still out. */
  seed: (pins: readonly Item[]) => void;
  pin: (item: Item) => void;
  unpin: (item: Pick<Item, 'id' | 'title'>) => void;
  /** Replaces `replaceId` with `item`, in its place. */
  replace: (item: Item, replaceId: string) => void;
  reorder: (ids: readonly string[]) => void;
  /** Home's dashboard, while it is drawn, says whether its Pinned widget is on it and how to put it back. */
  tellHome: (home: PinnedHome) => void;
};

/** Whether Pinned is on Home; `add` puts it back, null where no Home is drawn to put it on. */
export type PinnedHome = { shown: boolean; add: (() => void) | null };

const PinsContext = createContext<PinsStore | null>(null);

const NO_PINS: PinsStore = {
  ids: [],
  items: new Map(),
  isPinned: () => false,
  ensure: () => {},
  seed: () => {},
  pin: () => {},
  unpin: () => {},
  replace: () => {},
  reorder: () => {},
  tellHome: () => {},
};

/** The pins, or a store that pins nothing outside an Explorer (a test rendering one card). */
export function usePins(): PinsStore {
  return useContext(PinsContext) ?? NO_PINS;
}

type State = { ids: string[] | null; items: Map<string, Item> };

const isPinsFull = (error: unknown) =>
  error instanceof IndexError && error.status === 409 && error.code === 'pins_full';

export function PinsProvider({
  client,
  toast,
  children,
}: {
  client: IndexClient;
  toast: ToastApi;
  children: ReactNode;
}) {
  const [state, setState] = useState<State>({ ids: null, items: new Map() });
  const [full, setFull] = useState<Item | null>(null);
  // The changes made here over what the index last said (data/change-log.ts).
  const [log] = useState(() => createChangeLog<State>(state, setState));
  const asked = useRef(false);
  const home = useRef<PinnedHome>({ shown: true, add: null });
  const tellHome = useCallback((next: PinnedHome) => {
    home.current = next;
  }, []);
  // With Pinned taken off Home (Work Tracker 2086) nothing on screen would show a new pin, so it is said, with the way
  // to see it.
  const sayWhere = useCallback(
    (item: Item) => {
      const { shown, add } = home.current;
      if (shown) return;
      const name = item.title || 'Untitled';
      if (add)
        toast.show(`Pinned ${name}. Pinned isn’t on your Home.`, {
          action: { label: 'Add Pinned', run: add },
        });
      else toast.show(`Pinned ${name}. Add the Pinned widget to Home to see it.`);
    },
    [toast],
  );

  const seed = useCallback(
    (pins: readonly Item[]) => {
      // A read that lands while a change is still out doesn't put back what it changed, unless it is the first word on
      // what is pinned: the change then stands over it.
      if (log.busy() && log.base().ids !== null) return;
      asked.current = true;
      log.rebase({
        ids: pins.map((p) => p.id),
        items: new Map(pins.map((p) => [p.id, p])),
      });
    },
    [log],
  );

  const load = useCallback(() => {
    asked.current = true;
    Promise.resolve()
      .then(() => client.listPins())
      .then(
        (res) => {
          seed(res.pins);
          // A Home on screen knows better: it holds the layout being arranged.
          if (res.onHome !== undefined && !home.current.add)
            home.current = { shown: res.onHome, add: null };
        },
        () => {
          // Not known: the menu offers Pin to Home, and the index answers for the truth.
          asked.current = false;
        },
      );
  }, [client, seed]);

  const ensure = useCallback(() => {
    if (!asked.current && log.current().ids === null) load();
  }, [load, log]);

  // Lays a change over the pins at once, runs `write`, and takes that change back if the index refuses.
  const change = useCallback(
    (
      apply: (now: State) => State,
      write: () => Promise<unknown>,
      failed: (error: unknown) => void,
      done?: () => void,
    ) => {
      const answered = log.push(apply);
      write().then(
        () => {
          answered(true);
          done?.();
        },
        (error: unknown) => {
          answered(false);
          failed(error);
        },
      );
    },
    [log],
  );

  const pin = useCallback(
    (item: Item) => {
      const { ids } = log.current();
      if (ids?.includes(item.id)) return;
      if (ids && ids.length >= PINS_MAX) {
        setFull(item);
        return;
      }
      change(
        (now) => ({
          ids: now.ids?.includes(item.id) ? now.ids : [...(now.ids ?? []), item.id],
          items: new Map(now.items).set(item.id, item),
        }),
        () => client.pinItem(item.id),
        (error) => {
          if (isPinsFull(error)) {
            // Another tab filled it: show what is pinned now, then the choice.
            load();
            setFull(item);
          } else toast.error(`Couldn’t pin ${item.title || 'Untitled'}.`);
        },
        () => sayWhere(item),
      );
    },
    [change, client, load, log, sayWhere, toast],
  );

  const unpin = useCallback(
    (item: Pick<Item, 'id' | 'title'>) => {
      change(
        ({ ids, items }) => ({ ids: ids?.filter((id) => id !== item.id) ?? null, items }),
        () => client.unpinItem(item.id),
        () => toast.error(`Couldn’t unpin ${item.title || 'Untitled'}.`),
      );
    },
    [change, client, toast],
  );

  const replace = useCallback(
    (item: Item, replaceId: string) => {
      change(
        ({ ids, items }) => ({
          ids: ids?.map((id) => (id === replaceId ? item.id : id)) ?? null,
          items: new Map(items).set(item.id, item),
        }),
        () => client.pinItem(item.id, replaceId),
        () => toast.error(`Couldn’t pin ${item.title || 'Untitled'}.`),
        () => sayWhere(item),
      );
    },
    [change, client, sayWhere, toast],
  );

  const reorder = useCallback(
    (next: readonly string[]) => {
      // One pinned or unpinned meanwhile keeps its own change: the order names the ones it knew.
      change(
        ({ ids, items }) => ({
          ids: ids
            ? [...next.filter((id) => ids.includes(id)), ...ids.filter((id) => !next.includes(id))]
            : [...next],
          items,
        }),
        () => client.orderPins(next),
        () => toast.error('Couldn’t save the order of your pins.'),
      );
    },
    [change, client, toast],
  );

  const value = useMemo<PinsStore>(
    () => ({
      ids: state.ids,
      items: state.items,
      isPinned: (id) => state.ids?.includes(id) ?? false,
      ensure,
      seed,
      pin,
      unpin,
      replace,
      reorder,
      tellHome,
    }),
    [state, ensure, seed, pin, unpin, replace, reorder, tellHome],
  );

  return (
    <PinsContext.Provider value={value}>
      {children}
      {full ? (
        <Suspense fallback={null}>
          <PinsFullDialog
            item={full}
            pins={(state.ids ?? []).flatMap((id) => state.items.get(id) ?? [])}
            onReplace={(replaceId) => {
              setFull(null);
              replace(full, replaceId);
            }}
            onClose={() => setFull(null)}
          />
        </Suspense>
      ) : null}
    </PinsContext.Provider>
  );
}

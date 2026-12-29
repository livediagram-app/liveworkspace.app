'use client';

// The drag in progress in one Explorer (see drag.tsx): what is being dragged, held from dragstart to dragend, as an
// external store so a drag's start and end re-render only what subscribes.

import {
  createContext,
  useContext,
  useEffect,
  useState,
  useSyncExternalStore,
  type ReactNode,
} from 'react';
import type { Folder, Item } from '@liveworkspace/index-client';
import type { ThisBrowserItem } from '../this-browser';
import { DropSaidProvider } from './drop-said';

// An index item, a folder, or an item kept only in this browser (Offline, which the index never sees).
export type Payload =
  | { kind: 'item'; item: Item }
  | { kind: 'folder'; folder: Folder }
  | { kind: 'local'; item: ThisBrowserItem };

type DragStore = {
  get: () => Payload | null;
  set: (payload: Payload | null) => void;
  subscribe: (listener: () => void) => () => void;
};

function createDragStore(): DragStore {
  let current: Payload | null = null;
  const listeners = new Set<() => void>();
  return {
    get: () => current,
    set: (payload) => {
      if (payload === current) return;
      current = payload;
      for (const l of listeners) l();
    },
    subscribe: (listener) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
  };
}

const DragCtx = createContext<DragStore | null>(null);

/** Holds the drag in progress for one Explorer; a drag ends on dragend at its source, or on a drop anywhere. A source
 *  that left the page meanwhile (its list scrolled its row out, or read again) sends its dragend where the page can't
 *  hear it: the pointer moving again, which no browser reports during a drag, ends that one. */
export function DragProvider({ children }: { children: ReactNode }) {
  const [store] = useState(createDragStore);
  useEffect(() => {
    let source: Node | null = null;
    const start = (e: Event) => {
      source = e.target instanceof Node ? e.target : null;
    };
    const end = () => {
      source = null;
      store.set(null);
    };
    const moved = () => {
      if (source && !source.isConnected) end();
    };
    // On the way down, before the row's own handler sets the drag.
    window.addEventListener('dragstart', start, true);
    window.addEventListener('mousemove', moved, true);
    window.addEventListener('dragend', end);
    window.addEventListener('drop', end);
    return () => {
      window.removeEventListener('dragstart', start, true);
      window.removeEventListener('mousemove', moved, true);
      window.removeEventListener('dragend', end);
      window.removeEventListener('drop', end);
    };
  }, [store]);
  return (
    <DragCtx.Provider value={store}>
      <DropSaidProvider>{children}</DropSaidProvider>
    </DragCtx.Provider>
  );
}

export function useDragStore(): DragStore {
  const store = useContext(DragCtx);
  if (!store) throw new Error('drag outside <DragProvider>');
  return store;
}

const NO_KIND = () => null;

/** The drag in progress in this Explorer itself, if any (a Trash asks whose it is). */
export function useDragPayload(): Payload | null {
  const store = useDragStore();
  return useSyncExternalStore(store.subscribe, store.get, NO_KIND);
}

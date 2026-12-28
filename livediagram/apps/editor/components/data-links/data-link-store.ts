'use client';

// Data-linked shapes' store (docs/specs/009-elements/data-links.md "Performance", blueprint "Store and render"): each
// shape's view handed out per shape id, so a read re-renders only the shapes whose look, label or badge changed, and
// the host's actions (open the dialogs, the row card, Request Access) for the canvas parts that offer them.
import { createContext, useContext, useSyncExternalStore } from 'react';
import { viewSignature, type DataLinkView } from './data-link-view';

export type DataLinkActions = {
  // An Editor on an unlocked canvas: may link, change rules and unlink.
  canEdit: boolean;
  // Signed in, so Request Access can be asked.
  signedIn: boolean;
  openRules: (elementId: string) => void;
  openLink: (elementId: string) => void;
  // The row card beside a shape (its indicator or badge pressed).
  openCard: (elementId: string) => void;
};

// The corner badge: the open tab's first live plan, else its first paused one.
export type DataLinkSummary = { name: string; state: 'live' | 'paused' } | null;

type Listener = () => void;

export class DataLinkStore {
  private views = new Map<string, DataLinkView>();
  // Each source's latest read time: a kept view's own may be older (the row card's "Updated").
  private readAts = new Map<string, number>();
  private byId = new Map<string, Set<Listener>>();
  private all = new Set<Listener>();
  actions: DataLinkActions = {
    canEdit: false,
    signedIn: false,
    openRules: () => {},
    openLink: () => {},
    openCard: () => {},
  };
  summary: DataLinkSummary = null;
  // The shape whose row card is open from its indicator or badge (a selection opens its own).
  cardFor: string | null = null;
  // Link to Data, Data Rules or a context menu is open: the row card steps aside so it never covers them.
  dialogOpen = false;

  view(id: string): DataLinkView | undefined {
    return this.views.get(id);
  }

  readAt(key: string): number | undefined {
    return this.readAts.get(key);
  }

  // Every view anew: an unchanged one keeps its object (same link, same signature), and only the ids whose view
  // changed are told.
  set(next: ReadonlyMap<string, DataLinkView>): void {
    const changed: string[] = [];
    const kept = new Map<string, DataLinkView>();
    for (const view of next.values())
      if (view.state === 'live' || view.state === 'missing')
        this.readAts.set(view.key, view.read.readAt);
    for (const [id, view] of next) {
      const had = this.views.get(id);
      if (had && had.link === view.link && viewSignature(had) === viewSignature(view)) {
        kept.set(id, had);
      } else {
        kept.set(id, view);
        changed.push(id);
      }
    }
    for (const id of this.views.keys()) if (!next.has(id)) changed.push(id);
    this.views = kept;
    for (const id of changed) for (const l of this.byId.get(id) ?? []) l();
  }

  setMeta(actions: DataLinkActions, summary: DataLinkSummary): void {
    const same =
      this.summary?.name === summary?.name &&
      this.summary?.state === summary?.state &&
      this.actions.canEdit === actions.canEdit &&
      this.actions.signedIn === actions.signedIn;
    this.actions = actions;
    this.summary = summary;
    if (!same) this.notifyAll();
  }

  setCardFor(id: string | null): void {
    if (this.cardFor === id) return;
    this.cardFor = id;
    this.notifyAll();
  }

  setDialogOpen(open: boolean): void {
    if (this.dialogOpen === open) return;
    this.dialogOpen = open;
    this.notifyAll();
  }

  private notifyAll() {
    this.held = null;
    for (const l of this.all) l();
  }

  // What the hosts' parts read together (useDataLinkMeta): one object until any of it changes, so it can be a
  // subscription's snapshot.
  private held: DataLinkMeta | null = null;
  meta(): DataLinkMeta {
    return (this.held ??= {
      store: this,
      actions: this.actions,
      summary: this.summary,
      cardFor: this.cardFor,
      dialogOpen: this.dialogOpen,
    });
  }

  subscribe(id: string, l: Listener): () => void {
    let set = this.byId.get(id);
    if (!set) this.byId.set(id, (set = new Set()));
    set.add(l);
    return () => {
      set.delete(l);
      if (set.size === 0) this.byId.delete(id);
    };
  }

  subscribeAll(l: Listener): () => void {
    this.all.add(l);
    return () => {
      this.all.delete(l);
    };
  }
}

export const DataLinkStoreContext = createContext<DataLinkStore | null>(null);

const noop = () => () => {};

/** One shape's view, re-rendering only when it changes; undefined for a shape not linked or outside an editor. */
export function useDataLinkView(id: string | null): DataLinkView | undefined {
  const store = useContext(DataLinkStoreContext);
  return useSyncExternalStore(
    store && id ? (l) => store.subscribe(id, l) : noop,
    () => (store && id ? store.view(id) : undefined),
    () => undefined,
  );
}

type DataLinkMeta = {
  store: DataLinkStore | null;
  actions: DataLinkActions | null;
  summary: DataLinkSummary;
  cardFor: string | null;
  dialogOpen: boolean;
};
const NO_META: DataLinkMeta = {
  store: null,
  actions: null,
  summary: null,
  cardFor: null,
  dialogOpen: false,
};

/** The host's actions, summary and open card, re-rendering when any of them change. */
export function useDataLinkMeta(): DataLinkMeta {
  const store = useContext(DataLinkStoreContext);
  return useSyncExternalStore(
    store ? (l) => store.subscribeAll(l) : noop,
    () => store?.meta() ?? NO_META,
    () => NO_META,
  );
}

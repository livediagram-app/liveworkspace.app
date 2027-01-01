// This editor's writes the room has not sequenced yet: one tracker every editor shares
// (docs/specs/012-collaboration/realtime-conflict-resolution.md "Same-element edits converge" in each product).
//
// A save derives its room ops at the snapshot, writes the tab, then sends the ops; the room orders them after any peer
// op it already had. While a write is held, a peer's op for the same thing that reaches this editor was ordered BEFORE
// ours, and ours replaces it on every other screen. Each editor's `own-element-writes.ts` turns its own op shapes into
// keys (an element, an article block or cell, a Dashboard field) and decides what a held key leaves out; this module
// keeps the counts. A hold is released when the room confirms the op, when the write fails, or when the room cannot
// say (a closed socket, a timeout), so nothing is held for good.
//
// Whoever needs to know when a hold ends (the selection lock, which keeps holding an element we let go of until our
// change to it lands: selection-write-hold.ts) listens through `onOwnWritesReleased`.

import { sameJsonValue } from '@liveworkspace/model-core/same-json-value';

export type OwnWrites = {
  held: Map<string, number>;
  /** What each held key was before each write still held, the oldest first: what a peer's op ordered before that write was
   *  made over. */
  before: Map<string, { was: object }[]>;
  released: Set<() => void>;
};

export function createOwnWrites(): OwnWrites {
  return { held: new Map(), before: new Map(), released: new Set() };
}

/** The key of an element on a tab. */
export const ownWriteKey = (tabId: string, elementId: string): string => `${tabId}␟${elementId}`;

/** Whether this editor is writing `elementId` on `tabId`: its save's op has not been sequenced yet. */
export function isOwnWriteHeld(writes: OwnWrites, tabId: string, elementId: string): boolean {
  return writes.held.has(ownWriteKey(tabId, elementId));
}

/** Whether a write of this editor's to the tab is still held. What it holds was taken before a peer's save that is only
 *  now announced, so it must not go as if it were made over that save. */
export const isTabWriteHeld = (writes: OwnWrites, tabId: string): boolean =>
  [...writes.held.keys()].some((key) => key.startsWith(`${tabId}␟`));

/** Calls `listener` after every release of a hold; the returned function stops it. */
export function onOwnWritesReleased(writes: OwnWrites, listener: () => void): () => void {
  writes.released.add(listener);
  return () => void writes.released.delete(listener);
}

/** Holds `keys` (a key held twice needs two releases); the returned function releases them, once, then tells every
 *  `onOwnWritesReleased` listener. `before` answers what a key was before this write. */
export function holdOwnWriteKeys(
  writes: OwnWrites,
  keys: readonly string[],
  before?: (key: string) => object | undefined,
): () => void {
  const mine = new Map<string, { was: object }>();
  for (const key of keys) {
    writes.held.set(key, (writes.held.get(key) ?? 0) + 1);
    const was = before?.(key);
    if (!was) continue;
    const entry = { was };
    mine.set(key, entry);
    writes.before.set(key, [...(writes.before.get(key) ?? []), entry]);
  }
  let released = false;
  return () => {
    if (released) return;
    released = true;
    for (const key of keys) {
      const n = (writes.held.get(key) ?? 0) - 1;
      if (n > 0) writes.held.set(key, n);
      else writes.held.delete(key);
      const left = (writes.before.get(key) ?? []).filter((entry) => entry !== mine.get(key));
      if (left.length > 0) writes.before.set(key, left);
      else writes.before.delete(key);
    }
    for (const listener of writes.released) listener();
  };
}

type TabOf<E> = { id: string; elements: E[] };

/** A tab as far as a hold reads it. */
export type HeldTab = { id: string; elements: readonly { id: string }[] };

/** The elements of `tab` by the keys they are held under, for `holdOwnWriteKeys`. */
export function elementsBeforeWrite(tab: HeldTab | undefined): (key: string) => object | undefined {
  let byKey: Map<string, object> | null = null;
  return (key) => {
    byKey ??= new Map<string, object>(tab?.elements.map((el) => [ownWriteKey(tab.id, el.id), el]));
    return byKey.get(key);
  };
}

/** A peer's `op` for an element this editor is writing, which the room ordered before our write: `before` is `saved` (the
 *  save baseline) with the element as it was before our write, which their op was made over, so what the op changed can be
 *  told and kept beside ours. `written`: our write has landed, so the baseline holds it and everyone ends on it; the op is
 *  no part of that. Null when nothing is known of what was there before. `apply` puts the op on any tabs: what it leaves
 *  is what our write was made over for the next such op. */
export function peerOpBeforeOwnWrite<T extends TabOf<{ id: string }>>(
  writes: OwnWrites,
  saved: readonly T[],
  op: { kind: string; tabId?: unknown; op?: unknown },
  apply: (tabs: T[]) => T[],
): { before: T[]; written: boolean } | null {
  const { id, element } = (op.op ?? {}) as { id?: string; element?: { id: string } };
  const elementId = element?.id ?? id;
  const key = ownWriteKey(String(op.tabId), String(elementId));
  const oldest = writes.before.get(key)?.[0];
  const find = (tabs: readonly T[]) =>
    tabs.find((t) => t.id === op.tabId)?.elements.find((el) => el.id === elementId);
  const held = find(saved);
  if (!oldest || !held) return null;
  const { was } = oldest;
  const before = saved.map((t) =>
    t.id === op.tabId ? { ...t, elements: t.elements.map((el) => (el === held ? was : el)) } : t,
  );
  oldest.was = find(apply(before)) ?? was;
  return { before, written: !sameJsonValue(held, was) };
}

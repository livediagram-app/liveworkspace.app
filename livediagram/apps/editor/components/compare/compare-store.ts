// Which Compare Versions is open (docs/specs/013-workspace/compare-versions.md "Where it opens"; blueprint CV5): every
// entry point (History's pins, a snapshot's row, Search) asks through `openCompare`, and the one `CompareHost` the
// editor mounts draws it. A module store, so an entry point drawn inside History or the snapshots package needs no
// prop threaded through to it.
import { useSyncExternalStore } from 'react';

/** One version of the open tab (CV, "Domain and naming"). */
export type ComparePoint =
  { kind: 'now' } | { kind: 'change'; id: string } | { kind: 'snapshot'; id: string };

/** What an entry point asks for: the tab, and From (To is Now unless given). `from: null` picks the newest point. */
export type CompareRequest = { tabId: string; from: ComparePoint | null; to?: ComparePoint };

export const NOW: ComparePoint = { kind: 'now' };

/** A point's picker value: `now`, `change:<id>`, `snapshot:<id>`. */
export function pointKey(point: ComparePoint): string {
  return point.kind === 'now' ? 'now' : `${point.kind}:${point.id}`;
}

/** The point a picker value names; anything else is Now. */
export function pointOfKey(key: string): ComparePoint {
  const at = key.indexOf(':');
  const kind = at < 0 ? key : key.slice(0, at);
  const id = at < 0 ? '' : key.slice(at + 1);
  if ((kind === 'change' || kind === 'snapshot') && id) return { kind, id };
  return NOW;
}

let current: CompareRequest | null = null;
const listeners = new Set<() => void>();

function set(next: CompareRequest | null): void {
  current = next;
  for (const listener of listeners) listener();
}

export function openCompare(request: CompareRequest): void {
  set(request);
}

export function closeCompare(): void {
  set(null);
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function useCompareRequest(): CompareRequest | null {
  return useSyncExternalStore(
    subscribe,
    () => current,
    () => null,
  );
}

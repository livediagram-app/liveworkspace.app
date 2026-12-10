'use client';

import { useMemo, useSyncExternalStore, type CSSProperties } from 'react';
import type { Reveal, RevealKind, RevealStore } from '../../lib/changeset-reveals';

// A peer's edit marked off the canvas (liveworkspace/docs/specs/011-workbench/peer-activity.md "Off the canvas"): a
// ring round a board card, a wash over a sheet cell, a bar beside an article's paragraph. Fed from the same reveal
// store as the canvas, by ids under a prefix the surface owns (`card:`, `cell:<sheet>:`, `article:<flow>:`). A
// surface reads only its own marks, as a string key, so a reveal elsewhere re-renders nothing here.

export type PeerMark = { id: string; color: string; name: string; kind: RevealKind; at: number };

const SEP = '\u0001';
const ROW = '\u0002';

/** The live peer marks on `tabId` whose ids start with `prefix`, the prefix taken off. The newest wins per id. */
export function peerMarksOf(
  reveals: readonly Reveal[],
  tabId: string | null,
  prefix: string,
): PeerMark[] {
  const byId = new Map<string, PeerMark>();
  for (const r of reveals) {
    if (r.source !== 'peer' || (tabId !== null && r.tabId !== tabId)) continue;
    for (const item of r.items) {
      if (!item.id.startsWith(prefix)) continue;
      const id = item.id.slice(prefix.length);
      const was = byId.get(id);
      if (was && was.at >= item.at) continue;
      byId.set(id, { id, color: r.color, name: r.name ?? '', kind: item.kind, at: item.at });
    }
  }
  return [...byId.values()];
}

const keyOf = (marks: readonly PeerMark[]): string =>
  marks
    .map((m) => [m.id, m.color, m.name, m.kind, m.at].join(SEP))
    .sort()
    .join(ROW);

// One id's mark without a scan: a board of hundreds of cards each asks for its own, on every reveal change, so the
// live marks are indexed once per snapshot (the store hands out a new array on every change) by tab and id.
const indexes = new WeakMap<readonly Reveal[], Map<string, PeerMark>>();
const indexKey = (tabId: string, id: string) => `${tabId}${SEP}${id}`;
function indexOf(reveals: readonly Reveal[]): Map<string, PeerMark> {
  let index = indexes.get(reveals);
  if (index) return index;
  index = new Map();
  for (const r of reveals) {
    if (r.source !== 'peer') continue;
    for (const item of r.items) {
      const key = indexKey(r.tabId, item.id);
      const was = index.get(key);
      if (was && was.at >= item.at) continue;
      index.set(key, { id: '', color: r.color, name: r.name ?? '', kind: item.kind, at: item.at });
    }
  }
  indexes.set(reveals, index);
  return index;
}

const NOOP_SUBSCRIBE = () => () => {};

/** The marks under `prefix` on `tabId` (null: any tab), re-rendering only when they change. */
export function usePeerMarks(
  store: RevealStore | null,
  tabId: string | null,
  prefix: string,
): readonly PeerMark[] {
  const key = useSyncExternalStore(
    store ? store.subscribe : NOOP_SUBSCRIBE,
    () => (store ? keyOf(peerMarksOf(store.getSnapshot(), tabId, prefix)) : ''),
    () => '',
  );
  return useMemo(() => {
    if (!key) return [];
    return key.split(ROW).map((row) => {
      const [id, color, name, kind, at] = row.split(SEP);
      return { id: id!, color: color!, name: name!, kind: kind as RevealKind, at: Number(at) };
    });
  }, [key]);
}

/** One id's mark, or null. */
export function usePeerMark(
  store: RevealStore | null,
  tabId: string | null,
  prefix: string,
  id: string,
): PeerMark | null {
  const key = useSyncExternalStore(
    store ? store.subscribe : NOOP_SUBSCRIBE,
    () => {
      if (!store) return '';
      const reveals = store.getSnapshot();
      if (reveals.length === 0) return '';
      const mark =
        tabId === null
          ? peerMarksOf(reveals, null, `${prefix}${id}`).find((m) => m.id === '')
          : indexOf(reveals).get(indexKey(tabId, `${prefix}${id}`));
      return mark ? keyOf([mark]) : '';
    },
    () => '',
  );
  return useMemo(() => {
    if (!key) return null;
    const [mid, color, name, kind, at] = key.split(SEP);
    return { id: mid!, color: color!, name: name!, kind: kind as RevealKind, at: Number(at) };
  }, [key]);
}

/**
 * The mark itself: a span inside a positioned box. `ring` sits round its edge (a card), `flash` washes its face (a
 * cell). Keyed by the reveal's start, so a fresh edit runs the pulse again.
 */
export function PeerMarkSpan({
  mark,
  variant,
  style,
}: {
  mark: PeerMark | null;
  variant: 'ring' | 'flash';
  style?: CSSProperties;
}) {
  if (!mark) return null;
  return (
    <span
      key={mark.at}
      aria-hidden="true"
      data-peer-mark={variant}
      className={`peer-mark peer-mark-${variant}`}
      style={{ ['--peer-colour' as string]: mark.color, ...style }}
    />
  );
}

'use client';

// Data-linked shapes kept in step (docs/specs/009-elements/data-links.md "Keeping in step"): every distinct record
// source on the open tab read once with the person's own token (the diagram's grant asking the plan to say when it
// changes), read again when the room's `source-changed` frame names it, never polled. Each shape's view goes to the
// store; an Editor's session writes the matched rule's look into the shapes quietly (no undo step), only when the
// matched rule changes.
import {
  useCallback,
  useEffect,
  useEffectEvent,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import {
  indexRecords,
  withMatchedLook,
  type Element,
  type ShapeDataLink,
} from '@livediagram/document';
import { IndexError } from '@liveworkspace/index-client';
import { indexClient } from '@liveworkspace/workbench/lib/index-client';
import { onSourceChanged } from '@liveworkspace/workbench/components/sheet-links/sheet-link-signal';
import type { DataLinkStore, DataLinkSummary } from './data-link-store';
import {
  askOf,
  frameTouches,
  linkedShapesOn,
  shapesToRestyle,
  sourceKey,
  viewOf,
  type DataLinkView,
  type DataSourceStatus,
} from './data-link-view';

export type DataLinkGrantOf = (itemId: string) => Promise<string | null>;

// One read, as the index answers it: live, or why not.
export async function readDataSource(
  link: ShapeDataLink,
  itemId: string | null,
  grantOf: DataLinkGrantOf,
): Promise<DataSourceStatus> {
  const grant = itemId ? await grantOf(itemId).catch(() => null) : null;
  try {
    const read = await indexClient.readPlanRecords(link.plan, askOf(link), {
      grant,
      watch: grant ? itemId : null,
    });
    return { state: 'live', read, index: indexRecords(read) };
  } catch (err) {
    if (
      err instanceof IndexError &&
      (err.status === 404 || err.status === 403 || err.status === 401)
    )
      return { state: 'locked' };
    return { state: 'paused' };
  }
}

type Read = (link: ShapeDataLink) => Promise<DataSourceStatus>;

export function useDataLinks({
  elements,
  itemId,
  ready,
  canSave,
  tick,
  grantOf,
  store,
  read = (link) => readDataSource(link, itemId, grantOf),
}: {
  elements: readonly Element[];
  itemId: string | null;
  // Sign-in has answered and the document has loaded: no read goes before, so none is anonymous.
  ready: boolean;
  // An Editor on an unlocked canvas: the matched look is saved quietly.
  canSave: boolean;
  tick: (map: (els: Element[]) => Element[]) => void;
  grantOf: DataLinkGrantOf;
  store: DataLinkStore;
  read?: Read;
}): {
  views: ReadonlyMap<string, DataLinkView>;
  statusOf: (key: string) => DataSourceStatus | undefined;
  reread: (link: ShapeDataLink) => void;
  seed: (link: ShapeDataLink, status: DataSourceStatus) => void;
} {
  const shapes = useMemo(() => linkedShapesOn(elements), [elements]);
  // Each distinct source once, with the first link that reads it.
  const sources = useMemo(() => {
    const byKey = new Map<string, ShapeDataLink>();
    for (const el of shapes) {
      const key = sourceKey(el.dataLink);
      if (!byKey.has(key)) byKey.set(key, el.dataLink);
    }
    return byKey;
  }, [shapes]);
  const [statuses, setStatuses] = useState<ReadonlyMap<string, DataSourceStatus>>(() => new Map());
  const reading = useRef(new Set<string>());
  const again = useRef(new Set<string>());
  const readRef = useRef(read);
  useLayoutEffect(() => {
    readRef.current = read;
  });

  const readKey = useCallback(function readKeyNow(key: string, link: ShapeDataLink) {
    if (reading.current.has(key)) {
      again.current.add(key);
      return;
    }
    reading.current.add(key);
    void readRef.current(link).then((status) => {
      reading.current.delete(key);
      setStatuses((prev) => {
        const had = prev.get(key);
        // A failure after a read keeps the plan's name for the corner badge.
        const next: DataSourceStatus =
          status.state === 'paused' && had?.state === 'live'
            ? { state: 'paused', name: had.read.itemName }
            : status;
        return new Map(prev).set(key, next);
      });
      if (again.current.delete(key)) readKeyNow(key, link);
    });
  }, []);

  // On open (once ready) and on a tab change: every source not yet read this session.
  useEffect(() => {
    if (!ready) return;
    for (const [key, link] of sources) if (!statuses.has(key)) readKey(key, link);
  }, [ready, sources, statuses, readKey]);

  // The room's frame: the sources it names, read again.
  const sourcesRef = useRef(sources);
  const readyRef = useRef(ready);
  useLayoutEffect(() => {
    sourcesRef.current = sources;
    readyRef.current = ready;
  });
  useEffect(
    () =>
      onSourceChanged(({ itemId: planId, sheetIds }) => {
        if (!readyRef.current) return;
        for (const [key, link] of sourcesRef.current)
          if (frameTouches(link, planId, sheetIds)) readKey(key, link);
      }),
    [readKey],
  );

  // Each shape's view, to the store; one tick for every shape whose matched rule moved.
  const views = useMemo(() => {
    const out = new Map<string, DataLinkView>();
    for (const el of shapes)
      out.set(el.id, viewOf(el.dataLink, statuses.get(sourceKey(el.dataLink))));
    return out;
  }, [shapes, statuses]);
  useLayoutEffect(() => store.set(views), [store, views]);

  const save = useEffectEvent(() => {
    if (!canSave) return;
    const restyle = shapesToRestyle(shapes, views);
    if (restyle.size === 0) return;
    tick((els) =>
      els.map((e) => {
        const matched = restyle.get(e.id);
        return matched !== undefined && e.type === 'shape' && e.dataLink
          ? withMatchedLook(e, matched)
          : e;
      }),
    );
  });
  useEffect(() => save(), [views, canSave]);

  return {
    views,
    statusOf: (key) => statuses.get(key),
    reread: (link) => readKey(sourceKey(link), link),
    // A link just made carries its own first read: no second read for it.
    seed: (link, status) => setStatuses((prev) => new Map(prev).set(sourceKey(link), status)),
  };
}

// The corner badge's words: the open tab's first live plan, else its first paused one.
export function summaryOf(
  views: Iterable<DataLinkView>,
  statusOf: (key: string) => DataSourceStatus | undefined,
): DataLinkSummary {
  let paused: DataLinkSummary = null;
  for (const v of views) {
    if (v.state === 'live' || v.state === 'missing')
      return { name: v.read.itemName, state: 'live' };
    if (v.state === 'paused' && !paused) {
      const s = statusOf(v.key);
      paused = { name: (s?.state === 'paused' && s.name) || 'Plan', state: 'paused' };
    }
  }
  return paused;
}

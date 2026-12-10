'use client';

// Compare Versions' points (docs/specs/013-workspace/compare-versions.md "Points"; blueprint CV4, CV6, CV14): what the
// pickers list for the open tab (its changes, read as anyone who may read it, and its snapshots, for whoever may use
// them), and each point read as a tab. Now is the live tab; a change is its tab before it (`/before`, the revert's own
// plan, written nowhere); a snapshot is its file's tab, or an empty tab where it has none. Each read is kept while the
// view is open, so moving between points asks nothing twice.
import { useEffect, useState } from 'react';
import type { ChangesetSummary } from '@livediagram/api-schema';
import { migrateStoredTab, parseDocumentEnvelope, type Tab } from '@livediagram/document';
import type { SnapshotsApi } from '@liveworkspace/snapshots/client';
import type { SnapshotSummary } from '@liveworkspace/snapshots';
import { errorMessage } from '@liveworkspace/ui/error-words';
import { apiChangesetBefore, apiListChangesets } from '@/lib/api-client';
import { NOW, pointKey, type ComparePoint } from './compare-store';

export type PointOption = {
  key: string;
  point: ComparePoint;
  label: string;
  at: number;
  // A change some later changeset already reverted: Revert This Change is not offered for it.
  reverted?: boolean;
};

export type PointsSource = {
  documentId: string;
  ownerId: string;
  shareCode: string | null;
  tabId: string;
  // The snapshots' calls, for whoever may use them (the door's api); null otherwise.
  snapshots: Pick<SnapshotsApi, 'list' | 'read'> | null;
};

export type PointRead =
  { state: 'loading' } | { state: 'ready'; tab: Tab } | { state: 'failed'; message: string };

const TIME = new Intl.DateTimeFormat(undefined, {
  day: 'numeric',
  month: 'short',
  hour: '2-digit',
  minute: '2-digit',
});

/** A change's option: "Before “add payment service” · 15 Nov, 14:32", or its credit where it has no summary. */
export function changeOption(c: ChangesetSummary): PointOption {
  const who = c.credit ?? c.author.name;
  const what = c.summary ? `“${c.summary}”` : `${who}’s change`;
  return {
    key: pointKey({ kind: 'change', id: c.id }),
    point: { kind: 'change', id: c.id },
    label: `Before ${what} · ${TIME.format(c.createdAt)}`,
    at: c.createdAt,
  };
}

/** A snapshot's option: "Snapshot · Before launch · 12 Nov, 09:10". */
export function snapshotOption(s: SnapshotSummary): PointOption {
  const time = TIME.format(s.createdAt);
  return {
    key: pointKey({ kind: 'snapshot', id: s.id }),
    point: { kind: 'snapshot', id: s.id },
    label: s.name ? `Snapshot · ${s.name} · ${time}` : `Snapshot · ${time}`,
    at: s.createdAt,
  };
}

export const NOW_OPTION: PointOption = { key: 'now', point: NOW, label: 'Now', at: Infinity };

/** The open tab as a snapshot's file holds it, migrated as a stored tab is read; an empty tab where it has none. */
export function snapshotTab(text: string, tabId: string): Tab {
  const parsed = parseDocumentEnvelope(text);
  if (!parsed.ok) throw new Error('This snapshot could not be read.');
  const found = parsed.envelope.document.tabs.find((t) => t.id === tabId);
  if (!found) return { id: tabId, name: '', elements: [] };
  const { folder: _folder, folderColor: _colour, ...tab } = found;
  return migrateStoredTab(tab);
}

function wordsOf(err: unknown): string {
  const status = err && typeof err === 'object' && 'status' in err ? Number(err.status) : 0;
  const code = err && typeof err === 'object' && 'code' in err ? String(err.code) : null;
  return errorMessage({ status, code });
}

/** The options for the open tab, newest first after Now, and `null` while they are read. */
export function usePointOptions(source: PointsSource | null): PointOption[] | null {
  const [options, setOptions] = useState<PointOption[] | null>(null);
  const documentId = source?.documentId;
  const ownerId = source?.ownerId;
  const shareCode = source?.shareCode ?? null;
  const tabId = source?.tabId;
  const snapshots = source?.snapshots ?? null;
  useEffect(() => {
    if (!documentId || !ownerId || !tabId) return;
    let live = true;
    void Promise.all([
      apiListChangesets(ownerId, documentId, shareCode, { tab: tabId }).catch(
        () => [] as ChangesetSummary[],
      ),
      snapshots
        ? snapshots.list().then(
            (r) => r.snapshots,
            () => [] as SnapshotSummary[],
          )
        : Promise.resolve([] as SnapshotSummary[]),
    ]).then(([changes, snaps]) => {
      if (!live) return;
      const undone = new Set(changes.map((c) => c.revertOf).filter((id) => id !== null));
      const points = [
        ...changes
          .filter((c) => c.tabId === tabId)
          .map((c) =>
            undone.has(c.id) ? { ...changeOption(c), reverted: true } : changeOption(c),
          ),
        ...snaps.map(snapshotOption),
      ].sort((a, b) => b.at - a.at);
      setOptions([NOW_OPTION, ...points]);
    });
    return () => {
      live = false;
    };
  }, [documentId, ownerId, shareCode, tabId, snapshots]);
  return options;
}

/** A point read as a tab, in `cache` once read (CV4). Now is the live tab; `attempt` asks again after a failure. */
export function usePointRead(
  cache: Map<string, PointRead>,
  source: PointsSource | null,
  point: ComparePoint,
  now: Tab,
  attempt: number,
): PointRead {
  const key = pointKey(point);
  const kind = point.kind;
  const id = point.kind === 'now' ? '' : point.id;
  const [version, settled] = useState(0);
  useEffect(() => {
    if (kind === 'now' || !source) return;
    const known = cache.get(key);
    if (known && known.state !== 'failed') return;
    cache.set(key, { state: 'loading' });
    const ask: Promise<Tab> =
      kind === 'change'
        ? apiChangesetBefore(source.ownerId, source.documentId, id, source.shareCode).then(
            (r) => r.tab,
          )
        : source.snapshots
          ? source.snapshots.read(id).then((r) => snapshotTab(r.text, source.tabId))
          : Promise.reject(Object.assign(new Error('No snapshots here.'), { status: 404 }));
    ask
      .then(
        (tab) => cache.set(key, { state: 'ready', tab }),
        (err: unknown) => {
          console.warn('[compare] point-failed', {
            kind,
            status: err && typeof err === 'object' && 'status' in err ? err.status : null,
          });
          cache.set(key, { state: 'failed', message: wordsOf(err) });
        },
      )
      // Always counted, even after the effect was left: the cache changed, and the next render must read it again.
      .finally(() => settled((n) => n + 1));
    return () => {
      // Left mid-read: the next ask starts again.
      if (cache.get(key)?.state === 'loading') cache.delete(key);
    };
  }, [key, kind, id, source, cache, attempt]);
  if (point.kind === 'now') return { state: 'ready', tab: now };
  return readOf(cache, key, version);
}

// The cache is a Map changed outside render, so the React Compiler would keep a render's first read of a key for good
// (the view stayed on its loading skeleton once the read had settled): `version`, counted as each read settles, makes
// every later read a new one.
function readOf(cache: Map<string, PointRead>, key: string, _version: number): PointRead {
  return cache.get(key) ?? { state: 'loading' };
}

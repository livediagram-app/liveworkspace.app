'use client';

// A space's Dashboard reads (liveworkspace/docs/specs/004-index/one-explorer.md "A space's Dashboard", "The read"): the
// index's one bounded answer (`GET /space-dash`), kept per space for the page's life so a space opened again draws at
// once while it reads again quietly; and the space's Gallery through the minute's cache the Assets tab shares
// (library/gallery-cache.ts). The optimistic overlay is laid over the items as over every list, so a rename or a Trash
// shows at once. Coming back to the tab after 30 seconds away reads again quietly, keeping what is on screen, and so
// does a change of place the index has taken (a Trash, a Restore from the Trash card), so the Trash card fills again.
// Each answer tells the space's Trash count (data/trash-count.ts), which the Trash tab shows or hides by.

import type { ShownLive } from '../home/useHomeDash';
import { useCallback, useEffect, useInsertionEffect, useMemo, useRef, useState } from 'react';
import { useSyncExternalStore } from 'react';
import type { ItemPresence, SpaceDash } from '@liveworkspace/index-client';
import { isAbort } from '../../data/errors';
import {
  dashAskedAt,
  dashStamp,
  noteDash,
  noteDashSettled,
  remember,
  remembered,
} from './dash-cache';
import type { ShownItem } from '../../data/overlay';
import { useTrashDueTaken } from '../../data/trash-count';
import { useReturnToTab } from '../../data/useReturnToTab';
import { useLibraryHost, useSpaceHosts } from '../../library/context';
import { readGallery, type GalleryRead } from '../../library/gallery-cache';
import type { ImageStorage } from '@liveworkspace/subscription-ui/images';
import { useExplorer } from '../context';

type Links = NonNullable<SpaceDash['links']>;
type Trash = NonNullable<SpaceDash['trash']>;

/** The Dashboard's items with the overlay laid over them. */
export type ShownDash = Omit<
  SpaceDash,
  'recent' | 'activity' | 'trash' | 'links' | 'live' | 'pins' | 'used' | 'calls'
> & {
  recent: (Omit<SpaceDash['recent'][number], 'item'> & { item: ShownItem })[];
  activity: (Omit<SpaceDash['activity'][number], 'item'> & { item: ShownItem })[];
  /** Null from an index older than the Trash card. Its items are those still in the Trash. */
  trash: (Omit<Trash, 'items'> & { items: ShownItem[] }) | null;
  /** Live Now's rows: empty from an index older than it. */
  live: ShownLive[];
  /** The reader's pins and most used here, and the live calls on the answer's items: empty from an older index. */
  pins: ShownItem[];
  used: { item: ShownItem; opens: number }[];
  calls: { item: ShownItem; call: ItemPresence }[];
  links:
    | (Omit<Links, 'items'> & {
        items: (Omit<Links['items'][number], 'item'> & { item: ShownItem })[];
      })
    | null;
};

export type SpaceDashState = {
  /** Null until the first answer (or the one this page remembers). */
  dash: ShownDash | null;
  /** How many items going at the next clean-up this page took out of the Trash since the answer was asked for. */
  dueTaken: number;
  /** The read failed with nothing to show. */
  error: boolean;
  retry: () => void;
};

/** The cache key of every space at once, never a team's id. */
const ALL_SPACES = '*';

const openable = (i: ShownItem) => !i.gone && i.trashedAt === null && !i.archivedAt;

/** The space's dashboard: My Work's (`team` null) or a team's; `all`, every space the person is in (Home's widgets,
 *  one-explorer.md "One set of widgets"). */
export function useSpaceDash(team: string | null, all = false): SpaceDashState {
  const { client, overlay, epoch, apps, inScope } = useExplorer();
  // The header's Which apps (one-explorer.md "One set of widgets"): one app chosen reads only its items, counts too;
  // several narrow the rows on the page.
  const app = apps?.length === 1 ? apps[0]! : null;
  const key = `${all ? ALL_SPACES : (team ?? '')}${app ? `@${app}` : ''}`;
  const [attempt, setAttempt] = useState(0);
  const [quiet, setQuiet] = useState(0);
  const [loaded, setLoaded] = useState<{ key: string; dash: SpaceDash | null; error: boolean }>(
    () => ({ key, dash: remembered(client, key), error: false }),
  );
  const overlayRef = useRef(overlay);
  useInsertionEffect(() => {
    overlayRef.current = overlay;
  });
  const placed = useSyncExternalStore(
    overlay.subscribe,
    overlay.placesSettled,
    overlay.placesSettled,
  );
  useEffect(() => {
    const controller = new AbortController();
    const startedAt = overlayRef.current.stamp();
    const stamps = dashStamp(client);
    client
      .spaceDash(all ? { all: true, ...(app ? { app } : {}) } : { team, ...(app ? { app } : {}) }, {
        signal: controller.signal,
      })
      .then(
        (dash) => {
          overlayRef.current.observe(
            [
              ...dash.recent.map((r) => r.item),
              ...dash.activity.map((a) => a.item),
              ...(dash.trash?.items ?? []),
              ...(dash.links?.items.map((l) => l.item) ?? []),
            ],
            startedAt,
          );
          noteDash(client, key, dash, stamps);
          remember(client, key, dash);
          setLoaded({ key, dash, error: false });
        },
        (error: unknown) => {
          if (isAbort(error)) return;
          // The Files count waits for this read no longer.
          noteDashSettled(client, key);
          // A quiet read again that fails keeps what is on screen.
          setLoaded((had) =>
            had.key === key && had.dash ? had : { key, dash: remembered(client, key), error: true },
          );
        },
      );
    return () => controller.abort();
  }, [client, key, team, all, app, epoch, attempt, quiet, placed]);
  useReturnToTab(() => setQuiet((n) => n + 1), 30_000, true);
  // Another space's answer never shows here, even for the render before its effect runs.
  const raw = loaded.key === key ? loaded.dash : remembered(client, key);
  const version = useSyncExternalStore(overlay.subscribe, overlay.version, overlay.version);
  const dash = useMemo<ShownDash | null>(() => {
    if (!raw) return null;
    const lay = <R extends { item: SpaceDash['recent'][number]['item'] }>(rows: readonly R[]) =>
      rows.flatMap((r) => {
        const item = overlay.apply(r.item);
        return openable(item) && inScope(item.app) ? [{ ...r, item }] : [];
      });
    const binned = (item: ShownItem) => !item.gone && item.trashedAt !== null;
    return {
      ...raw,
      recent: lay(raw.recent),
      activity: lay(raw.activity),
      trash: raw.trash
        ? {
            ...raw.trash,
            items: raw.trash.items
              .map((i) => overlay.apply(i))
              .filter((i) => binned(i) && inScope(i.app)),
          }
        : null,
      links: raw.links ? { ...raw.links, items: lay(raw.links.items) } : null,
      live: lay(raw.live ?? []),
      pins: lay((raw.pins ?? []).map((item) => ({ item }))).map((r) => r.item),
      used: lay(raw.used ?? []),
      calls: callsOf(raw, lay),
    };
    // oxlint-disable-next-line react/exhaustive-deps -- `version` re-runs the overlay when a patch lands: the overlay is a store that changes in place
  }, [raw, overlay, version, inScope]);
  const dueTaken = useTrashDueTaken(
    client,
    team ?? '',
    raw ? dashAskedAt(raw) : 0,
    app ?? undefined,
  );
  const retry = useCallback(() => setAttempt((n) => n + 1), []);
  return { dash, dueTaken, error: loaded.key === key && loaded.error && !raw, retry };
}

export type DashGallery =
  | { status: 'none' }
  | { status: 'loading' }
  | { status: 'failed' }
  | { status: 'ready'; read: GalleryRead; storage: ImageStorage | null };

// The last Gallery read each space's Dashboard drew, per library host (the one the Gallery's reads are kept by), for
// the page's life: a return to the Dashboard draws it at once while it is read again, rather than the cards'
// skeletons, which stand taller than an empty Gallery's card and moved the cards under them when it landed (Work
// Tracker 1719). A failed read is not kept: the return asks again.
const lastGallery = new WeakMap<object, Map<string, DashGallery>>();

/** The space's Gallery for Most Used Images and Image Storage: none where the host keeps no gallery for it. */
export function useDashGallery(team: string | null): DashGallery {
  const owner = useLibraryHost();
  const { gallery } = useSpaceHosts(team);
  const space = team ?? '';
  const kept = (gallery && lastGallery.get(owner)?.get(space)) || null;
  const [state, setState] = useState<{ space: string; value: DashGallery }>(() => ({
    space,
    value: kept ?? { status: 'loading' },
  }));
  useEffect(() => {
    if (!gallery) return;
    let live = true;
    readGallery(owner, space, gallery).then(
      (read) => {
        if (!live) return;
        const value: DashGallery =
          read.images === null
            ? { status: 'none' }
            : { status: 'ready', read, storage: gallery.storage?.() ?? null };
        let spaces = lastGallery.get(owner);
        if (!spaces) lastGallery.set(owner, (spaces = new Map<string, DashGallery>()));
        spaces.set(space, value);
        setState({ space, value });
      },
      () => {
        if (live) setState({ space, value: { status: 'failed' } });
      },
    );
    return () => {
      live = false;
    };
  }, [owner, space, gallery]);
  if (!gallery) return { status: 'none' };
  return state.space === space ? state.value : (kept ?? { status: 'loading' });
}

/** The live calls the answer carries, each on its item as the page shows it; one per item, the busiest first. */
function callsOf(
  raw: SpaceDash,
  lay: <R extends { item: SpaceDash['recent'][number]['item'] }>(
    rows: readonly R[],
  ) => (R & {
    item: ShownItem;
  })[],
): { item: ShownItem; call: ItemPresence }[] {
  const calls = raw.calls ?? {};
  const ids = Object.keys(calls);
  if (ids.length === 0) return [];
  const seen = new Map<string, SpaceDash['recent'][number]['item']>();
  for (const i of [
    ...raw.recent.map((r) => r.item),
    ...raw.activity.map((a) => a.item),
    ...(raw.live ?? []).map((l) => l.item),
    ...(raw.pins ?? []),
    ...(raw.used ?? []).map((u) => u.item),
    ...(raw.links?.items.map((l) => l.item) ?? []),
  ])
    if (calls[i.id] && !seen.has(i.id)) seen.set(i.id, i);
  return lay([...seen.values()].map((item) => ({ item, call: calls[item.id]! }))).sort(
    (x, y) => y.call.people - x.call.people,
  );
}

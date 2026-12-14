'use client';

// Where an editor offers Snapshots (liveworkspace/docs/specs/014-snapshots/snapshots.md "In the editor"; blueprint
// SN22): the app's host builds a door from its gate (an Editor of the whole item, stored on the server, not a
// workbench frame or a Community visit) and hands it to the provider, or null for nobody. The footer's History reads
// it (history-snapshots.tsx) and has no snapshots without one.

import { createContext, useCallback, useContext, useMemo, type ReactNode } from 'react';
import { snapshotsApi, type SnapshotsApi, type SnapshotsApiDeps } from '../client';
import type { SnapshotSummary } from '../wire';

export type SnapshotsDoor = {
  api: SnapshotsApi;
  /** What the item is called in this app: plan, document, design, Space. */
  noun: string;
  /** The viewer's id, so their own snapshots read "You". */
  viewerId: string | null;
  /** The app's compare view on this snapshot against now (SN22, SN46; livediagram's Compare versions): each row
   *  offers Compare when it is given. */
  compare?: (snapshot: SnapshotSummary) => void;
};

type DoorContext = { door: SnapshotsDoor } | null;

const Context = createContext<DoorContext>(null);

/** The open door, or null where Snapshots are not offered. */
export function useSnapshotsDoor(): DoorContext {
  return useContext(Context);
}

/** An app host's door: null unless `allowed` (its gate) and the item has a route; one api per item and caller. */
export function useItemSnapshotsDoor(input: {
  allowed: boolean;
  itemUrl: string | null;
  noun: string;
  viewerId: string | null;
  apiFetch: SnapshotsApiDeps['apiFetch'];
  apiHeaders: SnapshotsApiDeps['apiHeaders'];
  /** The app's compare view (SN22), stable (a module function). */
  compare?: SnapshotsDoor['compare'];
}): SnapshotsDoor | null {
  const { allowed, itemUrl, noun, viewerId, apiFetch, apiHeaders, compare } = input;
  return useMemo(
    () =>
      allowed && itemUrl
        ? {
            api: snapshotsApi({ apiFetch, apiHeaders, itemUrl }),
            noun,
            viewerId,
            ...(compare ? { compare } : {}),
          }
        : null,
    // The host passes stable apiFetch and apiHeaders (module functions, or memoised on who is asking).
    [allowed, itemUrl, noun, viewerId, apiFetch, apiHeaders, compare],
  );
}

/** The editor's door from its session (liveworkspace/docs/specs/014-snapshots/snapshots.md "In the editor"): an Editor
 *  of the whole item stored on the server, never Offline, an embed, the workbench frame or a tab-scoped link
 *  (which reads as structure read-only), and never before the editor knows who is asking. The api refuses everyone
 *  else all the same, so this is presentation. */
export function useEditorSnapshotsDoor(input: {
  hydrated: boolean;
  isOffline: boolean;
  embedMode: boolean;
  workbench: unknown;
  isStructureReadOnly: boolean;
  level: string;
  itemId: string | null;
  selfId: string | null;
  shareCode: string | null;
  /** The app's api base and item collection: `${apiBase}/${collection}/<id>`. */
  apiBase: string;
  collection: string;
  noun: string;
  apiFetch: SnapshotsApiDeps['apiFetch'];
  apiHeaders: (
    ownerId: string,
    opts: { share: string | null; body?: boolean },
  ) => Promise<HeadersInit>;
  /** The app's compare view on a snapshot (SN22), stable (a module function). */
  compare?: SnapshotsDoor['compare'];
}): SnapshotsDoor | null {
  const ownerId = input.selfId && input.selfId !== 'self' ? input.selfId : null;
  const allowed =
    input.hydrated &&
    !input.isOffline &&
    !input.embedMode &&
    !input.workbench &&
    !input.isStructureReadOnly &&
    input.level === 'edit' &&
    ownerId !== null;
  const { shareCode, apiHeaders } = input;
  const headers = useCallback(
    // Called only through an open door, which needs an owner.
    (opts: { body?: boolean }) =>
      apiHeaders(String(ownerId), { share: shareCode, body: opts.body }),
    [apiHeaders, ownerId, shareCode],
  );
  return useItemSnapshotsDoor({
    allowed,
    itemUrl: input.itemId
      ? `${input.apiBase}/${input.collection}/${encodeURIComponent(input.itemId)}`
      : null,
    noun: input.noun,
    viewerId: ownerId,
    apiFetch: input.apiFetch,
    apiHeaders: headers,
    compare: input.compare,
  });
}

export function SnapshotsDoorProvider({
  door,
  children,
}: {
  door: SnapshotsDoor | null;
  children: ReactNode;
}) {
  const value = useMemo<DoorContext>(() => (door ? { door } : null), [door]);
  return <Context.Provider value={value}>{children}</Context.Provider>;
}

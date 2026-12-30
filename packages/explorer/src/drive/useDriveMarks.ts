// Where each of the person's items stands with Google Drive, for the Explorer's marks, the bottom bar's sync icon and My
// Work's pill (liveworkspace/docs/specs/005-drive/drive.md "The Explorer shows each item's sync"). The config answer says
// first whether the person is connected; only then are the marks (and the connection, for the banner and the status)
// asked for, so someone who never connected costs one cheap read per Explorer and nothing more. Read once per mount,
// again when the window regains focus (at most every DRIVE_MARKS_MIN_GAP_MS), and, while anything is on its way, once
// just after the service's next pass is due (sync-state.ts nextReadIn). Nothing while the tab is hidden; no loop.
import { useCallback, useEffect, useInsertionEffect, useMemo, useRef, useState } from 'react';
import type { DriveClient } from '@liveworkspace/drive/client';
import {
  DRIVE_OFF,
  nextReadIn,
  stillSeen,
  type DriveSeenItem,
  type DriveSeenNote,
  type DriveSyncState,
} from './sync-state';

export type { DriveMark } from './sync-state';

/** The Drive service's calls the Explorer makes: a Drive client (createDriveClient) over the host's own origin. */
export type DriveMarksClient = Pick<DriveClient, 'config' | 'marks' | 'connection'> &
  Partial<Pick<DriveClient, 'check'>>;

/** A team's mirror's calls (drive.md "A team's mirror"): its admins' Google Drive card on the team's page. */
export type TeamDriveClient = Pick<
  DriveClient,
  'teamConnection' | 'renameTeamFolder' | 'disconnectTeam' | 'checkTeam'
>;

/** What a host hands the Explorer for Drive: the client, liveworkspace's origin for the banner's Reconnect, and how to
 *  open Settings › Cloud Sync in place (else the page goes to its own address with Cloud Sync named on it); `team`
 *  where the host's pages draw a team's Google Drive card. */
export type ExplorerDriveHost = {
  client: DriveMarksClient;
  workspaceOrigin: string;
  openCloudSync?: () => void;
  team?: TeamDriveClient;
};

/** The own items the Explorer saw on their way to Drive before the service listed them (sync-state.ts), kept while
 *  they are, for the sync icon's list. Noted by the marks as they draw. */
export class DriveSeen {
  private items = new Map<string, DriveSeenItem>();
  private list: DriveSeenItem[] = [];
  private readonly listeners = new Set<() => void>();

  subscribe = (listener: () => void) => {
    this.listeners.add(listener);
    return () => void this.listeners.delete(listener);
  };

  snapshot = (): readonly DriveSeenItem[] => this.list;

  /** A mark drew an item on its way, at `at`; the same item at the same save changes nothing. */
  note(entry: DriveSeenNote, at: number = Date.now()): void {
    const had = this.items.get(entry.id);
    if (
      had &&
      had.updatedAt === entry.updatedAt &&
      had.change === entry.change &&
      had.name === entry.name
    )
      return;
    this.items.set(entry.id, { ...entry, seenAt: had?.seenAt ?? at });
    this.changed();
  }

  /** Drop what the service has caught up with. */
  prune(sync: DriveSyncState): void {
    let dropped = false;
    for (const [id, entry] of this.items)
      if (!stillSeen(entry, sync)) {
        this.items.delete(id);
        dropped = true;
      }
    if (dropped) this.changed();
  }

  clear(): void {
    if (this.items.size === 0) return;
    this.items.clear();
    this.changed();
  }

  // A page of new cards notes each as it draws: one telling for them all.
  private telling = false;
  private changed() {
    this.list = [...this.items.values()];
    if (this.telling) return;
    this.telling = true;
    queueMicrotask(() => {
      this.telling = false;
      for (const listener of this.listeners) listener();
    });
  }
}

export type DriveMarks = DriveSyncState & {
  seen: DriveSeen;
  // Sync Now: the service's Check now, then a read.
  checkNow: () => Promise<void>;
};

// A focus within this long of the last read reads nothing.
export const DRIVE_MARKS_MIN_GAP_MS = 30_000;

const noCheck = async () => {};

export function useDriveMarks(
  host: ExplorerDriveHost | null | undefined,
  now: () => number = Date.now,
): DriveMarks {
  const [sync, setSync] = useState<DriveSyncState>(DRIVE_OFF);
  const [seen] = useState(() => new DriveSeen());
  const client = host?.client ?? null;
  // The clock is the caller's (a test's); read through a ref so a fresh function each render changes nothing.
  const clock = useRef(now);
  useInsertionEffect(() => {
    clock.current = now;
  });
  // The read the effect below set up, for Sync Now.
  const readNow = useRef<() => Promise<void>>(noCheck);

  useEffect(() => {
    if (!client) return;
    let live = true;
    let connected: boolean | null = null;
    let lastRead = -Infinity;
    let reading = false;
    let timer: ReturnType<typeof setTimeout> | null = null;
    let current: DriveSyncState = DRIVE_OFF;
    const streak = { syncing: 0, idle: 0 };

    const clearTimer = () => {
      if (timer !== null) clearTimeout(timer);
      timer = null;
    };

    // The next read after this one, if anything is on its way; only while the tab is shown.
    const plan = () => {
      clearTimer();
      if (!live || document.visibilityState === 'hidden') return;
      const waiting = seen.snapshot().filter((s) => stillSeen(s, current)).length;
      const wait = nextReadIn(current, waiting, clock.current(), streak);
      if (wait !== null) timer = setTimeout(() => void read(), wait);
    };

    const read = async () => {
      if (reading) return;
      reading = true;
      clearTimer();
      lastRead = clock.current();
      try {
        if (connected === null) {
          const config = await client.config();
          // A failed read says nothing either way: the next focus asks again.
          if (!config.ok) return;
          connected = config.data.enabled && config.data.connected;
        }
        if (!connected) return;
        const [answer, connection] = await Promise.all([client.marks(), client.connection()]);
        if (!live) return;
        if (connection.ok && !connection.data.connected) {
          // Disconnected elsewhere: nothing shows, as for someone never connected.
          connected = false;
          current = DRIVE_OFF;
          seen.clear();
          setSync(DRIVE_OFF);
          return;
        }
        const previous = current;
        const data = answer.ok ? answer.data : null;
        const conn = connection.ok && connection.data.connected ? connection.data : null;
        const next: DriveSyncState = {
          on: true,
          byId: data ? new Map(data.marks.map((m) => [m.id, m])) : previous.byId,
          needsReconnect: conn ? conn.status === 'needs_reconnect' : previous.needsReconnect,
          paused: conn ? conn.reason === 'plan' : previous.paused,
          status: conn?.status ?? previous.status,
          syncing: data?.syncing ?? conn?.syncing ?? previous.syncing,
          nextPassAt: data ? (data.nextPassAt ?? null) : previous.nextPassAt,
          lastSyncedAt: data?.lastSyncedAt ?? conn?.lastSyncedAt ?? previous.lastSyncedAt,
          pending: data ? (data.pending ?? []) : previous.pending,
          pendingTotal: data
            ? (data.pendingTotal ?? data.pending?.length ?? 0)
            : previous.pendingTotal,
        };
        streak.syncing = next.syncing ? streak.syncing + 1 : 0;
        const same =
          next.lastSyncedAt === previous.lastSyncedAt &&
          next.pendingTotal === previous.pendingTotal &&
          next.syncing === previous.syncing;
        streak.idle = same ? streak.idle + 1 : 0;
        current = next;
        seen.prune(next);
        setSync(next);
      } finally {
        reading = false;
        plan();
      }
    };
    readNow.current = async () => {
      // A Check now within 30 s of the last is the service's to skip; the read shows where things stand either way.
      if (connected && client.check) await client.check();
      streak.idle = 0;
      lastRead = -Infinity;
      await read();
    };

    void read();
    const onFocus = () => {
      // Someone not connected was answered once; a connection made elsewhere shows on the next visit. A failed config
      // read left `connected` unknown, so it is asked again here.
      if (connected === false) return;
      if (clock.current() - lastRead < DRIVE_MARKS_MIN_GAP_MS) return;
      streak.idle = 0;
      void read();
    };
    const onVisibility = () => {
      if (document.visibilityState === 'hidden') clearTimer();
      else if (connected) plan();
    };
    // An item a mark just saw on its way: a read once the service has had time to hear of it and pass, unless one is
    // set sooner.
    const unsubscribe = seen.subscribe(() => {
      if (!connected || reading) return;
      streak.idle = 0;
      if (timer === null) plan();
    });
    window.addEventListener('focus', onFocus);
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      live = false;
      clearTimer();
      unsubscribe();
      readNow.current = noCheck;
      window.removeEventListener('focus', onFocus);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, [client, seen]);

  const checkNow = useCallback(() => readNow.current(), []);
  return useMemo(
    () => ({ ...(client ? sync : DRIVE_OFF), seen, checkNow }),
    [client, sync, seen, checkNow],
  );
}

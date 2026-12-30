// Where the items of each space the person runs stand with Google Drive, and which of their spaces have a sync, for the
// Explorer's marks, the bottom bar's sync icon and each space's pill (liveworkspace/docs/specs/005-drive/drive.md "The
// Explorer shows each item's sync"). The config answer says first whether a space of theirs has a sync; only then are
// the marks asked for, so anyone else costs one cheap read per Explorer and nothing more. Read once per mount,
// again when the window regains focus (at most every DRIVE_MARKS_MIN_GAP_MS), and, while anything is on its way, once
// just after the next pass is due (sync-state.ts nextReadIn). Nothing while the tab is hidden; no loop.
import { useCallback, useEffect, useInsertionEffect, useMemo, useRef, useState } from 'react';
import type { DriveClient } from '@liveworkspace/drive/client';
import {
  DRIVE_OFF,
  driveStateOf,
  nextReadIn,
  runsOf,
  stillSeen,
  type DriveSeenItem,
  type DriveSeenNote,
  type DriveSyncState,
} from './sync-state';

export type { DriveMark } from './sync-state';

/** The Drive service's calls the Explorer's marks make: a Drive client (createDriveClient) over the host's own origin. */
export type DriveMarksClient = Pick<DriveClient, 'config' | 'marks'>;

/** A space's sync's calls (drive.md "The space's card"): its Google Drive card on its page, and the sync icon's Sync
 *  Now. */
export type TeamDriveClient = Pick<
  DriveClient,
  'teamConnection' | 'renameTeamFolder' | 'pauseTeam' | 'disconnectTeam' | 'checkTeam'
>;

/** What a host hands the Explorer for Drive: the client, and liveworkspace's origin, where Connect goes; `team` where
 *  the host's pages draw a space's Google Drive card. */
export type ExplorerDriveHost = {
  client: DriveMarksClient;
  workspaceOrigin: string;
  team?: TeamDriveClient;
};

/** The items the Explorer saw on their way to Drive before the service listed them (sync-state.ts), kept while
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
  // Sync Now: the service's Check now for each space they run, then a read.
  checkNow: () => Promise<void>;
  // A read now, after something on the page changed a sync (a space's card): no check, and none of the focus gap.
  reread: () => Promise<void>;
};

// A focus within this long of the last read reads nothing.
export const DRIVE_MARKS_MIN_GAP_MS = 30_000;

const noCheck = async () => {};

// What moves as a pass gets on: two reads alike in it found nothing new.
const progressOf = (sync: DriveSyncState): string =>
  JSON.stringify(
    [...runsOf(sync)].map(({ space, run }) => [
      space,
      run.lastSyncedAt,
      run.pendingTotal,
      run.syncing,
    ]),
  );

export function useDriveMarks(
  host: ExplorerDriveHost | null | undefined,
  now: () => number = Date.now,
): DriveMarks {
  const [sync, setSync] = useState<DriveSyncState>(DRIVE_OFF);
  const [seen] = useState(() => new DriveSeen());
  const client = host?.client ?? null;
  const team = useRef(host?.team);
  // The clock is the caller's (a test's); read through a ref so a fresh function each render changes nothing.
  const clock = useRef(now);
  useInsertionEffect(() => {
    clock.current = now;
    team.current = host?.team;
  });
  // The read the effect below set up, for Sync Now.
  const readNow = useRef<() => Promise<void>>(noCheck);
  const readAgain = useRef<() => Promise<void>>(noCheck);

  useEffect(() => {
    if (!client) return;
    let live = true;
    let connected: boolean | null = null;
    let lastRead = -Infinity;
    let reading = false;
    // Asked to read while reading: the answer on its way may be from before the change.
    let again = false;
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
        const answer = await client.marks();
        if (!live || !answer.ok) return;
        const next = driveStateOf(answer.data.spaces ?? []);
        if (next.spaces.size === 0) {
          // Disconnected elsewhere: nothing shows, as for someone with no sync.
          connected = false;
          current = DRIVE_OFF;
          seen.clear();
          setSync(DRIVE_OFF);
          return;
        }
        streak.syncing = [...runsOf(next)].some((s) => s.run.syncing) ? streak.syncing + 1 : 0;
        streak.idle = progressOf(next) === progressOf(current) ? streak.idle + 1 : 0;
        current = next;
        seen.prune(next);
        setSync(next);
      } finally {
        reading = false;
        if (again && live) void reread();
        else plan();
      }
    };
    // A sync made since a "no space has one" answer is found by asking the config again.
    const reread = async () => {
      if (reading) {
        again = true;
        return;
      }
      again = false;
      if (connected === false) connected = null;
      streak.idle = 0;
      await read();
    };
    readAgain.current = reread;
    readNow.current = async () => {
      // A Check now within 30 s of the last is the service's to skip; the read shows where things stand either way.
      const check = team.current?.checkTeam;
      if (connected && check)
        await Promise.all([...runsOf(current)].filter((s) => !s.paused).map((s) => check(s.space)));
      streak.idle = 0;
      lastRead = -Infinity;
      await read();
    };

    void read();
    const onFocus = () => {
      // Someone with no sync was answered once; one connected elsewhere shows on the next visit. A failed config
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
      readAgain.current = noCheck;
      window.removeEventListener('focus', onFocus);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, [client, seen]);

  const checkNow = useCallback(() => readNow.current(), []);
  const reread = useCallback(() => readAgain.current(), []);
  return useMemo(
    () => ({ ...(client ? sync : DRIVE_OFF), seen, checkNow, reread }),
    [client, sync, seen, checkNow, reread],
  );
}

// An item moving between this browser and the server, as every save of it sees the move (each product's
// docs/specs/006-*/offline-mode.md "Edits made while it moves"). A save takes the item's writes lock together with every
// other save; a move takes it alone. So a move starts once the saves on their way have landed where the item is, and a
// save asked for while it runs waits and goes, once and in order, to where the item ended up, from whichever tab it
// comes. Nothing on screen waits: only the save does.
import { readLocalStorageSafe, removeLocalStorageSafe } from '../local-storage-safe';
import { debugLog } from '../debug-log';
import { createListeners } from '../listeners';
import { isGoing } from './leaving';
import { LockWaitError, withLock } from './page-locks';

/** How long a move waits for the saves already on their way, in this tab and the others. Safe range: 3 s to 30 s. */
export const MOVE_WAIT_MS = 10_000;
const QUIET_POLL_MS = 100;
// How long the note of where an item went is kept: only a tab open since before the move reads it. Safe range: 1 h to 7 days.
const MOVED_NOTE_MS = 24 * 60 * 60_000;

// The page's one offline store, as createOfflineIds tells of it.
type Store = {
  // Its database's name, which its notes are kept under.
  name: string;
  // Asks the store itself whether it holds the item, and puts right what this tab believed.
  check: (id: string) => Promise<void>;
};
let store: Store | null = null;

export function tellStore(of: Store | null): void {
  store = of;
}

const leftServer = createListeners();
/** Told when an item joined this browser's store. The server's copy goes with its tabs' revisions, and one sent back
 *  later starts them again, so nothing known by the old numbers may be held against the new. */
export const onLeftServer = leftServer.subscribe;
export const tellLeftServer = (): void => leftServer.notify();

const movesLock = (id: string) => `liveworkspace:move:${id}`;
const writesLock = (id: string) => `liveworkspace:writes:${id}`;

/** Runs one save of an item, never while it moves: what `save` asks about where the item is holds until it is done. A
 *  page that is closing waits for nothing, as it may not live to hear the lock. Never one inside another. */
export async function whileItStays<T>(id: string, save: () => Promise<T>): Promise<T> {
  if (isGoing()) return save();
  return (await withLock(writesLock(id), { mode: 'shared' }, async () => {
    // Asked rather than trusted: a tab that slept through a move, or a browser with no BroadcastChannel, was not told.
    await store?.check(id);
    return save();
  })) as T;
}

/** Thrown where another move of the item is running, here or in another tab. */
export const MOVING = Symbol('moving');

/** Runs a move alone: MOVING where another one runs. `quiet` is asked once the saves on their way have landed: false
 *  lets them go again and asks a little later, until `refuse`'s error. */
export async function whileItMoves<T>(
  id: string,
  opts: { quiet: () => boolean; refuse: () => Error },
  move: () => Promise<T>,
): Promise<T | typeof MOVING> {
  const ran = await withLock(movesLock(id), { mode: 'exclusive', ifFree: true }, async () => {
    const until = Date.now() + MOVE_WAIT_MS;
    for (;;) {
      const left = until - Date.now();
      if (left <= 0) throw opts.refuse();
      const done = await withLock(writesLock(id), { mode: 'exclusive', waitMs: left }, async () =>
        opts.quiet() ? { is: await noted(id, move) } : null,
      ).catch((err: unknown) => {
        throw err instanceof LockWaitError ? opts.refuse() : err;
      });
      if (done) return done;
      await new Promise((r) => setTimeout(r, QUIET_POLL_MS));
    }
  });
  if (ran) return ran.is;
  debugLog('[offline] another tab is moving it');
  return MOVING;
}

// ---------------------------------------------------------------------------
// Where it went, for what cannot wait to ask the store: a closing page's last save, and the room's word that the
// server's copy is gone. In localStorage, which every tab reads at once.
// ---------------------------------------------------------------------------

export type Home = 'here' | 'server';
const MOVING_NOTE = 'moving';
const noteKey = (id = '') => `${store?.name}:moved:${id}`;

// The move, noted while it runs: what a closing page sends meanwhile may land in a copy about to go.
async function noted<T>(id: string, move: () => Promise<T>): Promise<T> {
  note(id, MOVING_NOTE);
  try {
    return await move();
  } finally {
    // One called off leaves the item where it was, as before.
    if (isMoving(id)) removeLocalStorageSafe(noteKey(id));
  }
}

/** The item's home from now on, noted once its copy there is whole. */
export const noteMoved = (id: string, to: Home, now = Date.now()): void => note(id, to, now);

function note(id: string, what: Home | typeof MOVING_NOTE, now = Date.now()): void {
  if (!store) return;
  try {
    window.localStorage.setItem(noteKey(id), `${what}:${now}`);
  } catch {
    // No storage, or none left: the other tabs still hear it and ask the store before each save.
  }
}

const noteOf = (id: string): string | null =>
  (store && readLocalStorageSafe(noteKey(id))?.split(':')[0]) ?? null;

/** Where the last move took the item; null when none did lately. */
export function movedTo(id: string): Home | null {
  const to = noteOf(id);
  return to === 'here' || to === 'server' ? to : null;
}

/** Whether a move of the item runs, here or in another tab, and has not put it anywhere yet. */
export const isMoving = (id: string): boolean => noteOf(id) === MOVING_NOTE;

/** Drops the notes nobody can still need. */
export function forgetOldMoves(now = Date.now()): void {
  if (!store) return;
  try {
    const keys = Array.from({ length: window.localStorage.length }, (_, i) =>
      window.localStorage.key(i),
    );
    for (const key of keys)
      if (key?.startsWith(noteKey())) {
        const at = Number(readLocalStorageSafe(key)?.split(':')[1]);
        if (!(now - at < MOVED_NOTE_MS)) removeLocalStorageSafe(key);
      }
  } catch {
    // No storage: no notes.
  }
}

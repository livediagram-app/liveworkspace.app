// An item moving between this browser and the server, as every save of it sees the move (each product's
// docs/specs/006-*/offline-mode.md "Edits made while it moves"). A save takes the item's writes lock together with every
// other save; a move takes it alone. So a move starts once the saves on their way have landed where the item is, and a
// save asked for while it runs waits and goes, once and in order, to where the item ended up, from whichever tab it
// comes. Nothing on screen waits: only the save does. The move's own side is ./while-it-moves, which loads with the move.
import { readLocalStorageSafe, removeLocalStorageSafe } from '../local-storage-safe';
import { createListeners } from '../listeners';
import { isGoing } from './leaving';
import { withLock } from './page-locks';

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

/** The lock every save of an item holds with the others, and a move alone. */
export const writesLock = (id: string) => `liveworkspace:writes:${id}`;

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

// ---------------------------------------------------------------------------
// Where it went, for what cannot wait to ask the store: a closing page's last save, and the room's word that the
// server's copy is gone. In localStorage, which every tab reads at once.
// ---------------------------------------------------------------------------

export type Home = 'here' | 'server';
const MOVING_NOTE = 'moving';
const noteKey = (id = '') => `${store?.name}:moved:${id}`;

/** The move, noted while it runs: what a closing page sends meanwhile may land in a copy about to go. */
export const noteMoving = (id: string): void => note(id, MOVING_NOTE);
/** One called off leaves the item where it was, as before. */
export function noteMoveOver(id: string): void {
  if (isMoving(id)) removeLocalStorageSafe(noteKey(id));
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

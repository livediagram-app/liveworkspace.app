// A move of an item between this browser and the server, run alone (./item-moves has every save's side of it). Apart from
// it, as only a move needs this and every editor's first load has the other.
import { debugLog } from '../debug-log';
import { readLocalStorageSafe, removeLocalStorageSafe } from '../local-storage-safe';
import { MOVED_NOTE_MS, noteKey, noteMoveOver, noteMoving, writesLock } from './item-moves';
import { withLock } from './page-locks';

/** How long a move waits for the saves already on their way, in this tab and the others. Safe range: 3 s to 30 s. */
export const MOVE_WAIT_MS = 10_000;
const QUIET_POLL_MS = 100;

const movesLock = (id: string) => `liveworkspace:move:${id}`;

async function noted<T>(id: string, move: () => Promise<T>): Promise<T> {
  forgetOldMoves();
  noteMoving(id);
  try {
    return await move();
  } finally {
    noteMoveOver(id);
  }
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
      const waited = new AbortController();
      const timer = setTimeout(() => waited.abort(), left);
      const alone = { mode: 'exclusive', signal: waited.signal } as const;
      const done = await withLock(writesLock(id), alone, async () => {
        clearTimeout(timer);
        return opts.quiet() ? { is: await noted(id, move) } : null;
      }).catch((err: unknown) => {
        clearTimeout(timer);
        throw waited.signal.aborted ? opts.refuse() : err;
      });
      if (done) return done;
      await new Promise((r) => setTimeout(r, QUIET_POLL_MS));
    }
  });
  if (ran) return ran.is;
  debugLog('[offline] another tab is moving it');
  return MOVING;
}

/** Drops the notes nobody can still need. */
export function forgetOldMoves(now = Date.now()): void {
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

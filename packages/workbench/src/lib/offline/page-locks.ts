// Named locks shared by every tab of this browser: many may hold one `shared`, or one alone holds it `exclusive`, and
// whoever asks first goes first. The browser's own (Web Locks) where it has them, which also lets go of a lock whose tab
// closed or crashed. Without them the same rules within this page; between tabs the store's own checks are what is left
// (each product's docs/specs/006-*/offline-mode.md "Edits made while it moves").

export type LockAsk = {
  mode: 'shared' | 'exclusive';
  // Answers null at once when somebody holds it, rather than wait.
  ifFree?: boolean;
  // Gives up the wait (never the work once begun) after this long, with LockWaitError.
  waitMs?: number;
};

/** The lock was not free in time. */
export class LockWaitError extends Error {
  constructor() {
    super('lock wait over');
    this.name = 'LockWaitError';
  }
}

type Waiting = { mode: LockAsk['mode']; go: () => void };
type Held = { shared: number; exclusive: boolean; queue: Waiting[] };
const held = new Map<string, Held>();

const mayGo = (lock: Held, mode: LockAsk['mode']) =>
  !lock.exclusive && (mode === 'shared' || lock.shared === 0);

function letNext(name: string, lock: Held): void {
  while (lock.queue[0] && mayGo(lock, lock.queue[0].mode)) lock.queue.shift()!.go();
  if (!lock.exclusive && lock.shared === 0 && lock.queue.length === 0) held.delete(name);
}

/** `withLock` by this page's own locks alone. */
export async function withPageLock<T>(
  name: string,
  ask: LockAsk,
  run: () => Promise<T>,
): Promise<T | null> {
  const lock = held.get(name) ?? { shared: 0, exclusive: false, queue: [] };
  held.set(name, lock);
  const take = () => {
    if (ask.mode === 'shared') lock.shared++;
    else lock.exclusive = true;
  };
  if (lock.queue.length === 0 && mayGo(lock, ask.mode)) take();
  else if (ask.ifFree) return null;
  else
    await new Promise<void>((resolve, reject) => {
      const waiting: Waiting = {
        mode: ask.mode,
        go: () => {
          clearTimeout(timer);
          take();
          resolve();
        },
      };
      const timer =
        ask.waitMs === undefined
          ? undefined
          : setTimeout(() => {
              lock.queue = lock.queue.filter((w) => w !== waiting);
              letNext(name, lock);
              reject(new LockWaitError());
            }, ask.waitMs);
      lock.queue.push(waiting);
    });
  try {
    return await run();
  } finally {
    if (ask.mode === 'shared') lock.shared--;
    else lock.exclusive = false;
    letNext(name, lock);
  }
}

/** Runs `run` holding the lock; null, without running it, when `ifFree` found it held. */
export async function withLock<T>(
  name: string,
  ask: LockAsk,
  run: () => Promise<T>,
): Promise<T | null> {
  const locks = typeof navigator === 'undefined' ? undefined : navigator.locks;
  if (!locks) return withPageLock(name, ask, run);
  const waiting = new AbortController();
  const timer =
    ask.waitMs === undefined ? undefined : setTimeout(() => waiting.abort(), ask.waitMs);
  let began = false;
  try {
    return await locks.request(
      name,
      { mode: ask.mode, ...(ask.ifFree ? { ifAvailable: true } : { signal: waiting.signal }) },
      async (lock) => {
        began = true;
        clearTimeout(timer);
        return lock ? run() : null;
      },
    );
  } catch (err) {
    if (began) throw err;
    if (waiting.signal.aborted) throw new LockWaitError();
    // A browser that has locks and refuses them here (a page with no storage): the page's own.
    return withPageLock(name, ask, run);
  } finally {
    clearTimeout(timer);
  }
}

// Named locks shared by every tab of this browser: many may hold one `shared`, or one alone holds it `exclusive`, and
// whoever asks first goes first. The browser's own (Web Locks) where it has them, which also lets go of a lock whose tab
// closed or crashed. Without them the same rules within this page; between tabs the store's own checks are what is left
// (each product's docs/specs/006-*/offline-mode.md "Edits made while it moves").

export type LockAsk = {
  mode: 'shared' | 'exclusive';
  // Answers null at once when somebody holds it, rather than wait.
  ifFree?: boolean;
  // Gives up the wait, never the work once begun, with the signal's reason.
  signal?: AbortSignal;
};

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
          take();
          resolve();
        },
      };
      const { signal } = ask;
      signal?.addEventListener('abort', () => {
        if (!lock.queue.includes(waiting)) return;
        lock.queue = lock.queue.filter((w) => w !== waiting);
        letNext(name, lock);
        reject(signal.reason as Error);
      });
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
  let began = false;
  try {
    return await locks.request(
      name,
      { mode: ask.mode, ...(ask.ifFree ? { ifAvailable: true } : { signal: ask.signal }) },
      async (lock) => {
        began = true;
        return lock ? run() : null;
      },
    );
  } catch (err) {
    if (began || ask.signal?.aborted) throw err;
    // A browser that has locks and refuses them here (a page with no storage): the page's own.
    return withPageLock(name, ask, run);
  }
}

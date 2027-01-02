// What each linked file on the page is to this reader (liveworkspace/docs/specs/004-index/linked-files.md "Each reader's own
// access", "Coming back"): asked of the index with their own token, every file on the page in one request. An answer that
// leaves a file out is gone; no answer is not, and is asked for again by itself. One store a page, outside React: an
// element only hears when its own file's answer changes.
import { IndexError, ITEM_LOOKUP_IDS_MAX, type Item } from '@liveworkspace/index-client';
import { fileOf, type FileSummary } from '@liveworkspace/files';
import { NO_LINKED_FILE } from '@liveworkspace/element-model/linked-file';
import { indexClient } from '../../lib/index-client';

export type LinkedFileRead =
  // Not answered yet, or nothing answers just now.
  { status: 'loading' } | { status: 'here'; item: Item; file: FileSummary } | { status: 'gone' };

/** The first ask made again after this long, then twice as long each time, up to the most. */
export const LINKED_RETRY_MS = 2_000;
export const LINKED_RETRY_MAX_MS = 60_000;
/** How often the files on a page in view are looked at again. */
export const LINKED_RECHECK_MS = 120_000;
// Coming back to a page fires two events: one look.
const RETURN_GAP_MS = 1_000;

const LOADING: LinkedFileRead = { status: 'loading' };
const GONE: LinkedFileRead = { status: 'gone' };

export type LinkedFileReads = ReturnType<typeof createLinkedFileReads>;

type Entry = { read: LinkedFileRead; listeners: Set<() => void> };

const readOf = (item: Item | undefined): LinkedFileRead => {
  if (!item || item.trashedAt || item.archivedAt) return GONE;
  const file = fileOf(item);
  return file ? { status: 'here', item, file } : GONE;
};

// Whether an element would draw the two the same.
const same = (a: LinkedFileRead, b: LinkedFileRead): boolean =>
  a.status === b.status &&
  (a.status !== 'here' ||
    b.status !== 'here' ||
    (a.item.title === b.item.title &&
      a.item.updatedAt === b.item.updatedAt &&
      a.item.access === b.item.access &&
      a.file.thumb === b.file.thumb &&
      a.file.pages === b.file.pages &&
      a.file.width === b.file.width &&
      a.file.durationMs === b.file.durationMs));

/** Nobody to ask as: the reader has no token the index takes, so the file is not theirs to see. */
const refused = (error: unknown): boolean =>
  error instanceof IndexError && (error.status === 401 || error.status === 403);

export function createLinkedFileReads(
  lookup: (ids: readonly string[]) => Promise<{ items: Item[] }>,
) {
  const entries = new Map<string, Entry>();
  let asking: Promise<void> | null = null;
  // Files asked for since the last request went.
  let wanted = new Set<string>();
  let retry: ReturnType<typeof setTimeout> | undefined;
  let wait = LINKED_RETRY_MS;
  let recheck: ReturnType<typeof setInterval> | undefined;
  let lastReturn = 0;

  const tell = (id: string, read: LinkedFileRead) => {
    const entry = entries.get(id);
    if (!entry || same(entry.read, read)) return;
    entry.read = read;
    for (const listener of [...entry.listeners]) listener();
  };

  const watched = () => [...entries].flatMap(([id, e]) => (e.listeners.size > 0 ? [id] : []));

  async function ask(ids: readonly string[]): Promise<void> {
    try {
      for (let i = 0; i < ids.length; i += ITEM_LOOKUP_IDS_MAX) {
        const some = ids.slice(i, i + ITEM_LOOKUP_IDS_MAX);
        const { items } = await lookup(some);
        const byId = new Map(items.map((item) => [item.id, item]));
        for (const id of some) tell(id, readOf(byId.get(id)));
      }
      wait = LINKED_RETRY_MS;
    } catch (error) {
      if (refused(error)) for (const id of ids) tell(id, GONE);
      // No answer, or nobody to ask as yet (a sign-in on its way): what is drawn stays, and the ask is made again.
      clearTimeout(retry);
      retry = setTimeout(() => {
        retry = undefined;
        void look(watched());
      }, wait);
      wait = Math.min(wait * 2, LINKED_RETRY_MAX_MS);
    }
  }

  // Every ask of one moment in one request, the next waiting for it.
  function look(ids: readonly string[]): Promise<void> {
    for (const id of ids) if (id !== NO_LINKED_FILE) wanted.add(id);
    if (wanted.size === 0) return Promise.resolve();
    asking ??= Promise.resolve()
      .then(() => {
        const now = [...wanted];
        wanted = new Set();
        return ask(now);
      })
      .finally(() => {
        asking = null;
        if (wanted.size > 0) void look([]);
      });
    return asking;
  }

  const onReturn = () => {
    if (document.visibilityState === 'hidden') return;
    const now = Date.now();
    if (now - lastReturn < RETURN_GAP_MS) return;
    lastReturn = now;
    void look(watched());
  };
  const onTick = () => {
    // An ask already waiting to be made again is not made twice.
    if (document.visibilityState !== 'hidden' && retry === undefined) void look(watched());
  };

  const start = () => {
    if (recheck !== undefined) return;
    recheck = setInterval(onTick, LINKED_RECHECK_MS);
    document.addEventListener('visibilitychange', onReturn);
    window.addEventListener('focus', onReturn);
    window.addEventListener('online', onReturn);
  };
  const stop = () => {
    clearInterval(recheck);
    clearTimeout(retry);
    recheck = undefined;
    retry = undefined;
    wait = LINKED_RETRY_MS;
    document.removeEventListener('visibilitychange', onReturn);
    window.removeEventListener('focus', onReturn);
    window.removeEventListener('online', onReturn);
  };

  const entryOf = (id: string): Entry => {
    let entry = entries.get(id);
    if (!entry) {
      entry = { read: id === NO_LINKED_FILE ? GONE : LOADING, listeners: new Set() };
      entries.set(id, entry);
    }
    return entry;
  };

  return {
    get: (id: string): LinkedFileRead =>
      entries.get(id)?.read ?? (id === NO_LINKED_FILE ? GONE : LOADING),
    /** Hears when the file's answer changes, for as long as it is on the page. */
    watch(id: string, listener: () => void): () => void {
      const entry = entryOf(id);
      const first = entry.listeners.size === 0;
      entry.listeners.add(listener);
      start();
      // Kept from before it left the page, it is drawn at once and looked at again all the same.
      if (first) void look([id]);
      return () => {
        entry.listeners.delete(listener);
        if (watched().length === 0) stop();
      };
    },
    /** Looks at a file again now: its address stopped working. */
    lookAgain: (id: string): Promise<void> => look([id]),
    /** The file as it is now, for an element about to be made of it. */
    async read(id: string): Promise<LinkedFileRead> {
      entryOf(id);
      await look([id]);
      return entries.get(id)!.read;
    },
    /** A file just chosen from a list: what the list said of it. */
    know(item: Item): void {
      entryOf(item.id);
      tell(item.id, readOf(item));
    },
  };
}

/** This page's. */
export const linkedFileReads = createLinkedFileReads((ids) => indexClient.lookupItems(ids));

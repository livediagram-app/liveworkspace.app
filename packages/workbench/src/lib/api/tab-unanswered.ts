// The tab saves this editor sent whose answer it does not have (each product's docs/specs/006-*/delta-saves.md "A save
// nobody answered"): one still out, or one whose request failed, which the api may have stored all the same. Kept per
// tab until the copy held here is newer than the one the save was made over: by then the save is either in it or was
// refused for it.
import { tabSaveDigest } from '@liveworkspace/api-schema/tab-delta';
import { ApiError } from './api-error';
import { TabStaleError } from './tab-stale';

/** The unanswered saves kept for one tab: the first, which is the one that can have landed when every later one was
 *  made over the same copy, and the newest. Safe range: 2 to 8. */
export const UNANSWERED_SAVES_MAX = 4;

/** A save as sent: the revision it was made over (null when none was known), the tab, and the elements on the wire. */
export type SentSave<T, E> = { over: number | null; tab: T; elements: E[] };

const digests = new WeakMap<object, string>();

/** `tabSaveDigest` of what `save` put on the wire, taken once: the page's draft and its closing save both name it. */
export function sentDigest(save: object, wire: object): string {
  const digest = digests.get(save) ?? tabSaveDigest(wire);
  digests.set(save, digest);
  return digest;
}

// Whether the api answered that it stored nothing. A 5xx is no such answer: a gateway can give up on a save that lands.
function wasRefused(err: unknown): boolean {
  return err instanceof TabStaleError || (err instanceof ApiError && err.status < 500);
}

export function createUnansweredSaves<T, E>() {
  type Kept = SentSave<T, E> & { out: boolean };
  const saves = new Map<string, Kept[]>();
  const keyOf = (itemId: string, tabId: string) => `${itemId}␟${tabId}`;
  const keep = (key: string, kept: Kept[]) => {
    if (kept.length > 0) saves.set(key, kept);
    else saves.delete(key);
  };

  /** Runs one save, kept as unanswered until `send` settles and, when it failed without an answer, after. */
  async function track<R>(
    itemId: string,
    tabId: string,
    save: SentSave<T, E>,
    send: () => Promise<R>,
  ): Promise<R> {
    const key = keyOf(itemId, tabId);
    const mine: Kept = { ...save, out: true };
    const kept = [...(saves.get(key) ?? []), mine];
    if (kept.length > UNANSWERED_SAVES_MAX) kept.splice(1, 1);
    keep(key, kept);
    const drop = () =>
      keep(
        key,
        (saves.get(key) ?? []).filter((s) => s !== mine),
      );
    try {
      const answer = await send();
      drop();
      return answer;
    } catch (err) {
      mine.out = false;
      if (wasRefused(err)) drop();
      throw err;
    }
  }

  /** The tab's unanswered saves, oldest first. */
  function of(itemId: string, tabId: string): readonly SentSave<T, E>[] {
    return saves.get(keyOf(itemId, tabId)) ?? [];
  }

  /** The newest save of the tab still out. */
  function inFlight(itemId: string, tabId: string): SentSave<T, E> | null {
    return (saves.get(keyOf(itemId, tabId)) ?? []).findLast((s) => s.out) ?? null;
  }

  /** The copy held here is the tab at `rev`: saves made over an older one are settled. */
  function moved(itemId: string, tabId: string, rev: number): void {
    const key = keyOf(itemId, tabId);
    const kept = saves.get(key);
    if (kept)
      keep(
        key,
        kept.filter((s) => s.over !== null && s.over >= rev),
      );
  }

  return { track, of, inFlight, moved };
}

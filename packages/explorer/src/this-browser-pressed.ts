// A delete or rename of an item kept only in this browser, pressed and not landed yet (liveworkspace/docs/specs/
// 004-index/one-explorer.md "Take Offline, Sync and Delete"). An IndexedDB write needs several events to land and a
// closing page gets none, so what was pressed is kept in localStorage first, which is done when the call returns, and
// dropped once the write is done. One a closed page left is finished by the next Explorer to list the app's items
// (`finishThisBrowserPresses`, this-browser-record.ts).
export type ThisBrowserPress =
  // Deleted at `at`: a record saved since is newer than the press and stays.
  | { gone: true; at: number }
  // Renamed at `at` from `from`: a name given since stays.
  | { name: string; from: string; at: number };

const PART = ':pressed:';
const pressKey = (db: string, id: string) => `${db}${PART}${id}`;

function isPress(v: unknown): v is ThisBrowserPress {
  if (!v || typeof v !== 'object') return false;
  const p = v as Record<string, unknown>;
  if (typeof p.at !== 'number') return false;
  return p.gone === true || (typeof p.name === 'string' && typeof p.from === 'string');
}

/** Keeps a press on `id` of the offline store `db` until its write is done; answers how to drop it. A later press on
 *  the same item takes its place, and is not dropped by the earlier one's landing. */
export function keepThisBrowserPress(db: string, id: string, press: ThisBrowserPress): () => void {
  const key = pressKey(db, id);
  const raw = JSON.stringify(press);
  try {
    localStorage.setItem(key, raw);
  } catch {
    // Storage full or blocked: the write alone, as before.
    return () => {};
  }
  return () => {
    try {
      if (localStorage.getItem(key) === raw) localStorage.removeItem(key);
    } catch {
      // Blocked since: finished again at the next listing, which changes nothing.
    }
  };
}

/** Forgets a press on `id`: a new record was put under it since. */
export function dropThisBrowserPress(db: string, id: string): void {
  try {
    localStorage.removeItem(pressKey(db, id));
  } catch {
    // Blocked: nothing was kept.
  }
}

/** Where an editor keeps the last edits of `id` as its page goes (@liveworkspace/workbench/lib/offline/unsaved-edits):
 *  the start of their keys in localStorage; every item's without an id. */
export const unsavedEditsKey = (db: string, id?: string): string =>
  id === undefined ? `${db}:unsaved:` : `${db}:unsaved:${id}:`;

/** Forgets the last edits a closed page left on `id`: the item has been deleted for good. */
export function dropUnsavedEdits(db: string, id: string): void {
  try {
    for (const key of Object.keys(localStorage))
      if (key.startsWith(unsavedEditsKey(db, id))) localStorage.removeItem(key);
  } catch {
    // Blocked: nothing was kept.
  }
}

/** The press kept on `id`, or null; one that can't be read is dropped. */
export function thisBrowserPress(db: string, id: string): ThisBrowserPress | null {
  const key = pressKey(db, id);
  try {
    const raw = localStorage.getItem(key);
    if (raw === null) return null;
    try {
      const press: unknown = JSON.parse(raw);
      if (isPress(press)) return press;
    } catch {
      // Not ours to read: dropped below.
    }
    localStorage.removeItem(key);
  } catch {
    // Blocked: nothing was kept.
  }
  return null;
}

/** The presses closed pages left on `db`'s items (and any whose write is still on its way). */
export function thisBrowserPresses(db: string): { id: string; press: ThisBrowserPress }[] {
  const prefix = db + PART;
  try {
    return Object.keys(localStorage)
      .filter((key) => key.startsWith(prefix))
      .flatMap((key) => {
        const id = key.slice(prefix.length);
        const press = thisBrowserPress(db, id);
        return press ? [{ id, press }] : [];
      });
  } catch {
    return [];
  }
}

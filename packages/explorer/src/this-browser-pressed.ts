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

/** The presses closed pages left on `db`'s items (and any whose write is still on its way). */
export function thisBrowserPresses(db: string): { id: string; press: ThisBrowserPress }[] {
  const prefix = db + PART;
  try {
    return Object.keys(localStorage)
      .filter((key) => key.startsWith(prefix))
      .flatMap((key) => {
        try {
          const press: unknown = JSON.parse(localStorage.getItem(key) ?? '');
          if (isPress(press)) return [{ id: key.slice(prefix.length), press }];
        } catch {
          // Not ours to read: dropped below.
        }
        localStorage.removeItem(key);
        return [];
      });
  } catch {
    return [];
  }
}

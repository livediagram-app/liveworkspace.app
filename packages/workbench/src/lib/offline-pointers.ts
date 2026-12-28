// Offline pointers, the app's side (liveworkspace/docs/specs/004-index/one-explorer.md "Offline on liveworkspace.app"):
// the Explorer lives on liveworkspace.app, which can't read this app's browser storage, so the app sends the index a
// short list of what it keeps Offline in this browser (each item's id, title and last change, never content) and the
// Explorer lists that. The whole list goes each time, from the app's actual Offline list, two seconds after it settles,
// and at most once a day on a visit, so an entry that expired heals. An untouched new item is left out, and an
// unchanged list within the day sends nothing. Who and which browser are the token's: the index never takes them from
// the body, and the page only uses them to know when what it last sent no longer stands.
import {
  OFFLINE_POINTERS_MAX,
  OFFLINE_POINTER_TITLE_MAX,
  type App,
  type OfflinePointerItem,
} from '@liveworkspace/index-client';
import {
  readThisBrowser,
  subscribeThisBrowser,
  type ThisBrowserItem,
} from '@liveworkspace/explorer/this-browser';
import { cutText } from '@liveworkspace/model-core/text-cut';
import { INDEX_BASE } from './index-client';
import { workbench } from '../bindings';

/** How long the list must stay still before it is sent. */
export const OFFLINE_POINTERS_DEBOUNCE_MS = 2000;
/** An unchanged list is sent again after this long, on the next visit: the index keeps an entry 45 days from its last
 *  write, so a visit a day keeps it for good. */
export const OFFLINE_POINTERS_REFRESH_MS = 24 * 60 * 60 * 1000;

/** Where this browser remembers what it last sent for the app. */
export const offlinePointersSentKey = (app: App) => `liveworkspace:offline-pointers:${app}`;

type Sent = { who: string; sig: string; at: number };

/** What goes to the index: the live items (out of the Trash and Archived) changed since they were made, newest change
 *  first, at most OFFLINE_POINTERS_MAX, their titles cut. */
export function offlinePointerList(items: readonly ThisBrowserItem[]): OfflinePointerItem[] {
  return items
    .filter((i) => i.trashedAt === null && !i.archivedAt && i.updatedAt > i.createdAt)
    .sort((a, b) => b.updatedAt - a.updatedAt)
    .slice(0, OFFLINE_POINTERS_MAX)
    .map((i) => ({
      id: i.id,
      title: cutText(i.title, OFFLINE_POINTER_TITLE_MAX),
      updatedAt: i.updatedAt,
    }));
}

/** A short digest of a list (FNV-1a over its JSON): what was sent, without keeping it twice. */
export function offlinePointerSig(items: readonly OfflinePointerItem[]): string {
  const text = JSON.stringify(items);
  let hash = 0x811c9dc5;
  for (let n = 0; n < text.length; n += 1) {
    hash ^= text.charCodeAt(n);
    hash = Math.imul(hash, 0x01000193) >>> 0;
  }
  return `${items.length}.${hash.toString(36)}`;
}

const EMPTY_SIG = offlinePointerSig([]);

/** Who a token names and from which browser (`<owner>:<browser>`): a guest is its own browser, an account its
 *  session (`sid`). Null for a token that can't be read or names no session: nothing is sent for it. Read without
 *  checking it; the index checks it on every request. */
export function offlinePointerWho(token: string | null): string | null {
  const part = token?.split('.')[1];
  if (!part) return null;
  try {
    const binary = atob(part.replace(/-/g, '+').replace(/_/g, '/'));
    const claims = JSON.parse(binary) as { sub?: unknown; sid?: unknown; kind?: unknown };
    if (typeof claims.sub !== 'string' || !claims.sub) return null;
    if (claims.kind === 'guest') return `${claims.sub}:${claims.sub}`;
    return typeof claims.sid === 'string' && claims.sid ? `${claims.sub}:${claims.sid}` : null;
  } catch {
    return null;
  }
}

/** Whether a list should go: something new for this person in this browser, or the day is up. An empty list goes only
 *  to empty an entry this browser sent. */
export function offlinePointersDue(sent: Sent | null, who: string, sig: string, now: number) {
  if (!sent || sent.who !== who) return sig !== EMPTY_SIG;
  if (sent.sig !== sig) return true;
  return sig !== EMPTY_SIG && now - sent.at >= OFFLINE_POINTERS_REFRESH_MS;
}

function storage(): Storage | null {
  try {
    return typeof window === 'undefined' ? null : window.localStorage;
  } catch {
    return null;
  }
}

function readSent(app: App, store: Storage | null): Sent | null {
  try {
    const raw = store?.getItem(offlinePointersSentKey(app));
    const sent = raw ? (JSON.parse(raw) as Partial<Sent>) : null;
    return sent &&
      typeof sent.who === 'string' &&
      typeof sent.sig === 'string' &&
      typeof sent.at === 'number'
      ? (sent as Sent)
      : null;
  } catch {
    return null;
  }
}

function writeSent(app: App, sent: Sent, store: Storage | null) {
  try {
    store?.setItem(offlinePointersSentKey(app), JSON.stringify(sent));
  } catch {
    // Storage full or blocked: the next change sends again, which the index takes the same.
  }
}

/** The index's write, as this page reaches it (its own origin, the router forwarding). `keepalive`, so one sent as the
 *  page goes (a door to the Explorer followed) still lands. */
async function putPointers(app: App, items: readonly OfflinePointerItem[], token: string) {
  const res = await fetch(`${INDEX_BASE}/offline-pointers/${app}`, {
    method: 'PUT',
    keepalive: true,
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ items }),
  });
  if (!res.ok) throw new Error(`offline pointers ${res.status}`);
}

export type OfflinePointerDeps = {
  token?: () => Promise<string | null>;
  put?: typeof putPointers;
  read?: (app: App) => ThisBrowserItem[];
  subscribe?: (app: App, onChange: () => void) => () => void;
  store?: Storage | null;
  now?: () => number;
  // Send even when the list matches what this browser remembers sending: after an action, or an item the Explorer
  // lists is gone here, so an entry whose write landed as the page went (and was never remembered) can't linger.
  force?: boolean;
};

/** Sends the app's list once, if it is due. 'sent', or 'skipped' when it was not due or there is no one to send it as.
 *  A failed write throws, and what was sent is left as it was, so the next change or visit tries again. */
export async function sendOfflinePointers(
  app: App,
  deps: OfflinePointerDeps = {},
): Promise<'sent' | 'skipped'> {
  const store = deps.store === undefined ? storage() : deps.store;
  const token = await (deps.token ?? (() => workbench.api.currentBearer()))();
  const who = offlinePointerWho(token);
  if (!token || !who) return 'skipped';
  const items = offlinePointerList((deps.read ?? readThisBrowser)(app));
  const sig = offlinePointerSig(items);
  const now = (deps.now ?? Date.now)();
  if (!deps.force && !offlinePointersDue(readSent(app, store), who, sig, now)) return 'skipped';
  await (deps.put ?? putPointers)(app, items, token);
  writeSent(app, { who, sig, at: now }, store);
  return 'sent';
}

/** Keeps the app's pointers up to date while the page is open: a check as it starts (the day's visit), and one two
 *  seconds after each change of the Offline list, here or in another tab. A change still waiting as the page goes is
 *  sent then. Stops with the returned function. */
export function startOfflinePointers(app: App, deps: OfflinePointerDeps = {}): () => void {
  if (typeof window === 'undefined') return () => {};
  let timer: ReturnType<typeof setTimeout> | null = null;
  let running = false;
  let again = false;
  let stopped = false;
  const run = async () => {
    timer = null;
    if (running) {
      again = true;
      return;
    }
    running = true;
    try {
      await sendOfflinePointers(app, deps);
    } catch {
      // Not sent: the next change or visit sends it.
    } finally {
      running = false;
      if (again && !stopped) {
        again = false;
        schedule();
      }
    }
  };
  const schedule = () => {
    if (timer !== null) clearTimeout(timer);
    timer = setTimeout(() => void run(), OFFLINE_POINTERS_DEBOUNCE_MS);
  };
  // The page going (hidden, or left): a change still waiting is sent now, not lost.
  const flush = () => {
    if (timer === null) return;
    clearTimeout(timer);
    void run();
  };
  const onVisibility = () => {
    if (document.visibilityState === 'hidden') flush();
  };
  schedule();
  const unsubscribe = (deps.subscribe ?? subscribeThisBrowser)(app, schedule);
  document.addEventListener('visibilitychange', onVisibility);
  window.addEventListener('pagehide', flush);
  return () => {
    stopped = true;
    if (timer !== null) clearTimeout(timer);
    unsubscribe();
    document.removeEventListener('visibilitychange', onVisibility);
    window.removeEventListener('pagehide', flush);
  };
}

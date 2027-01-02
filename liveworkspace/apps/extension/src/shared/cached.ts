// The lists the extension's own pages keep so they paint at once (ui/hooks `useLoad`, extension.md "Speed"): in its own
// localStorage, read before the first paint, each account's dropped on sign-out and when another signs in. Never in a
// content script, where localStorage is the visited site's. The background can't reach localStorage, so it clears them
// through a page of its own (offscreen/, background/kept.ts).
const CACHE_PREFIX = 'lw-cache:';
const CACHE_OWNER = `${CACHE_PREFIX}owner`;
const CACHE_MAX_BYTES = 400_000;

export function readCached<T>(name: string | undefined): T | undefined {
  if (!name) return undefined;
  try {
    const raw = localStorage.getItem(CACHE_PREFIX + name);
    return raw ? (JSON.parse(raw) as T) : undefined;
  } catch {
    return undefined;
  }
}

/** Keeps a list, while the lists are somebody's: an answer that lands after a sign-out cleared them is not kept. */
export function writeCached(name: string | undefined, data: unknown) {
  if (!name || cachedOwner() === null) return;
  try {
    const raw = JSON.stringify(data);
    if (raw.length <= CACHE_MAX_BYTES) localStorage.setItem(CACHE_PREFIX + name, raw);
  } catch {
    // Full or unavailable: the page just loads as it did.
  }
}

/** Whose the kept lists are, or null with none kept. */
export function cachedOwner(): string | null {
  try {
    return localStorage.getItem(CACHE_OWNER);
  } catch {
    return null;
  }
}

/** Drops the kept lists unless they are `sub`'s own: signing out and in on the website, with no page of the
 *  extension open between, is never seen as a sign-out here. */
export function keepCachedFor(sub: string) {
  try {
    if (localStorage.getItem(CACHE_OWNER) === sub) return;
    forgetCached();
    localStorage.setItem(CACHE_OWNER, sub);
  } catch {
    // Unavailable: nothing was kept.
  }
}

/** Drops every kept list: on sign-out, so another account never sees the last one's items. */
export function forgetCached() {
  try {
    for (const k of Object.keys(localStorage))
      if (k.startsWith(CACHE_PREFIX)) localStorage.removeItem(k);
  } catch {
    // Unavailable: nothing was kept.
  }
}

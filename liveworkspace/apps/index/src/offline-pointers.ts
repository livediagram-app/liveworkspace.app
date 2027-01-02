// Offline pointers (liveworkspace/docs/specs/004-index/one-explorer-contracts.md "Offline pointers"): each app's list of
// what it keeps Offline in one browser, so the Explorer on liveworkspace.app, which can't read the app's storage, can
// list it. Never content: an item's id, title and last change, its app and kind. In KV, not D1: one entry per browser
// per app, replaced whole on each write and kept 45 days from it, so nothing piles up for a browser nobody comes back
// to. Closing the account deletes every one of theirs at once (account-purge.ts). The person and the browser are the
// token's alone.
//
//   PUT /offline-pointers/<app>  { items, archived? }  this browser's entry for the app, whole (both empty deletes it)
//   GET /offline-pointers                              every entry of the person's, this browser's marked `here`

import {
  APPS,
  isApp,
  offlinePointerKey,
  offlinePointerPrefix,
  OFFLINE_POINTERS_TTL_SECONDS,
  readOfflinePointers,
  type App,
  type ListedOfflinePointer,
  type OfflinePointer,
} from '@liveworkspace/index-client';
import { type Budget, budgetSpent } from './budget';
import { OFFLINE_POINTER_RETRY_AFTER_S, OFFLINE_POINTERS_OTHERS_MAX } from './config';
import type { PersonContext } from './context';
import type { Env } from './env';
import { badRequest, forbidden, json, noContent, notFound, readObject } from './http';

// `archived` beside `items`, never a mark on one: an index from before it lists the live ones alone. Absent when empty.
type Stored = { v: 1; items: OfflinePointer[]; archived?: OfflinePointer[] };
type Entry = Required<Omit<Stored, 'v'>>;
// Beside each entry, so a list can take the newest without reading every one.
type Meta = { at: number };

export async function handleOfflinePointers(ctx: PersonContext): Promise<Response> {
  const { request, segments, person } = ctx;
  const method = request.method;
  const read = method === 'GET' && segments.length === 1;
  const write = method === 'PUT' && segments.length === 2;
  if (!read && !write) return notFound();
  // Only a person's own token names a browser: a service acting for them has none to list or write.
  const browser = person.browser;
  if (!browser) return forbidden();
  if (read) return json(await listPointers(ctx.env, person.id, browser, person.kind));
  const app = segments[1]!;
  if (!isApp(app)) return notFound();
  return putPointers(ctx, app, browser);
}

async function putPointers(ctx: PersonContext, app: App, browser: string): Promise<Response> {
  const { env, request, person } = ctx;
  const limited = await overLimit(env, person.id);
  if (limited) return limited;
  const lists = readOfflinePointers(await readObject(request), app);
  if (!lists) return badRequest();
  const { items, archived } = lists;
  const kv = env.OFFLINE_POINTERS;
  // A self-hosted index without the namespace keeps nothing: the Explorer on liveworkspace.app lists no Offline items.
  if (!kv) return noContent();
  const key = offlinePointerKey(person.id, browser, app);
  if (items.length === 0 && archived.length === 0) {
    await kv.delete(key);
    return noContent();
  }
  const value: Stored = { v: 1, items, ...(archived.length ? { archived } : {}) };
  // Every write starts the 45 days again: a person who keeps coming back never loses theirs.
  await kv.put(key, JSON.stringify(value), {
    expirationTtl: OFFLINE_POINTERS_TTL_SECONDS,
    metadata: { at: Date.now() } satisfies Meta,
  });
  return noContent();
}

async function overLimit(env: Env, owner: string): Promise<Response | null> {
  if (!env.OFFLINE_POINTER_LIMITER) return null;
  const { success } = await env.OFFLINE_POINTER_LIMITER.limit({ key: `offline-pointers:${owner}` });
  if (success) return null;
  return json(
    { error: 'rate_limited' },
    { status: 429, headers: { 'Retry-After': String(OFFLINE_POINTER_RETRY_AFTER_S) } },
  );
}

const listed = (value: unknown): OfflinePointer[] => (Array.isArray(value) ? value : []);

async function readEntry(kv: KVNamespace, key: string): Promise<Entry> {
  try {
    const held = (await kv.get(key, 'json')) as Partial<Stored> | null;
    return { items: listed(held?.items), archived: listed(held?.archived) };
  } catch {
    // An entry that doesn't parse is none: the app's next write replaces it.
    return { items: [], archived: [] };
  }
}

type Listed = Record<keyof Entry, ListedOfflinePointer[]>;

async function listPointers(
  env: Env,
  owner: string,
  browser: string,
  kind: 'account' | 'guest',
): Promise<Listed> {
  const out: Listed = { items: [], archived: [] };
  const kv = env.OFFLINE_POINTERS;
  if (!kv) return out;
  // This browser's, by key: a write it just made reads back at once where it was made, which a list may not.
  const hereKeys = APPS.map((app) => offlinePointerKey(owner, browser, app));
  const here = await Promise.all(hereKeys.map((key) => readEntry(kv, key)));
  // A guest is one browser: there are no others to list.
  const others = kind === 'guest' ? [] : await otherEntries(kv, owner, new Set(hereKeys));
  const seen = new Set<string>();
  for (const [entries, mine] of [
    [here, true],
    [others, false],
  ] as const) {
    // An item this browser sent, live or archived, hides the same id in another's, so it never shows twice. Among the
    // others the newest written says which it is, so an entry a sign-out left behind never brings an archived one back.
    for (const entry of entries)
      for (const list of ['items', 'archived'] as const)
        for (const item of entry[list]) {
          if (seen.has(item.id)) continue;
          seen.add(item.id);
          out[list].push({ ...item, here: mine });
        }
  }
  for (const list of [out.items, out.archived]) list.sort((a, b) => b.updatedAt - a.updatedAt);
  return out;
}

// The person's entries from their other browsers, the newest written first, at most OFFLINE_POINTERS_OTHERS_MAX.
async function otherEntries(
  kv: KVNamespace,
  owner: string,
  skip: ReadonlySet<string>,
): Promise<Entry[]> {
  const listed = await kv.list<Meta>({ prefix: offlinePointerPrefix(owner) });
  const keys = listed.keys
    .filter((k) => !skip.has(k.name))
    .sort((a, b) => (b.metadata?.at ?? 0) - (a.metadata?.at ?? 0))
    .slice(0, OFFLINE_POINTERS_OTHERS_MAX)
    .map((k) => k.name);
  return Promise.all(keys.map((key) => readEntry(kv, key)));
}

/** Entries deleted at a time: as many connections as a Worker keeps open at once. */
const DELETED_AT_ONCE = 6;

/** Deletes every entry of a closed account's, from every browser and app; whether it got through them all within
 *  `budget`. Safe to run again: an entry already gone is nothing to delete. */
export async function deleteOfflinePointers(
  env: Env,
  owner: string,
  budget: Budget,
): Promise<boolean> {
  const kv = env.OFFLINE_POINTERS;
  if (!kv) return true;
  let cursor: string | undefined;
  do {
    if (budgetSpent(budget)) return false;
    budget.calls--;
    const page = await kv.list({ prefix: offlinePointerPrefix(owner), cursor });
    for (let from = 0; from < page.keys.length; from += DELETED_AT_ONCE) {
      if (budgetSpent(budget)) return false;
      const some = page.keys.slice(from, from + DELETED_AT_ONCE);
      budget.calls -= some.length;
      await Promise.all(some.map(({ name }) => kv.delete(name)));
    }
    cursor = page.list_complete ? undefined : page.cursor;
  } while (cursor);
  return true;
}

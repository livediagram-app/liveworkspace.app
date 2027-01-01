// What the picture moves ask (liveworkspace/docs/specs/006-media/media.md "Pictures follow their file"): the index, which
// files moved and which space each file is in now; accounts, who is a team's joined member. Each through its binding,
// with the key the two Workers share. Null is no answer: the run stops there and keeps its place.

import { isMediaApp, type MediaApp } from '@liveworkspace/media';
import { FILE_APP, INDEX_ID_MAX } from '@liveworkspace/index-client';
import { indexAppOf, type Env } from '../env';

// Items or pairs a call, the doors' own limits (index ITEM_TEAMS_MAX, accounts MAX_TEAM_MEMBER_PAIRS).
export const ASK_CHUNK = 100;
const ASK_TIMEOUT_MS = 10_000;
// Reached through the bindings: the hosts are never looked up.
const ITEM_TEAMS = 'https://index/api/index/internal/item-teams';
const ITEM_MOVES = 'https://index/api/index/internal/item-moves';
const TEAM_MEMBERS = 'https://accounts/api/account/media/team-members';

export type Doors = { index: Fetcher; indexKey: string; accounts: Fetcher; accountsKey: string };

/** The two doors, or null when this deploy lacks a binding or key. */
export function doorsOf(env: Env): Doors | null {
  const indexKey = env.INDEX_KEY_MEDIA?.trim();
  const accountsKey = env.ACCOUNTS_KEY_MEDIA?.trim();
  if (!env.INDEX || !env.ACCOUNTS || !indexKey || !accountsKey) return null;
  return { index: env.INDEX, indexKey, accounts: env.ACCOUNTS, accountsKey };
}

// Anything but a 200 with a JSON object is no answer.
async function ask<T>(door: Fetcher, url: string, key: string, body: unknown): Promise<T | null> {
  try {
    const response = await door.fetch(url, {
      method: 'POST',
      headers: { authorization: `Bearer ${key}`, 'content-type': 'application/json' },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(ASK_TIMEOUT_MS),
    });
    if (!response.ok) {
      await response.body?.cancel();
      console.warn('[media] picture moves not answered', { status: response.status });
      return null;
    }
    return (await response.json().catch(() => null)) as T | null;
  } catch (error) {
    console.warn('[media] picture moves not answered', {
      status: error instanceof Error ? error.name : 'fetch_failed',
    });
    return null;
  }
}

/** A document an app's references name. */
export type Doc = { app: MediaApp; document: string };
export const docKey = (doc: { app: string; document: string }) => `${doc.app}\n${doc.document}`;

// The index holds an item only under an id of this shape, and refuses a whole call naming any other (its codec.ts
// `isId`); the service takes any short string as a document.
const INDEX_ITEM_ID = new RegExp(`^[A-Za-z0-9_-]{1,${INDEX_ID_MAX}}$`);

/** Whether a reference can be a file whose pictures follow it: an app's item, and no liveplanner plan (its pictures stay
 *  with their uploader). A Library item's reference is no app's. */
export const isFollowed = (ref: { app: string; document: string }): ref is Doc =>
  isMediaApp(ref.app) && ref.app !== 'liveplanner.app' && INDEX_ITEM_ID.test(ref.document);

/** Where a file is now: its team, or null for its owner's My Work. */
export type Place = { team: string | null; owner: string };

/** Each file's place now, by `docKey`; one the index doesn't hold is absent. */
export async function placesOf(
  doors: Doors,
  docs: readonly Doc[],
): Promise<Map<string, Place> | null> {
  const wanted = new Map(docs.map((d) => [`${indexAppOf(d.app)}\n${d.document}`, d]));
  const items = [...wanted.values()].map((d) => ({ app: indexAppOf(d.app), id: d.document }));
  const places = new Map<string, Place>();
  for (let i = 0; i < items.length; i += ASK_CHUNK) {
    const body = await ask<{ items?: unknown }>(doors.index, ITEM_TEAMS, doors.indexKey, {
      items: items.slice(i, i + ASK_CHUNK),
    });
    if (!Array.isArray(body?.items)) return null;
    for (const row of body.items as Record<string, unknown>[]) {
      const doc = wanted.get(`${String(row?.app)}\n${String(row?.id)}`);
      if (!doc) continue;
      // An index from before it named owners: no answer, so nothing is settled for good on half of one.
      if (typeof row.owner !== 'string') return null;
      const team = typeof row.team === 'string' && row.team !== '' ? row.team : null;
      places.set(docKey(doc), { team, owner: row.owner });
    }
  }
  return places;
}

/** The same for uploaded files, by their id. */
export async function filePlacesOf(
  doors: Doors,
  ids: readonly string[],
): Promise<Map<string, Place> | null> {
  const places = new Map<string, Place>();
  for (let i = 0; i < ids.length; i += ASK_CHUNK) {
    const body = await ask<{ items?: unknown }>(doors.index, ITEM_TEAMS, doors.indexKey, {
      items: ids.slice(i, i + ASK_CHUNK).map((id) => ({ app: FILE_APP, id })),
    });
    if (!Array.isArray(body?.items)) return null;
    for (const row of body.items as Record<string, unknown>[]) {
      if (typeof row?.id !== 'string' || typeof row.owner !== 'string') return null;
      const team = typeof row.team === 'string' && row.team !== '' ? row.team : null;
      places.set(row.id, { team, owner: row.owner });
    }
  }
  return places;
}

export type Pair = { team: string; person: string };
export const pairKey = (pair: Pair) => `${pair.team}\n${pair.person}`;

/** Of `pairs`, those accounts says are joined members, by `pairKey`. */
export async function joinedOf(doors: Doors, pairs: readonly Pair[]): Promise<Set<string> | null> {
  const all = [...new Map(pairs.map((p) => [pairKey(p), p])).values()];
  const members = new Set<string>();
  for (let i = 0; i < all.length; i += ASK_CHUNK) {
    const body = await ask<{ members?: unknown }>(doors.accounts, TEAM_MEMBERS, doors.accountsKey, {
      pairs: all.slice(i, i + ASK_CHUNK),
    });
    if (!Array.isArray(body?.members)) return null;
    for (const m of body.members as Partial<Pair>[]) {
      if (typeof m?.team === 'string' && typeof m.person === 'string') {
        members.add(pairKey({ team: m.team, person: m.person }));
      }
    }
  }
  return members;
}

export type Cursor = { at: number; id: string };
/** A file's move: the space it left (a team, or a person's My Work), and when. */
export type Move = { doc: Doc; from: Place; at: number };
/** `files`: the uploaded files among them, by their item's id. */
export type MovesPage = { moves: Move[]; files: string[]; next: Cursor; more: boolean };

/** The moves between spaces after `after`, oldest first, a page. */
export async function movesAfter(doors: Doors, after: Cursor): Promise<MovesPage | null> {
  const body = await ask<Record<string, unknown>>(doors.index, ITEM_MOVES, doors.indexKey, {
    after,
  });
  const next = body?.next as Partial<Cursor> | undefined;
  if (!body || !Array.isArray(body.moves)) return null;
  if (typeof next?.at !== 'number' || typeof next.id !== 'string') return null;
  const moves = (body.moves as Record<string, unknown>[]).flatMap((m): Move[] => {
    const doc = { app: `${String(m?.app)}.app`, document: String(m?.item) };
    const from = m?.from as { team?: unknown; owner?: unknown } | undefined;
    if (!isFollowed(doc) || typeof m.at !== 'number' || !from) return [];
    const place = {
      team: typeof from.team === 'string' ? from.team : null,
      owner: typeof from.owner === 'string' ? from.owner : '',
    };
    return [{ doc, from: place, at: m.at }];
  });
  const files = (body.moves as Record<string, unknown>[]).flatMap((m) =>
    m?.app === FILE_APP && typeof m.item === 'string' ? [m.item] : [],
  );
  return { moves, files, next: { at: next.at, id: next.id }, more: body.more === true };
}

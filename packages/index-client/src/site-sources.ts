// Site sources (liveworkspace/docs/specs/004-index/site-sources.md): what a livesites site's rules need of the index
// with nobody signed in. Word that something the site shows changed, and a read of exactly those items as the rule's
// author. The shapes both sides share: the index's app routes and livesites' internal door. Pure.

import type { CrossAppChain } from './automation-steps';
import type { App } from './constants';
import type { GrantResponse } from './grant-types';
import type { Item } from './types';

// The sources one site may ask word of, each for one author.
export const SITE_SOURCES_MAX = 200;
// A save heard this soon after a rule's step wrote to the source is that step's.
export const SITE_CHAIN_MS = 2 * 60_000;
// The items one author read names or answers.
export const AUTHOR_READ_ITEMS_MAX = 60;

// The apps whose items a site shows (connected content, livesites' own spec), the only ones an author read grants.
export const SITE_SHOWN_APPS = [
  'livedocuments',
  'liveknowledge',
  'liveplanner',
  'livedesign',
  'livediagram',
] as const satisfies readonly App[];
export const isSiteShownApp = (app: unknown): app is (typeof SITE_SHOWN_APPS)[number] =>
  (SITE_SHOWN_APPS as readonly unknown[]).includes(app);

// One source a site wants word of (an item's id, or a folder's), for a rule of `author`.
export type SiteSource = { source: string; author: string };

// What the site hears: the source it named itself, and the chain when a rule's step made the change. Never a title, a
// person or what changed.
export type ShownChange = { source: string; chain?: CrossAppChain };

// What a site asks as a rule's author.
export type AuthorRead =
  | { ask: 'site' }
  | { ask: 'grant'; item: string }
  | { ask: 'lookup'; items: string[] }
  | { ask: 'folder'; folder: string };

export type AuthorReadAnswer =
  | { ok: true }
  // `trashed` with no grant: the item is in the Trash.
  | GrantResponse
  | { trashed: true }
  | { items: Item[] };

const ID = /^[A-Za-z0-9_-]{1,200}$/;
const isId = (v: unknown): v is string => typeof v === 'string' && ID.test(v);
const isRecord = (v: unknown): v is Record<string, unknown> =>
  typeof v === 'object' && v !== null && !Array.isArray(v);

/** A chain as it arrives with a notice, or undefined for none or one that does not read. */
function chainIn(v: unknown): CrossAppChain | undefined {
  if (!isRecord(v) || typeof v.id !== 'string' || !v.id || v.id.length > 100) return undefined;
  if (!Number.isInteger(v.hops) || (v.hops as number) < 0) return undefined;
  if (!Array.isArray(v.rules) || !v.rules.every((r) => typeof r === 'string' && r.length <= 300))
    return undefined;
  return { id: v.id, hops: v.hops as number, rules: v.rules as string[] };
}

/** The whole set a site pushes, each once, or null for a body that is not one. */
export function readSiteSources(body: unknown): SiteSource[] | null {
  const list = isRecord(body) ? body.sources : null;
  if (!Array.isArray(list) || list.length > SITE_SOURCES_MAX) return null;
  const out = new Map<string, SiteSource>();
  for (const s of list as unknown[]) {
    if (!isRecord(s) || !isId(s.source) || !isId(s.author) || !s.author.startsWith('user_'))
      return null;
    out.set(`${s.source} ${s.author}`, { source: s.source, author: s.author });
  }
  return [...out.values()];
}

/** The notice as livesites' door reads it, or null. */
export function readShownChange(body: unknown): ShownChange | null {
  if (!isRecord(body) || !isId(body.source)) return null;
  const chain = chainIn(body.chain);
  return { source: body.source, ...(chain ? { chain } : {}) };
}

/** An author read's body, or null. */
export function readAuthorRead(body: unknown): { author: string; read: AuthorRead } | null {
  if (!isRecord(body) || !isId(body.author) || !body.author.startsWith('user_')) return null;
  const { author, ask } = body;
  if (ask === 'site') return { author, read: { ask } };
  if (ask === 'grant' && isId(body.item)) return { author, read: { ask, item: body.item } };
  if (ask === 'folder' && isId(body.folder)) return { author, read: { ask, folder: body.folder } };
  if (
    ask === 'lookup' &&
    Array.isArray(body.items) &&
    body.items.length <= AUTHOR_READ_ITEMS_MAX &&
    body.items.every(isId)
  )
    return { author, read: { ask, items: body.items as string[] } };
  return null;
}

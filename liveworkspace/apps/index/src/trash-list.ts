// The Trash's list in the order it goes (liveworkspace/docs/specs/004-index/one-explorer-contracts.md "How long the
// Trash keeps an item", Work Tracker 2089): each item by its own purge date, the soonest first, ties by name.
//
// `items_purge_due` (migration 0040) holds that date but no scope, so walking it for one space would read every
// space's Trash up to the page. Each page reads the asked scopes' own range of `items_trash` instead and sorts that,
// the sorter keeping one page; the rows themselves are read for the page alone.
//
// A space whose tier now keeps longer than a stored date (an upgrade, or Pro off) shows the later one
// (trash-retention.ts), so its items are ordered by that later date too, on every page, or an item moved out as one
// page listed it would come again on the next.

import type { TrashCursor } from './codec';
import type { Env } from './env';
import { ITEM_COLUMNS } from './rows';
import { PURGE_DUE_SQL, trashDaysOfScopes } from './trash-retention';
import { TRASH_RETENTION_MS } from '@liveworkspace/api-schema/trash';

type BuiltQuery = { sql: string; args: unknown[] };

/** What each scope's tier keeps, in ms from the delete, for the scopes where that is longer than a stored date. */
export type TrashStays = Readonly<Record<string, number>>;

/** How items due at the same moment go: by name, ignoring the case of A to Z, by its first characters (so a cursor stays short). */
export const trashNameSql = (alias: string): string => `lower(substr(${alias}.title, 1, 60))`;

/** `scopes` as the one JSON parameter `trashDueSql` reads: each scope and what to keep its items at least. */
export const staysArg = (scopes: readonly string[], stays: TrashStays = {}): string =>
  JSON.stringify(Object.fromEntries(scopes.map((s) => [s, stays[s] ?? 0])));

/** When the item `alias` goes, as its row shows it: its date, or its scope's later one (`s`, a `json_each` of `staysArg`). */
export const trashDueSql = (alias: string): string =>
  `MAX(${PURGE_DUE_SQL.replace(/(purge_at|trashed_at)/g, `${alias}.$1`)}, ${alias}.trashed_at + s.value)`;

/** One page of the scopes' Trash. `where` (over `items i`) and `args` are the list's own narrowing. */
export function buildTrashQuery({
  scopes,
  stays,
  where,
  args,
  cursor,
  limit,
}: {
  scopes: readonly string[];
  stays?: TrashStays;
  where: readonly string[];
  args: readonly unknown[];
  cursor?: TrashCursor;
  limit: number;
}): BuiltQuery {
  const after = cursor ? 'WHERE (sort_at, sort_name, id) > (?, ?, ?)' : '';
  const sql = `SELECT ${ITEM_COLUMNS}, t.sort_at, t.sort_name FROM (
      SELECT id, sort_at, sort_name FROM (
        SELECT i.id, ${trashDueSql('i')} AS sort_at, ${trashNameSql('i')} AS sort_name
        FROM json_each(?) s CROSS JOIN items i INDEXED BY items_trash ON i.scope = s.key
        WHERE ${['i.trashed_at IS NOT NULL', ...where].join(' AND ')}) ${after}
      ORDER BY sort_at, sort_name, id LIMIT ?) t
    JOIN items i ON i.id = t.id ORDER BY t.sort_at, t.sort_name, t.id`;
  return {
    sql,
    args: [
      staysArg(scopes, stays),
      ...args,
      ...(cursor ? [cursor.at, cursor.name, cursor.id] : []),
      limit,
    ],
  };
}

/** The shortest stay stored in each scope's Trash (ms; null with none stored): whether any could be moved out. */
export function buildShortStayQuery(scopes: readonly string[]): BuiltQuery {
  return {
    sql: `SELECT s.value AS scope, (SELECT MIN(i.purge_at - i.trashed_at) FROM items i INDEXED BY items_trash
        WHERE i.scope = s.value AND i.trashed_at IS NOT NULL) AS stay FROM json_each(?) s`,
    args: [JSON.stringify(scopes)],
  };
}

export type ShortStay = { scope: string; stay: number | null };

/** What the scopes' tiers keep where it is longer than a stay stored there; null where nothing moves. No tier is asked
 *  while every stay is already the longest, and one that cannot be learnt moves nothing. */
export async function longerStays(
  env: Env,
  shortest: readonly ShortStay[],
): Promise<TrashStays | null> {
  const short = shortest.filter((s) => s.stay !== null && s.stay < TRASH_RETENTION_MS);
  if (short.length === 0) return null;
  const kept = await trashDaysOfScopes(
    env,
    short.map((s) => s.scope),
  );
  const longer = short.flatMap(({ scope, stay }) => {
    const ms = kept.get(scope);
    return ms !== undefined && ms > stay! ? [[scope, ms] as const] : [];
  });
  return longer.length > 0 ? Object.fromEntries(longer) : null;
}

// When a Community post's link (an item's `public` share link) goes without somebody deleting the link itself
// (liveworkspace/docs/specs/007-community/community.md "Restoring never republishes", "The post's link"): as its item
// comes out of the Trash, so the old address opens nothing in any app whatever the item's room has heard; and as its
// publisher takes the post down from My Shares, in their name. Archiving an item drops every link it has (archive.ts).

import type { App } from '@liveworkspace/index-client';
import { isId, isShareCode } from './codec';
import type { Env } from './env';
import { eventStatements } from './events';
import { badRequest, json, readObject } from './http';
import { getItemRow, type ItemRow } from './rows';
import type { Person } from './auth';
import { postAuditTeams, tellRevoked } from './sharing';

/** The statements that take the post's link of an item coming out of the Trash, for the restore's own batch, before the
 *  row is moved: they act only while it is still in the Trash. The audit log says the post left, once, by nobody: the
 *  room, finding the link gone, adds nothing. The last one answers the codes that went. */
export function restoredLinkStatements(
  db: D1Database,
  row: ItemRow,
  person: Person | null,
  now: number,
): D1PreparedStatement[] {
  return [
    ...eventStatements(db, {
      itemId: row.id,
      type: 'unshared',
      actorId: null,
      detail: { public: 'true' },
      auditTeams: postAuditTeams(row, person),
      at: now,
      when: {
        sql: `trashed_at IS NOT NULL
          AND EXISTS (SELECT 1 FROM share_links sl WHERE sl.item_id = items.id AND sl.public = 1)`,
        args: [],
      },
    }),
    db
      .prepare(
        `DELETE FROM share_links WHERE item_id = ? AND public = 1
           AND EXISTS (SELECT 1 FROM items i WHERE i.id = share_links.item_id AND i.trashed_at IS NOT NULL)
         RETURNING code`,
      )
      .bind(row.id),
  ];
}

/** `POST /app/community/removed`, with the app's key: `by` took the post opened by `code` down (My Shares), so its link
 *  goes, in their name in the audit log. `by` is the app's word, its verified signed-in person, who may have left the
 *  space since. `removed` is false when the link is not there (its room got to it first) or is not such a link. */
export async function handleCommunityRemoved(
  request: Request,
  env: Env,
  app: App,
  waitUntil: (promise: Promise<unknown>) => void,
): Promise<Response> {
  const input = await readObject(request);
  const code = input?.code;
  const by = input?.by;
  if (!isShareCode(code) || !isId(by) || by.includes(':')) return badRequest();
  const db = env.INDEX_DB;
  const link = await db
    .prepare('SELECT code, item_id FROM share_links WHERE code = ? AND public = 1')
    .bind(code.toUpperCase())
    .first<{ code: string; item_id: string }>();
  const row = link && (await getItemRow(env, link.item_id));
  if (!row || row.app !== app) return json({ removed: false });
  const results = await db.batch([
    ...eventStatements(db, {
      itemId: row.id,
      type: 'unshared',
      actorId: by,
      detail: { public: 'true' },
      auditTeams: postAuditTeams(row, { id: by, teams: [] }),
      at: Date.now(),
      when: { sql: 'EXISTS (SELECT 1 FROM share_links WHERE code = ?)', args: [link.code] },
    }),
    db.prepare('DELETE FROM share_links WHERE code = ?').bind(link.code),
  ]);
  const removed = results.at(-1)!.meta.changes > 0;
  if (removed) tellRevoked({ env, waitUntil }, row, [link.code]);
  return json({ removed });
}

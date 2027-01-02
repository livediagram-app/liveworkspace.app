// A file's name is its own in its folder (liveworkspace/docs/specs/006-media/files.md "Names"): one put where its name is
// taken is kept under the next that is free, `Report (1).pdf`. Asked inside the write each time, so two at one moment never
// take the same. An app's items may share a name, as they always could, with each other and with a file.

import { numberedName } from '@liveworkspace/files';
import { FILE_KIND } from '@liveworkspace/index-client';
import type { Env } from '../env';

/** SQL for whether another live file of this place has a name: `name`, `scope`, `folder` and `id` (itself, left out) are
 *  parameters or columns. ASCII letters match in either case, as the computers these came from have it. */
export const NAME_TAKEN = (name: string, scope: string, folder: string, id: string): string =>
  `EXISTS (SELECT 1 FROM items taken WHERE taken.kind = '${FILE_KIND}' AND taken.scope = ${scope}
     AND taken.folder_id IS ${folder} AND taken.trashed_at IS NULL AND taken.title = ${name} COLLATE NOCASE
     AND taken.id <> ${id})`;

type Where = { scope: string; folderId: string | null; id: string };

// Numbers looked through at a time, and how many at most: a folder with more of one name is refused nothing, its next just
// takes a number nobody would count to.
const BATCH = 100;
const BATCHES = 10;

/** The first of `Name.ext`, `Name (1).ext`, … that is free in a place. */
export async function freeFileName(env: Env, name: string, at: Where): Promise<string> {
  for (let batch = 0; batch < BATCHES; batch++) {
    const names = Array.from({ length: BATCH }, (_, i) => numberedName(name, batch * BATCH + i));
    const free = await env.INDEX_DB.prepare(
      `SELECT j.value AS name FROM json_each(?1) j WHERE NOT ${NAME_TAKEN('j.value', '?2', '?3', '?4')}
        ORDER BY j.key LIMIT 1`,
    )
      .bind(JSON.stringify(names), at.scope, at.folderId, at.id)
      .first<{ name: string }>();
    if (free) return free.name;
  }
  return numberedName(name, Date.now());
}

/** The most files given another name after their folder went and left them where it was. */
const SETTLE_MAX = 200;

/** After files came to one place together (their folder deleted): another name for each whose own is taken there. */
export async function settleFileNames(env: Env, ids: readonly string[]): Promise<void> {
  if (ids.length === 0) return;
  const { results } = await env.INDEX_DB.prepare(
    `SELECT id FROM items WHERE id IN (SELECT value FROM json_each(?1)) AND kind = '${FILE_KIND}' AND trashed_at IS NULL
        AND ${NAME_TAKEN('items.title', 'items.scope', 'items.folder_id', 'items.id')}
      ORDER BY id LIMIT ${SETTLE_MAX}`,
  )
    .bind(JSON.stringify(ids))
    .all<{ id: string }>();
  for (const { id } of results) await settleFileName(env, id);
}

const TRIES = 5;

/** After a file came to where it is (a move, a rename, a restore): gives it another name where its own is taken there.
 *  Answers the name it has now. */
export async function settleFileName(env: Env, id: string): Promise<string | null> {
  const db = env.INDEX_DB;
  for (let i = 0; i < TRIES; i++) {
    const row = await db
      .prepare(
        `SELECT title, scope, folder_id, ${NAME_TAKEN('items.title', 'items.scope', 'items.folder_id', 'items.id')} AS taken
           FROM items WHERE id = ? AND kind = '${FILE_KIND}' AND trashed_at IS NULL`,
      )
      .bind(id)
      .first<{ title: string; scope: string; folder_id: string | null; taken: number }>();
    if (!row) return null;
    if (!row.taken) return row.title;
    const name = await freeFileName(env, row.title, {
      scope: row.scope,
      folderId: row.folder_id,
      id,
    });
    await db
      .prepare(
        `UPDATE items SET title = ?1 WHERE id = ?2 AND title = ?3
           AND NOT ${NAME_TAKEN('?1', 'items.scope', 'items.folder_id', 'items.id')}`,
      )
      .bind(name, id, row.title)
      .run();
  }
  return null;
}

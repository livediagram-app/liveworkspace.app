// What a folder card shows of what is inside (`GET /folders/previews?ids=…`): for each of up to 60 of the person's
// folders, its newest few items and how many it holds, for the card's mosaic and its "N folders · N plans" line.
// One D1 batch whatever the number of folders: the newest items come from each folder's own index walk (LIMIT 4),
// and the count stops at FOLDER_COUNT_CAP, so a folder of 100,000 items costs what one of a thousand does. Subfolders
// the client already holds (it lists every folder), so they are not counted here. A third statement counts each app's
// items through the folder's whole subtree (the folder badges, liveworkspace/docs/specs/004-index/one-explorer.md
// "What a folder holds, at a glance"): every app whatever the filter, in the folder's scope only, at most
// FOLDER_COUNT_CAP items a folder, so a deep tree costs what one of a thousand items does.

import {
  FOLDER_PREVIEW_COUNT_CAP,
  FOLDER_PREVIEW_IDS_MAX,
  FOLDER_PREVIEW_ITEMS,
  isItemApp,
  type ItemApp,
  type FolderPreview,
  FILE_KIND,
} from '@liveworkspace/index-client';
import { scopesOf, spacesIn, type Person } from './auth';
import { isId } from './codec';
import { inTeamNow } from './fresh-teams';
import type { PersonContext } from './context';
import type { Env } from './env';
import { badRequest, json } from './http';
import { decorate, ITEM_COLUMNS, type ItemRow } from './rows';

const IN_JSON = 'IN (SELECT value FROM json_each(?))';

export type BuiltQuery = { sql: string; args: unknown[] };

/** The three statements of one previews read: the newest items per folder, each folder's (capped) count, and each
 *  app's count through its subtree. */
export function folderPreviewQueries(
  person: Person,
  folderIds: string[],
  app: ItemApp | null,
): { items: BuiltQuery; counts: BuiltQuery; apps: BuiltQuery } {
  const ids = JSON.stringify(folderIds);
  const scopes = JSON.stringify(scopesOf(person));
  // A page from before files is shown, and counted, none.
  const known = person.files ? '' : `AND x.kind <> '${FILE_KIND}'`;
  const appWhere = `${app ? 'AND x.app = ?' : ''} ${known}`;
  const appArgs = app ? [app] : [];
  // Only the person's own folders and their teams': anything else is answered as empty.
  const folders = `SELECT f.id FROM folders f WHERE f.id ${IN_JSON} AND f.scope ${IN_JSON}`;
  return {
    items: {
      sql: `SELECT ${ITEM_COLUMNS} FROM (${folders}) f JOIN items i ON i.id IN (
          SELECT x.id FROM items x WHERE x.folder_id = f.id AND x.trashed_at IS NULL ${appWhere}
          ORDER BY x.updated_at DESC, x.id DESC LIMIT ${FOLDER_PREVIEW_ITEMS})
        ORDER BY i.folder_id, i.updated_at DESC, i.id DESC`,
      args: [ids, scopes, ...appArgs],
    },
    counts: {
      sql: `SELECT f.id AS folder_id, (SELECT COUNT(*) FROM (
          SELECT 1 FROM items x WHERE x.folder_id = f.id AND x.trashed_at IS NULL ${appWhere}
          LIMIT ${FOLDER_PREVIEW_COUNT_CAP})) AS n
        FROM (${folders}) f`,
      args: [...appArgs, ids, scopes],
    },
    apps: {
      // Each reached folder and every folder under it (folders_parent, a step per level; UNION drops a repeat), then
      // per folder at most the cap of its subtree's live items in its scopes (items_folder), grouped by app. An app
      // acting for a person counts its own app's alone.
      sql: `WITH RECURSIVE roots(id) AS (${folders}),
        tree(root, id) AS (SELECT id, id FROM roots
          UNION SELECT t.root, c.id FROM folders c JOIN tree t ON c.parent_id = t.id)
        SELECT r.id AS folder_id, i.app AS app, COUNT(*) AS n FROM roots r JOIN items i ON i.id IN (
          SELECT x.id FROM tree t CROSS JOIN items x INDEXED BY items_folder ON x.folder_id = t.id
          WHERE t.root = r.id AND x.trashed_at IS NULL AND x.scope ${IN_JSON} ${person.app ? 'AND x.app = ?' : ''} ${known}
          LIMIT ${FOLDER_PREVIEW_COUNT_CAP})
        GROUP BY r.id, i.app`,
      args: [ids, scopes, scopes, ...(person.app ? [person.app] : [])],
    },
  };
}

async function readPreviews(env: Env, person: Person, folderIds: string[], app: ItemApp | null) {
  const q = folderPreviewQueries(person, folderIds, app);
  const db = env.INDEX_DB;
  const [items, counts, apps] = (await db.batch([
    db.prepare(q.items.sql).bind(...q.items.args),
    db.prepare(q.counts.sql).bind(...q.counts.args),
    db.prepare(q.apps.sql).bind(...q.apps.args),
  ])) as [
    D1Result<ItemRow>,
    D1Result<{ folder_id: string; n: number }>,
    D1Result<{ folder_id: string; app: ItemApp; n: number }>,
  ];
  return { items, counts, apps };
}

/** Whether any of these folders is in a team the claim lacks but accounts says the person is in now. */
async function reachMoreTeams(env: Env, person: Person, folderIds: string[]): Promise<boolean> {
  if (person.kind !== 'account' || person.app || person.drive || person.export) return false;
  const { results } = await env.INDEX_DB.prepare(
    `SELECT DISTINCT team_id FROM folders WHERE id ${IN_JSON} AND team_id IS NOT NULL`,
  )
    .bind(JSON.stringify(folderIds))
    .all<{ team_id: string }>();
  let added = false;
  for (const { team_id } of results) {
    if (spacesIn(person).includes(team_id)) continue;
    if (await inTeamNow(env, person, team_id)) added = true;
  }
  return added;
}

async function folderPreviews(
  env: Env,
  person: Person,
  folderIds: string[],
  app: ItemApp | null,
): Promise<FolderPreview[]> {
  if (folderIds.length === 0) return [];
  let read = await readPreviews(env, person, folderIds, app);
  // A folder out of the claim's reach may be a team's the person is in now (joined since the token was minted, or
  // entered as its organisation's admin): asked of accounts only then, and read again when it adds a team.
  const reached = new Set(read.counts.results.map((r) => r.folder_id));
  const missed = [...new Set(folderIds)].filter((id) => !reached.has(id));
  if (missed.length > 0 && (await reachMoreTeams(env, person, missed))) {
    read = await readPreviews(env, person, folderIds, app);
  }
  const { items, counts, apps } = read;
  const decorated = await decorate(env, person, items.results);
  const byFolder = new Map<string, FolderPreview>();
  for (const row of counts.results) {
    byFolder.set(row.folder_id, { folderId: row.folder_id, itemCount: row.n, items: [], apps: {} });
  }
  for (const row of apps.results) {
    const preview = byFolder.get(row.folder_id);
    if (preview?.apps) preview.apps[row.app] = row.n;
  }
  for (const item of decorated) {
    if (item.folderId) byFolder.get(item.folderId)?.items.push(item);
  }
  // In the order asked, each folder once.
  return [...new Set(folderIds)].flatMap((id) => {
    const preview = byFolder.get(id);
    return preview ? [preview] : [];
  });
}

export async function handleFolderPreviews(ctx: PersonContext): Promise<Response> {
  const { env, url, person } = ctx;
  const raw = url.searchParams.get('ids') ?? '';
  const ids = raw === '' ? [] : raw.split(',');
  if (ids.length > FOLDER_PREVIEW_IDS_MAX || !ids.every(isId)) return badRequest('invalid_query');
  // An app acting for a person sees only its own items.
  const app = person.app ?? url.searchParams.get('app');
  if (app !== null && !isItemApp(app)) return badRequest('invalid_app');
  return json({ previews: await folderPreviews(env, person, ids, app) });
}

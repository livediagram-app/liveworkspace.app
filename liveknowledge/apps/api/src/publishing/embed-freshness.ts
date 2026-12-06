// Keeping a published page's embeds fresh (docs/specs/030-knowledgebase/publishing.md "Embedded files on the public
// site"; blueprint P43). A page records, for each file it embeds, the version its picture was drawn at
// (`published_embeds`): the index's `updatedAt`, 0 when the picture could not be drawn (the media service was down),
// or -1 when the file was not cleared. At most once per EMBED_RECHECK_MS, a public read asks the index once for every
// embedded file's last change, and marks each page whose files changed, came into or left the knowledgebase's scope,
// or still wait for a picture. The read's own refresh then draws those pages again. A site with no embeds reads one
// empty table and asks nothing.
import { knowledgeDb } from '../knowledge/knowledge-db';
import type { DocumentEnv } from '../types';
import { askEmbedScopes } from './published-embeds';

/** How often a site's embedded files are asked whether they changed: a picture trails its file by at most this, plus
 *  the index's own minute and the edge's. */
export const EMBED_RECHECK_MS = 5 * 60_000;

type Row = { tab: string; item: string; version: number };

/** Whether a page's record of a file is out of date, given what the index says now (undefined: not cleared). */
export function embedIsStale(version: number, current: number | undefined): boolean {
  if (current === undefined) return version !== -1;
  return version <= 0 || current > version;
}

/** Mark the pages whose embeds are out of date, when the last check is older than EMBED_RECHECK_MS. */
export async function recheckEmbeds(
  env: DocumentEnv,
  documentId: string,
  checkedAt: number,
  now: number,
): Promise<void> {
  if (now - checkedAt < EMBED_RECHECK_MS) return;
  const db = knowledgeDb(env);
  const { results } = await db
    .prepare('SELECT tab, item, version FROM published_embeds')
    .all<Row>();
  if (results.length === 0) return;
  const scopes = await askEmbedScopes(env, documentId, [...new Set(results.map((r) => r.item))]);
  const stale = scopes.failed
    ? new Set<string>()
    : new Set(
        results
          .filter((r) => embedIsStale(Number(r.version), scopes.shown.get(r.item)))
          .map((r) => r.tab),
      );
  await db.batch([
    ...[...stale].map((tab) =>
      db.prepare('INSERT OR IGNORE INTO published_dirty (tab) VALUES (?)').bind(tab),
    ),
    db.prepare('UPDATE published_site SET embeds_checked_at = ? WHERE id = 1').bind(now),
  ]);
  if (stale.size > 0)
    console.info('[publishing] embeds_changed', { documentId, pages: stale.size });
}

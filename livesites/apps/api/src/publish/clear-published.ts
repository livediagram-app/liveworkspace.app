// The published files of a site unpublished for 30 days, deleted (docs/specs/040-publishing/publishing.md "Unpublish";
// blueprint publish-api.md "The daily run"). Runs in the site's own Durable Object, where its every publish runs, and
// takes the site's turn, so no publish puts a file there while they go. Only what was made for the published copy:
// the site, its pictures and its history in the editor are elsewhere and are never touched.

import { BUILD_GOING, ensurePublishSchema } from './publish-schema';
import { deletePrefix, type RegistryApi } from './publish-service';
import { clearInTurn } from './run-publish';

/** `cleared`; `busy`, a publish is under way; `kept`, it is not due (live, held or taken down, or not 30 days yet). */
export type Cleared = 'cleared' | 'busy' | 'kept';

export async function clearPublished(
  siteId: string,
  on: {
    registry: Pick<RegistryApi, 'claimFiles' | 'filesDeleted'>;
    bucket: R2Bucket;
    /** The site's own tables; null for a site with nothing stored any more. */
    db: D1Database | null;
  },
): Promise<Cleared> {
  const { registry, bucket, db } = on;
  const done = await clearInTurn<Cleared>(siteId, async () => {
    if (!(await registry.claimFiles(siteId))) return 'kept';
    // Forgotten before any file goes: stopped part way, the next publish still stores every picture again.
    if (db) {
      await ensurePublishSchema(db);
      await db.batch([
        db.prepare('UPDATE publish_builds SET kept = ? WHERE kept = 1').bind(BUILD_GOING),
        db.prepare('DELETE FROM publish_pictures'),
      ]);
    }
    await deletePrefix(bucket, `sites/${siteId}/`);
    await db?.prepare('UPDATE publish_builds SET kept = 0 WHERE kept = ?').bind(BUILD_GOING).run();
    await registry.filesDeleted(siteId);
    console.info('[publish] published files deleted', { siteId });
    return 'cleared';
  });
  return done ?? 'busy';
}

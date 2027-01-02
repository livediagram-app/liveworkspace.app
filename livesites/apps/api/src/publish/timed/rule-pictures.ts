// The pictures a timed change shows (docs/specs/040-publishing/timed-changes.md "What a rule may change"). One is on no
// page, so nothing else says the site may serve it: its rule's author may put their own there, and one the site already
// serves is its own.
import type { ItemRule } from '@liveworkspace/automations/item';
import { timedPictures } from '@livesites/design/automations';
import { isPicture } from '@livesites/design/site';
import { grantOwnImages, servableImageIds } from '../../db';
import type { SiteRoom } from '../../site-room/site-room';
import type { SiteEnv } from '../../types';
import { filesDeleted, whileCopying } from '../files-turn';
import { ensurePictures, fetchWebPicture, mediaIdOf } from '../pictures';
import type { PublishContext } from '../publish-service';
import { RuleSite } from '../rule-publish';
import { author } from './timed-record';
import type { TimedRecord } from './timed-store';

/** Lets this publish carry the pictures of a change going up. */
export async function allowPictures(
  env: SiteEnv,
  pc: PublishContext,
  record: Pick<TimedRecord, 'by' | 'parts'>,
): Promise<void> {
  const ids = record.parts.flatMap((p) => {
    const id = p.kind === 'part' && isPicture(p.now) ? mediaIdOf(p.now.src, pc.ownOrigins) : null;
    return id ? [id] : [];
  });
  await allow(env, pc, ids, record.by);
}

/** A rule's pictures are copied to the site as it is saved, so one deleted from the gallery since still goes up. Not
 *  to a site whose published files were deleted: nothing is written there until it is published again. */
export async function keepRulePictures(room: SiteRoom, rules: readonly ItemRule[]): Promise<void> {
  const wanted = rules.flatMap((r) =>
    timedPictures(r).map((src) => ({ src, by: author(r)?.id ?? null })),
  );
  if (wanted.length === 0) return;
  const pc = await new RuleSite(room.requireEnv(), room.siteId!, null).pc();
  if (!pc) return;
  for (const { src, by } of wanted) {
    const id = mediaIdOf(src, pc.ownOrigins);
    if (id) await allow(room.requireEnv(), pc, [id], by);
    await whileCopying(pc.siteId, async () => {
      // Deleted stays deleted: the next publish copies it, and this runs again after.
      if (filesDeleted(await pc.registry.site(pc.siteId))) return;
      await ensurePictures(
        pc.db,
        pc.bucket,
        pc.siteId,
        [src],
        { ...pc.pictures, web: (url) => fetchWebPicture(url, { fetch: (r) => pc.fetch(r) }) },
        pc.ownOrigins,
      );
    });
  }
}

// The pictures the site may publish, with these of `by`'s own among them.
async function allow(
  env: SiteEnv,
  pc: PublishContext,
  ids: string[],
  by: string | null,
): Promise<void> {
  if (ids.length === 0) return;
  if (by) await grantOwnImages(env, ids, by, Date.now());
  const may = await servableImageIds(env, pc.siteId, ids);
  pc.pictures = { ...pc.pictures, placed: new Set([...pc.pictures.placed, ...may]) };
}

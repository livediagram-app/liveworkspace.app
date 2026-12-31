// Which images a site may serve (docs/specs/009-elements/images.md, "Placement grants"), answered in the site's
// own SQLite (its Durable Object, site-room/site-schema.ts `image_owners`, `image_grants`) by
// @liveworkspace/index-app's placement grants. livesites supplies what only it knows: how to ask the media service
// who owns an image, how the service names a person (a guest's id is a one-way hash there: media.ts mediaOwner), and
// a team's joined people (liveworkspace accounts). See the kit's image-grants.ts for the rules.
//
// A reference alone (image_refs) does not let a site serve an image: an id pasted into an unrelated design must
// not keep the bytes reachable after its reader loses access to the original. A site serves image X when X's
// owner owns the site, X's owner may place it there right now (they wrote to it since its last push, or are a
// joined member of its team), or the site holds a grant for X: written as the site pushes the images it places
// while X's owner is entitled (site-outbox.ts), and when a copy carries an image its source could serve.

import {
  createImageGrants,
  imageGrantSqlOfD1,
  type ImageGrantItem,
} from '@liveworkspace/index-app';
import { teamPeople } from '../accounts/notify';
import { mediaClient, mediaOwner, siteImageIds } from '../media';
import type { SiteEnv } from '../types';

// One per isolate, so a team's people are remembered across sites and requests. The service's and accounts'
// settings are the worker's, the same for every site: the latest env is the one asked.
let current: SiteEnv | null = null;
let grants: ReturnType<typeof createImageGrants> | null = null;

function grantsFor(env: SiteEnv) {
  current = env;
  grants ??= createImageGrants({
    lookupOwner: async (id, itemId) => {
      const media = current && mediaClient(current);
      return media ? ((await media.get(id, itemId))?.owner ?? null) : null;
    },
    mediaOwnerOf: (personId) => mediaOwner(personId),
    teamMembers: async (teamId) =>
      ((current && (await teamPeople(current, teamId))) ?? [])
        .filter((p) => p.status === 'joined' && p.userId)
        .map((p) => p.userId as string),
  });
  return grants;
}

export function clearImageGrantCachesForTests(): void {
  grants = null;
  current = null;
}

// For the item it is read for: a picture may be its space's own copy there.
const sqlOf = (env: SiteEnv, siteId?: string) => imageGrantSqlOfD1(env.SITE_DB, siteId);

async function siteItemOf(env: SiteEnv, siteId: string): Promise<ImageGrantItem | null> {
  const row = await env.SITE_DB.prepare('SELECT owner_id, team_id FROM site WHERE id = ?')
    .bind(siteId)
    .first<{ owner_id: string; team_id: string | null }>();
  return row ? { ownerId: row.owner_id || null, teamId: row.team_id } : null;
}

// The people who wrote to the site since its last push: its outbox's edit keys.
const pendingEditKeys = (env: SiteEnv, siteId: string) => async () =>
  (
    await env.SITE_DB.prepare(`SELECT key FROM outbox WHERE site_id = ? AND kind = 'edit'`)
      .bind(siteId)
      .all<{ key: string }>()
  ).results.map((r) => r.key);

// Each image's owner as the media service names them ('' for an id it does not know).
export async function imageOwners(
  env: SiteEnv,
  ids: readonly string[],
): Promise<Map<string, string>> {
  return grantsFor(env).imageOwners(sqlOf(env), ids);
}

// The images of `ids` the site may serve.
export async function servableImageIds(
  env: SiteEnv,
  siteId: string,
  ids: readonly string[],
): Promise<Set<string>> {
  if (ids.length === 0) return new Set();
  const siteItem = await siteItemOf(env, siteId);
  if (!siteItem) return new Set();
  return grantsFor(env).servableImageIds(
    sqlOf(env, siteId),
    siteItem,
    ids,
    pendingEditKeys(env, siteId),
  );
}

// The pictures a publish may copy to the public site by id whoever uploaded them: those the site places (its
// reference index) AND may serve, exactly what its editor shows. A reference alone would let anyone who learnt an
// image's id write it into their own site and publish its bytes (docs/specs/040-publishing/publishing.md "Pictures").
export async function publishablePlacedImageIds(
  env: SiteEnv,
  siteId: string,
): Promise<Set<string>> {
  return servableImageIds(env, siteId, await siteImageIds(env, siteId));
}

// The byte endpoint's share check: the site places image `imageId` (a tab-scoped visitor's tab only), answered
// from the reference index, never a tab body, AND may serve it.
export async function siteServesImage(
  env: SiteEnv,
  siteId: string,
  imageId: string,
  onlyTabId: string | null = null,
): Promise<boolean> {
  const placed = await env.SITE_DB.prepare(
    `SELECT 1 AS present
       FROM site_tabs dt
       JOIN image_refs r ON r.tab_id = dt.tab_id AND r.image_id = ?1
      WHERE dt.site_id = ?2${onlyTabId === null ? '' : ' AND dt.tab_id = ?3'}
      LIMIT 1`,
  )
    .bind(...(onlyTabId === null ? [imageId, siteId] : [imageId, siteId, onlyTabId]))
    .first<{ present: number }>();
  if (!placed) return false;
  return (await servableImageIds(env, siteId, [imageId])).has(imageId);
}

// A Participant's placement claim (routes/images.ts, which checked they may add to the site): grant each of `ids`
// that `personId` uploaded. Answers how many it granted.
export async function grantOwnImages(
  env: SiteEnv,
  ids: readonly string[],
  personId: string,
  now: number,
): Promise<number> {
  return grantsFor(env).grantOwn(sqlOf(env), ids, personId, now);
}

// As the site pushes the images it places (site-outbox.ts): grant each one whose owner is entitled to place it
// here right now (a teammate, or someone who wrote to it since the last push: `editorKeys`).
export async function grantPlacedImages(
  env: SiteEnv,
  siteId: string,
  ids: readonly string[],
  editorKeys: readonly string[],
  now: number,
): Promise<number> {
  if (ids.length === 0) return 0;
  const siteItem = await siteItemOf(env, siteId);
  if (!siteItem) return 0;
  return grantsFor(env).grantPlaced(sqlOf(env, siteId), siteItem, ids, editorKeys, now);
}

// As the site leaves team `left` for `next` (site-room/site-outbox.ts keepLeftTeamPictures): grant each of `ids`
// that is in that team's gallery, so the site keeps showing it (liveworkspace/docs/specs/006-media/media.md "Team
// galleries"). Answers how many it granted.
export async function grantLeavingImages(
  env: SiteEnv,
  siteId: string,
  left: string,
  next: ImageGrantItem,
  ids: readonly string[],
  now: number,
): Promise<number> {
  return grantsFor(env).grantLeaving(sqlOf(env, siteId), left, next, ids, now);
}

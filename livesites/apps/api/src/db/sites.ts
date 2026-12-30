// A site as this api knows it (liveworkspace/docs/specs/004-index/one-explorer.md): its content and what it knows of itself (name,
// owner, team, provenance, creation intent) live in its Durable Object's own SQLite (site-room/site-schema.ts,
// the `design` row). Where it is filed, who may open it, its sharing and its Trash state are the index's; this
// module never answers them. The read adds the owner's display name, from their profile at the liveworkspace
// accounts Worker (accounts/profiles.ts).

import type { SiteDTO, Env } from '../types';
import { getParticipant } from '../accounts/profiles';
import { readRecordedIntent } from '../site-intent-row';
import { siteRoom } from '../site-client';
import { mediaClient } from '../media';
import { isSiteSource } from '@livesites/api-schema';
import type { SiteMeta, SiteItemOutline } from '../site-room/site-content';

function siteItemOf(
  id: string,
  outline: SiteItemOutline,
  meta: SiteMeta,
  owner: { name: string | null; color: string | null } | null,
): SiteDTO {
  return {
    id,
    ownerId: meta.ownerId,
    name: meta.name,
    tabs: outline.tabs,
    // Sharing is the index's (its share links); a site read says nothing of it.
    shareable: false,
    shareCode: null,
    folderId: null,
    teamId: meta.teamId,
    source: isSiteSource(meta.source) ? meta.source : null,
    savedAt: outline.savedAt,
    createdAt: meta.createdAt,
    ownerName: owner?.name ?? null,
    ownerColor: owner?.color ?? null,
    ...readRecordedIntent({ opens_in: meta.opensIn, tab_kind: meta.tabKind }),
  };
}

// The site's outline (one call to its Durable Object, a local call inside it) and its owner's profile,
// one after the other. Null for a site never started (nothing has created or opened it).
export async function getSite(env: Env, id: string): Promise<SiteDTO | null> {
  const outline = await siteRoom(env, id).outline();
  const meta = outline.meta;
  if (!meta) return null;
  const owner = await getParticipant(env, meta.ownerId);
  return siteItemOf(id, outline, meta, owner);
}

// What the gates and notices need (owner, team, name) without the owner's profile.
export async function getSiteMeta(
  env: Env,
  id: string,
): Promise<{ id: string; ownerId: string; teamId: string | null; name: string } | null> {
  const meta = (await siteRoom(env, id).outline()).meta;
  return meta ? { id, ownerId: meta.ownerId, teamId: meta.teamId, name: meta.name } : null;
}

// What liveworkspace keeps of a site's pictures (liveworkspace/docs/specs/006-media/previews.md), for when the index purges it
// (routes/internal-items.ts): its previews go too. Workbench tickets and sessions scoped to it are liveworkspace's:
// a ticket lapses in a minute, and a session's every request is gated on the site's grant, which a
// purged site never gets again. Best effort: a preview the purge misses is unreachable (every read asks the index).
export async function purgeSitePreviews(env: Env, id: string): Promise<void> {
  const media = mediaClient(env);
  if (!media) return;
  try {
    await media.deletePreviews(id);
  } catch (err) {
    console.warn('[purge] previews not dropped', { siteId: id, error: String(err) });
  }
  // And its walkthroughs, media and all (liveworkspace/docs/specs/006-media/walkthroughs.md "Deleting").
  try {
    await media.walkthroughs.purge(id);
  } catch (err) {
    console.warn('[purge] walkthroughs not dropped', { siteId: id, error: String(err) });
  }
}

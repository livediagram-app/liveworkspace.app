// Which images a canvas may serve (docs/specs/009-elements/images.md, "Placement grants"), answered in the canvas's
// own SQLite (its Durable Object, document-schema.ts `image_owners`, `image_grants`) by @liveworkspace/index-app's
// placement grants. livediagram supplies what only it knows: how to ask the media service who owns an image, how the
// service names a person (a guest's id is a one-way hash there: media.ts mediaOwner), and a team's joined people
// (liveworkspace accounts). See the kit's image-grants.ts for the rules.

import {
  createImageGrants,
  imageGrantSqlOfD1,
  type ImageGrantItem,
} from '@liveworkspace/index-app';
import { joinedMembers } from '../liveworkspace/team-people';
import { mediaClient, mediaOwner } from '../media';
import type { DocumentEnv } from '../types';

// One per isolate, so a team's people are remembered across canvases and requests. The service's and accounts'
// settings are the worker's, the same for every canvas: the latest env is the one asked (grantsFor sets it before
// the grants that read it exist).
let current!: DocumentEnv;
let grants: ReturnType<typeof createImageGrants> | null = null;

function grantsFor(env: DocumentEnv) {
  current = env;
  grants ??= createImageGrants({
    lookupOwner: async (id, itemId) => {
      const media = mediaClient(current);
      return media ? ((await media.get(id, itemId))?.owner ?? null) : null;
    },
    mediaOwnerOf: (personId) => mediaOwner(personId),
    teamMembers: async (teamId) => joinedMembers(current, teamId),
  });
  return grants;
}

export function clearImageGrantCachesForTests(): void {
  grants = null;
}

// For the item it is read for: a picture may be its space's own copy there.
const sqlOf = (env: DocumentEnv, documentId?: string) =>
  imageGrantSqlOfD1(env.DOCUMENT_DB, documentId);

async function documentOf(env: DocumentEnv, documentId: string): Promise<ImageGrantItem | null> {
  const row = await env.DOCUMENT_DB.prepare('SELECT owner_id, team_id FROM document WHERE id = ?')
    .bind(documentId)
    .first<{ owner_id: string; team_id: string | null }>();
  return row ? { ownerId: row.owner_id || null, teamId: row.team_id } : null;
}

// The people who wrote to the canvas since its last push: its outbox's edit keys.
const pendingEditKeys = (env: DocumentEnv, documentId: string) => async () =>
  (
    await env.DOCUMENT_DB.prepare(`SELECT key FROM outbox WHERE document_id = ? AND kind = 'edit'`)
      .bind(documentId)
      .all<{ key: string }>()
  ).results.map((r) => r.key);

// Each image's owner as the media service names them ('' for an id it does not know).
export async function imageOwners(
  env: DocumentEnv,
  ids: readonly string[],
): Promise<Map<string, string>> {
  return grantsFor(env).imageOwners(sqlOf(env), ids);
}

// The images of `ids` the canvas may serve.
export async function servableImageIds(
  env: DocumentEnv,
  documentId: string,
  ids: readonly string[],
): Promise<Set<string>> {
  if (ids.length === 0) return new Set();
  const document = await documentOf(env, documentId);
  if (!document) return new Set();
  return grantsFor(env).servableImageIds(
    sqlOf(env, documentId),
    document,
    ids,
    pendingEditKeys(env, documentId),
  );
}

export async function documentMayServeImage(
  env: DocumentEnv,
  documentId: string,
  imageId: string,
): Promise<boolean> {
  return (await servableImageIds(env, documentId, [imageId])).has(imageId);
}

// A Participant's placement claim (routes/images.ts, which checked they may add to the canvas): grant each of `ids`
// that `personId` uploaded. Answers how many it granted.
export async function grantOwnImages(
  env: DocumentEnv,
  ids: readonly string[],
  personId: string,
  now: number,
): Promise<number> {
  return grantsFor(env).grantOwn(sqlOf(env), ids, personId, now);
}

// As the canvas pushes the images it places (document-outbox.ts): grant each one whose owner is entitled to place
// it here right now (a teammate, or someone who wrote to it since the last push: `editorKeys`).
export async function grantPlacedImages(
  env: DocumentEnv,
  documentId: string,
  ids: readonly string[],
  editorKeys: readonly string[],
  now: number,
): Promise<number> {
  if (ids.length === 0) return 0;
  const document = await documentOf(env, documentId);
  if (!document) return 0;
  return grantsFor(env).grantPlaced(sqlOf(env, documentId), document, ids, editorKeys, now);
}

// As the canvas leaves team `left` for `next` (document-room/document-outbox.ts keepLeftTeamPictures): grant each of `ids`
// that is in that team's gallery, so the canvas keeps showing it (liveworkspace/docs/specs/006-media/media.md "Team
// galleries"). Answers how many it granted.
export async function grantLeavingImages(
  env: DocumentEnv,
  documentId: string,
  left: string,
  next: ImageGrantItem,
  ids: readonly string[],
  now: number,
): Promise<number> {
  return grantsFor(env).grantLeaving(sqlOf(env, documentId), left, next, ids, now);
}

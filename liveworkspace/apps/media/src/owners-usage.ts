// What several owners hold, for the subscription service (liveworkspace/docs/specs/006-media/media.md "With Pro on",
// "What Subscription shows"): each one's pictures' bytes and how many walkthroughs they keep, counted here, live, from
// the same rows the caps are enforced on. The subscription service keeps no copy, so what a person is shown can never
// drift from what an upload meets, whatever changed the rows (an upload, a delete, a release, the sweeps, a copy, a
// guest's merge, an account's deletion).

import { matchesServiceKey, serviceKeys } from '@liveworkspace/api-kit/service-keys';
import { MEDIA_APP_HEADER, personOfGallery, teamGalleryOwner } from '@liveworkspace/media';
import {
  isOwnerScope,
  MEDIA_USAGE_CALLER,
  MEDIA_USAGE_OWNERS_MAX,
  parseOwnerScope,
  proEnabled,
  type MediaUsageResponse,
  type OwnerScope,
} from '@liveworkspace/subscription';
import { myWorkOwner } from '@liveworkspace/api-schema/my-work';
import type { Env } from './env';
import { UPLOAD_HOLD_MS } from './files/store';
import { badRequest, json, notFound } from './http';
import { formsOf, galleryFrom, type OwnSpaceRow } from './own-space/gallery';

/**
 * Whether a request is the subscription service's: it names itself (X-Media-App: subscription) and carries the key
 * the two Workers already share, this Worker's SUBSCRIPTION_KEY. Never with Pro off, or without the key.
 */
export async function isSubscriptionCaller(request: Request, env: Env): Promise<boolean> {
  if (request.headers.get(MEDIA_APP_HEADER) !== MEDIA_USAGE_CALLER) return false;
  const token = request.headers.get('Authorization')?.match(/^Bearer\s+(.+)$/i)?.[1];
  if (!proEnabled(env.PRO_ENABLED)) return false;
  return matchesServiceKey(token, serviceKeys(env, 'SUBSCRIPTION_KEY'));
}

type Holds = { pictures: readonly string[]; recorders: readonly string[] };

/** The owners a subscription scope's pictures and walkthroughs are kept under: an account's own gallery, or a space's
 *  (`team:<id>`, libraries.md "Pictures"), in both forms of an own space's. A walkthrough is kept under who recorded it,
 *  and counts for the space that is their own: `t:<space>` answers what `p:<person>` does. `rows`: every `own_spaces` row
 *  of a person or space asked about. */
function holdsOf(scope: OwnerScope, rows: readonly OwnSpaceRow[]): Holds | null {
  const parsed = parseOwnerScope(scope);
  if (!parsed) return null;
  const owner = parsed.kind === 'team' ? teamGalleryOwner(parsed.id) : parsed.id;
  const person = personOfGallery(owner);
  const row = rows.find((r) => r.person_id === person) ?? null;
  const pictures = formsOf(galleryFrom(owner, null, row));
  if (parsed.kind !== 'team') return { pictures, recorders: [parsed.id] };
  const recorders = rows.filter((r) => r.space_id === parsed.id).map((r) => r.person_id);
  // Nothing said of them yet: the space made for them is still their own.
  return { pictures, recorders: person && !row ? [person] : recorders };
}

/** The `own_spaces` rows of the people and spaces `scopes` name, each by its index. */
export const OWN_SPACES_SQL = `SELECT o.* FROM json_each(?1) j CROSS JOIN own_spaces o ON o.person_id = j.value
  UNION SELECT o.* FROM json_each(?2) j CROSS JOIN own_spaces o ON o.space_id = j.value`;

async function ownSpacesOf(env: Env, scopes: readonly OwnerScope[]): Promise<OwnSpaceRow[]> {
  const people: string[] = [];
  const spaces: string[] = [];
  for (const scope of scopes) {
    const parsed = parseOwnerScope(scope);
    if (!parsed) continue;
    const person = parsed.kind === 'team' ? myWorkOwner(parsed.id) : parsed.id;
    if (parsed.kind === 'team') spaces.push(parsed.id);
    if (person) people.push(person);
  }
  const { results } = await env.MEDIA_DB.prepare(OWN_SPACES_SQL)
    .bind(JSON.stringify(people), JSON.stringify(spaces))
    .all<OwnSpaceRow>();
  return results;
}

export const STORED_SQL = `SELECT owner, SUM(held) AS held FROM (
    SELECT owner, SUM(byte_size) AS held FROM images
     WHERE owner IN (SELECT value FROM json_each(?1)) GROUP BY owner
    UNION ALL SELECT owner, SUM(byte_size) FROM files
     WHERE owner IN (SELECT value FROM json_each(?1)) AND (state <> 'uploading' OR created_at > ?2) GROUP BY owner)
  GROUP BY owner`;
export const RECORDED_SQL = `SELECT owner, COUNT(*) AS held FROM walkthroughs
  WHERE owner IN (SELECT value FROM json_each(?)) GROUP BY owner`;

/** `POST /app/usage/owners` `{ owners }`: one batch of two indexed reads for all of them, once
 *  each one's gallery is known by its key. Anything else is missing. */
export async function handleOwnersUsage(
  request: Request,
  env: Env,
  path: string,
  body: unknown,
): Promise<Response> {
  if (request.method !== 'POST' || path !== '/usage/owners') return notFound();
  const owners = (body as { owners?: unknown } | undefined)?.owners;
  if (
    !Array.isArray(owners) ||
    owners.length === 0 ||
    owners.length > MEDIA_USAGE_OWNERS_MAX ||
    !owners.every(isOwnerScope)
  ) {
    return badRequest('invalid_owners');
  }
  const scopes = [...new Set(owners as OwnerScope[])];
  const rows = await ownSpacesOf(env, scopes);
  const holds = scopes.map((scope) => holdsOf(scope, rows));
  const among = (pick: (h: Holds) => readonly string[]) =>
    JSON.stringify([...new Set(holds.flatMap((h) => (h ? pick(h) : [])))]);
  const [images, walkthroughs] = await env.MEDIA_DB.batch<{ owner: string; held: number }>([
    env.MEDIA_DB.prepare(STORED_SQL).bind(
      among((h) => h.pictures),
      Date.now() - UPLOAD_HOLD_MS,
    ),
    env.MEDIA_DB.prepare(RECORDED_SQL).bind(among((h) => h.recorders)),
  ]);
  const stored = new Map(images!.results.map((row) => [row.owner, row.held]));
  const recorded = new Map(walkthroughs!.results.map((row) => [row.owner, row.held]));
  const sum = (held: Map<string, number>, of: readonly string[]) =>
    [...new Set(of)].reduce((total, owner) => total + (held.get(owner) ?? 0), 0);
  const usage: MediaUsageResponse['usage'] = {};
  scopes.forEach((scope, i) => {
    const h = holds[i];
    // One that holds nothing is left out.
    if (!h?.pictures.some((o) => stored.has(o)) && !h?.recorders.some((o) => recorded.has(o)))
      return;
    usage[scope] = {
      imageStorageBytes: sum(stored, h.pictures),
      walkthroughsStored: sum(recorded, h.recorders),
    };
  });
  const answer: MediaUsageResponse = { usage };
  return json(answer);
}

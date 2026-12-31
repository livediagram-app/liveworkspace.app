// What a tab-scoped writer may place on a card (docs/specs/026-plan/items.md "What a tab-scoped writer places"): a
// plan serves a picture through any card field holding its id (plan-room/image-grants.ts planServesImage), so a
// scoped write naming a picture only cards outside its tab hold would make it the tab's, and the byte read would then
// serve it to the link. Such a write may name a picture its tab already shows, or one the writer uploaded; an id the
// plan holds no grant for serves nothing and passes.

import type { Item } from '@liveplanner/items';
import { isOwnPicture, type GalleryTeamClaim } from '@liveworkspace/media';
import { mediaClient, mediaImageOwner, mediaOwner } from '../media';
import { IMAGE_ID_MAX } from '../plan-room/image-grants';
import { planRoom } from '../plan-client';
import type { Env } from '../types';
import { tabImageIds } from '../tab-image-ids';

// Every value of a card's fields the plan's serve check could match an image id against (planServesImage): a text
// value, a text inside a list (a Several Images field's), and an Attachments entry's id. Keyed by the field, so a
// refusal can name it.
function imageCandidates(fields: Item['fields'] | undefined): Map<string, string> {
  const out = new Map<string, string>();
  const take = (key: string, value: unknown) => {
    if (typeof value === 'string' && value.length > 0 && value.length <= IMAGE_ID_MAX) {
      if (!out.has(value)) out.set(value, key);
    }
  };
  for (const [key, value] of Object.entries(fields ?? {})) {
    if (Array.isArray(value)) {
      for (const entry of value) {
        take(key, entry);
        if (key === 'attachments' && typeof entry === 'object' && entry !== null) {
          take(key, (entry as { id?: unknown }).id);
        }
      }
    } else take(key, value);
  }
  return out;
}

/** Who writes, and their teams as their token names them: which space's gallery is their own. */
export type ImageWriter = { id: string; teams: readonly GalleryTeamClaim[] | null };

export type ScopedImageWrite = { before?: Item | null; next: Item };

/**
 * The field of the first card in `writes` naming a picture a writer confined to `tabScope` may not place, or null.
 * Only values new to their card are asked about, so a write leaving its fields alone costs nothing; otherwise one
 * room read for the plan's grants, one for those the tab shows, and the service's owner of what is left (remembered).
 */
export async function foreignImageField(
  env: Env,
  planId: string,
  tabScope: string,
  writer: ImageWriter,
  writes: readonly ScopedImageWrite[],
): Promise<{ id: string; field: string } | null> {
  const fresh = new Map<string, { id: string; field: string }>();
  for (const { before, next } of writes) {
    const held = imageCandidates(before?.fields);
    for (const [value, field] of imageCandidates(next.fields)) {
      if (!held.has(value) && !fresh.has(value)) fresh.set(value, { id: next.id, field });
    }
  }
  if (fresh.size === 0) return null;
  const foreign = await foreignImageIds(env, planId, tabScope, writer, [...fresh.keys()]);
  const first = foreign[0];
  return first === undefined ? null : fresh.get(first)!;
}

/**
 * Of `ids`, the pictures the plan holds a grant for that a writer confined to `tabScope` may not place: not shown by
 * its tab, and not the writer's own upload. In the order asked.
 */
export async function foreignImageIds(
  env: Env,
  planId: string,
  tabScope: string,
  writer: ImageWriter,
  ids: readonly string[],
): Promise<string[]> {
  const room = planRoom(env, planId);
  const granted = await room.grantedImages(ids);
  if (granted.length === 0) return [];
  const shown = new Set(await room.imagesShownOnTab(granted, tabScope));
  const rest = granted.filter((id) => !shown.has(id));
  if (rest.length === 0) return [];
  const media = mediaClient(env);
  // Without the service nothing could be uploaded here, so nothing is the writer's own.
  if (!media) return rest;
  const [own, owners] = await Promise.all([
    mediaOwner(writer.id),
    Promise.all(rest.map((id) => mediaImageOwner(media, id))),
  ]);
  return rest.filter((_, i) => !isOwnPicture(owners[i], own, writer.teams));
}

/**
 * The pictures a tab-scoped writer's tab write (`next`, a whole tab or its form) names that it may not place
 * (docs/specs/030-forms/forms.md "A tab-scoped Editor's pictures"): new to the tab as stored (`stored`), granted, not
 * shown by its tab, and not the writer's own upload. A write naming nothing new asks nothing.
 */
export async function foreignTabImages(
  env: Env,
  planId: string,
  tabScope: string,
  writer: ImageWriter,
  stored: unknown,
  next: unknown,
): Promise<Set<string>> {
  const held = tabImageIds(stored);
  const fresh = [...tabImageIds(next)].filter((id) => !held.has(id));
  if (fresh.length === 0) return new Set();
  const foreign = await foreignImageIds(env, planId, tabScope, writer, fresh);
  if (foreign.length > 0) console.info('[tabs] scoped write named a foreign picture', { planId });
  return new Set(foreign);
}

/** The answer to a scoped changeset, revert or agent form write naming a picture beyond its tab. */
export { foreignImageRefusal } from '@liveworkspace/api-kit/image-refs';

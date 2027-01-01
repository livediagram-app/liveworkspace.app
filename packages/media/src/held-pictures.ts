// A moved file's pictures as an app reads them (liveworkspace/docs/specs/006-media/media.md "Pictures follow their file"):
// whose a picture is now, when a remembered owner would refuse it, and the ids a copy of the file must name, since only
// the file itself is known to hold its space's own copies.

import type { MediaClient } from './client';

/**
 * Whose picture `id` is now, when that is not `was` (what an app remembered), as `document` holds it; null when nothing
 * changed. Asked only before a refusal, so a read that is let in never pays for it.
 */
export async function ownerSinceMoved(
  media: Pick<MediaClient, 'get'>,
  id: string,
  document: string | null,
  was: string,
): Promise<string | null> {
  const owner = (await media.get(id, document))?.owner ?? null;
  return owner !== null && owner !== was ? owner : null;
}

// Ids are UUIDs, so one is replaced wherever a body says it, an address naming it included. A shorter one is never
// looked for in the text: it could be part of a word.
const PLAIN_ID_MIN = 16;

/**
 * What a copy of `document` names in place of its pictures: `rename` over its stored text, and the ids over a list. The
 * same when it never moved, and when the service can't be asked (the copy then shows what the old ids show).
 */
export async function copiedPictureNames(
  media: Pick<MediaClient, 'held'> | null,
  document: string,
  images: readonly string[],
): Promise<{ text: (body: string) => string; ids: (list: readonly string[]) => string[] }> {
  const asked =
    media && images.length > 0 ? await media.held(document, images).catch(() => null) : null;
  if (asked && !asked.ok) console.warn('[media] held pictures not answered', asked.status);
  const held = Object.entries(asked?.ok ? asked.value.held : {}).filter(
    ([id]) => id.length >= PLAIN_ID_MIN,
  );
  const names = new Map(held);
  return {
    text: (body) => held.reduce((text, [id, now]) => text.replaceAll(id, now), body),
    ids: (list) => [...new Set(list.map((id) => names.get(id) ?? id))],
  };
}

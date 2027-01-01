// One picture copied into another gallery: a Library item's (library/pictures.ts) and a moved file's
// (picture-moves/place.ts). The copy is an ordinary image row of its new owner, deduped on the bytes' hash like any
// upload. The bytes are stored before the row, so a row never names bytes that aren't there.

import type { MediaApp } from '@liveworkspace/media';
import type { Env } from './env';
import { findBySha, insertImage, type Caps, type ImageRow } from './images';
import type { Gallery } from './own-space/gallery';

/** The copy's id in `to`'s gallery (the one it already had with those bytes, when it did), null when the picture's
 *  bytes are missing, or `full` when `caps` leave no room. `arrived`: it came with a file (images.arrived_at). */
export async function copyPicture(
  env: Env,
  bucket: R2Bucket,
  app: MediaApp,
  row: ImageRow,
  to: Gallery,
  caps: Caps,
  arrived: number | null = null,
): Promise<string | null | 'full'> {
  const held = await findBySha(env, to, row.sha256, 'any');
  if (held) return held.id;
  const object = await bucket.get(row.id);
  if (!object) {
    console.warn('[media] picture bytes missing', { id: row.id });
    return null;
  }
  const bytes = await object.arrayBuffer();
  const id = crypto.randomUUID();
  await bucket.put(id, bytes, {
    httpMetadata: { contentType: row.content_type },
    customMetadata: { owner: to.into, app },
  });
  const image = await insertImage(
    env,
    { ...row, id, app, document: null, arrived_at: arrived },
    to,
    caps,
  ).catch(async (err: unknown) => {
    await bucket.delete(id);
    throw err;
  });
  if (image) return image.id;
  await bucket.delete(id);
  // The same bytes landed for `to` at the same moment: theirs is the copy. Else the gallery is full.
  const raced = await findBySha(env, to, row.sha256, 'any');
  return raced ? raced.id : 'full';
}

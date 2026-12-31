// A library item's pictures, copied under the team's grant (liveworkspace/docs/specs/006-media/libraries.md
// "Pictures"): saved to a team, the saver's own pictures are copied into the team's gallery (`team:<id>`); placed from
// a team, the team's pictures are copied into the placer's. A copy is an ordinary image row of the new owner, deduped on
// the bytes' hash like any upload, under the same caps.

import type { MediaApp } from '@liveworkspace/media';
import { parsePositiveCap, type Env } from '../env';
import { copyPicture } from '../copy-picture';
import { imageRow, shareImage, type Caps } from '../images';
import { seesIn, type Gallery } from '../own-space/gallery';
import { ownLimits } from '../tier';

type CopyOutcome = { copies: Map<string, string> } | { full: true };

// Copies each of `ids` that `from` takes into the gallery `to`; one it doesn't, or that is gone, is left as it is.
// `payer`: whose tier `to` stores by, as the request named it. Answers each copied id's copy, or `full` when `to` can't
// take one.
export async function copyPictures(
  env: Env,
  bucket: R2Bucket,
  app: MediaApp,
  ids: readonly string[],
  from: (row: { owner: string; private_to?: string | null }) => boolean,
  to: Gallery,
  payer: string,
): Promise<CopyOutcome> {
  const copies = new Map<string, string>();
  // With Pro on the gallery copied into holds what its own tier stores (media.md "With Pro on").
  const limits = await ownLimits(env, payer);
  const caps: Caps = {
    maxBytes: limits ? limits.imageStorageBytes : parsePositiveCap(env.IMAGE_MAX_BYTES_PER_OWNER),
  };
  for (const id of ids) {
    const row = await imageRow(env, id);
    if (!row || !from(row)) continue;
    const copy = await copyPicture(env, bucket, app, row, to, caps);
    if (copy === 'full') return { full: true };
    if (!copy) continue;
    copies.set(id, copy);
    // The gallery had those bytes as a picture only one person sees: anything added there is everyone's, as an upload is.
    const held = to.converted ? await imageRow(env, copy) : null;
    if (held && !seesIn(to, held)) await shareImage(env, copy, to, row.original_name);
  }
  return { copies };
}

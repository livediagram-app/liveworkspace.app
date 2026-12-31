// A person's own space has one gallery under two names (liveworkspace/docs/specs/006-media/media.md "A person's own
// space"): their bare account id, as it was kept before the space was an ordinary one, and `team:my_<accountId>`. Every
// comparison of two gallery owners goes through here, so the two are never taken for different galleries.

import { myWorkId, myWorkOwner } from '@liveworkspace/api-schema/my-work';
import { isGuestSpace } from '@liveworkspace/api-schema/own-space';
import { teamGalleryOwner, teamOfGalleryOwner, type GalleryTeamsReader } from './team-gallery';

/** Whether a media owner is an account id alone: not a team's gallery, a guest's hash or a let-go picture's. */
export const isBareOwner = (owner: string): boolean => owner !== '' && !owner.includes(':');

/** The one name of a gallery: `x` and `team:my_x` answer the same. */
export const galleryKey = (owner: string): string =>
  isBareOwner(owner) ? teamGalleryOwner(myWorkId(owner)) : owner;

/** Whether two media owners name one gallery. */
export const sameGallery = (a: string | null | undefined, b: string | null | undefined): boolean =>
  !!a && !!b && galleryKey(a) === galleryKey(b);

/** The account a gallery was made for: `x` for `x` and `team:my_x`, null for any other. */
export function personOfGallery(owner: string): string | null {
  if (isBareOwner(owner)) return owner;
  const space = teamOfGalleryOwner(owner);
  return isGuestSpace(space) ? null : myWorkOwner(space);
}

/** Whether a picture is in the caller's own gallery (`own`, their media owner): theirs alone, or in their own space's
 *  while they are in it. For a rule that takes the caller's own pictures and no other space's. */
export async function ownsPicture(
  imageOwner: string,
  own: string,
  teams: GalleryTeamsReader,
): Promise<boolean> {
  if (imageOwner === own) return true;
  const space = teamOfGalleryOwner(imageOwner);
  return space !== null && (await teams(space)).some((t) => t.id === space && t.own === true);
}

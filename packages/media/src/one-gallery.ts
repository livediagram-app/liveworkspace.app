// A person's own space has one gallery under two names (liveworkspace/docs/specs/006-media/media.md "A person's own
// space"): their bare account id, as it was kept before the space was an ordinary one, and `team:my_<accountId>`. Every
// comparison of two gallery owners goes through here, so the two are never taken for different galleries.

import { myWorkId, myWorkOwner } from '@liveworkspace/api-schema/my-work';
import { isGuestSpace } from '@liveworkspace/api-schema/own-space';
import {
  teamGalleryOwner,
  teamOfGalleryOwner,
  type GalleryTeamClaim,
  type GalleryTeamsReader,
} from './team-gallery';

/** Whether a media owner is an account id alone: not a team's gallery, a guest's hash or a let-go picture's. */
export const isBareOwner = (owner: string): boolean => owner !== '' && !owner.includes(':');

/** The one name of a gallery: `x` and `team:my_x` answer the same. */
export const galleryKey = (owner: string): string =>
  isBareOwner(owner) ? teamGalleryOwner(myWorkId(owner)) : owner;

/** Whether two media owners name one gallery. It says nothing of who is in its space: a person's own pictures are
 *  `isOwnPicture`. */
export const sameGallery = (a: string | null | undefined, b: string | null | undefined): boolean =>
  !!a && !!b && galleryKey(a) === galleryKey(b);

/** The account a gallery was made for: `x` for `x` and `team:my_x`, null for any other. */
export function personOfGallery(owner: string): string | null {
  if (isBareOwner(owner)) return owner;
  const space = teamOfGalleryOwner(owner);
  return isGuestSpace(space) ? null : myWorkOwner(space);
}

/**
 * Whether a picture is a person's own (`own`, their media owner), for a rule that takes someone's own pictures and no
 * other space's: theirs alone, or in their own space, as the teams of their token (`claims`) say. The space made for them
 * is theirs until a claim says their own is another: someone taken out of it keeps its id in their name, and must not
 * keep its pictures, nor does being in it again make it their own. `sameGallery` is for an item's space or a past move, never for a person.
 */
export function isOwnPicture(
  imageOwner: string | null | undefined,
  own: string,
  claims: readonly GalleryTeamClaim[] | null | undefined,
): boolean {
  if (!imageOwner || !own) return false;
  if (imageOwner === own) return true;
  const space = teamOfGalleryOwner(imageOwner);
  if (space === null) return false;
  const theirs = (claims ?? []).filter((team) => team.own);
  return theirs.length > 0
    ? theirs.some((team) => team.id === space)
    : sameGallery(imageOwner, own);
}

/** The same with the caller's teams read for the space in question, and only then. */
export async function ownsPicture(
  imageOwner: string,
  own: string,
  teams: GalleryTeamsReader,
): Promise<boolean> {
  const space = teamOfGalleryOwner(imageOwner);
  return isOwnPicture(imageOwner, own, space === null ? null : await teams(space));
}

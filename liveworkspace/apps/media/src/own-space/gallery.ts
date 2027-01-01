// Which gallery a media owner names, and who sees what in it (liveworkspace/docs/specs/006-media/media.md "A person's own
// space"). Every route that takes an owner resolves it here first, by one read of a primary key.
//
//   - `x`, an account alone: that person speaking of their own gallery, which is their own space's (`own_spaces`).
//   - `team:my_x`: the space made for `x`, whoever's own it is now.
//
// The gallery of the space made for `x` has two forms, and both are read as one for good: rows kept under `x`, from before
// it was converted, and rows under `team:my_x`. A row under `x` is x's alone to see, and so is one marked `private_to` x.

import {
  galleryKey,
  isBareOwner,
  personOfGallery,
  sameGallery,
  teamGalleryOwner,
} from '@liveworkspace/media';
import { myWorkId } from '@liveworkspace/api-schema/my-work';
import type { Env } from '../env';
import { galleryOf } from '../picture-moves/held';

export type Gallery = {
  /** The gallery's one name: `team:<space>`, or a guest's own. */
  space: string;
  /** The account its rows from before it was converted are kept under. Null for a gallery that has no such form. */
  old: string | null;
  /** The owner a row added to it takes. */
  into: string;
  /** False while its rows are still kept under `old`. */
  converted: boolean;
  /** Who is asking. Null: nobody said, so what only one person sees is left out. */
  viewer: string | null;
  /** Named by the person whose own it is, as their own. */
  own: boolean;
  /** Every owner a row this asker may see here is kept under. */
  owners: string[];
};

export type OwnSpaceRow = { person_id: string; space_id: string; converted_at: number | null };

export const ownSpaceRow = (env: Env, person: string): Promise<OwnSpaceRow | null> =>
  env.MEDIA_DB.prepare('SELECT * FROM own_spaces WHERE person_id = ?')
    .bind(person)
    .first<OwnSpaceRow>();

/** The gallery `owner` names, as `viewer` sees it. A person's own bare id names its viewer too. */
export async function galleryNamed(
  env: Env,
  owner: string,
  viewer: string | null = null,
): Promise<Gallery> {
  const person = personOfGallery(owner);
  return galleryFrom(owner, viewer, person === null ? null : await ownSpaceRow(env, person));
}

/** The same, from the `own_spaces` row of the person it is named after (`personOfGallery`), already read. */
export function galleryFrom(
  owner: string,
  viewer: string | null,
  row: OwnSpaceRow | null,
): Gallery {
  const bare = isBareOwner(owner);
  const person = personOfGallery(owner);
  const asker = viewer ?? (bare ? owner : null);
  const plain = { old: null, converted: true, viewer: asker };
  if (person === null) return { ...plain, space: owner, into: owner, own: false, owners: [owner] };
  const made = teamGalleryOwner(myWorkId(person));
  const theirs = row ? teamGalleryOwner(row.space_id) : made;
  // Taken out of the space made for them: the one they have now, and what only they see in the first one still.
  if (bare && theirs !== made)
    return { ...plain, space: theirs, into: theirs, own: true, owners: [theirs, made, person] };
  const converted = typeof row?.converted_at === 'number';
  return {
    space: made,
    old: person,
    into: converted ? made : person,
    converted,
    viewer: asker,
    own: bare,
    owners: [made, person],
  };
}

/** The gallery's own rows in both forms, to bind as two parameters: what it stores and what it already has. */
export const formsOf = (gallery: Gallery): [string, string] => [
  gallery.space,
  gallery.old ?? gallery.space,
];

/** The two owners a stored row's gallery may be kept under. */
export const formsOfOwner = (owner: string): [string, string] => [
  galleryKey(owner),
  personOfGallery(owner) ?? owner,
];

/** SQL for the images (`table`) an asker sees in a gallery. `owners`, `space` and `viewer` are the parameters
 *  `seenBinds` gives, in that order. */
export const seenSql = (owners: string, space: string, viewer: string, table = 'images'): string =>
  `${table}.owner IN (SELECT value FROM json_each(${owners}))
     AND (${table}.private_to = ${viewer} OR ${table}.owner = ${viewer}
       OR (${table}.private_to IS NULL AND ${table}.owner = ${space}))`;

export const seenBinds = (gallery: Gallery): [string, string, string | null] => [
  JSON.stringify(gallery.owners),
  gallery.space,
  gallery.viewer,
];

/** `private_to` of what somebody deleted for good with their own space (end.ts): no account's id, so nobody sees or opens
 *  it while the daily run is still to take it. */
export const NOBODY = 'deleted';

type Kept = { owner: string; private_to?: string | null };

/** The same for one row. A picture its gallery let go is still that gallery's. */
export function seesIn(gallery: Gallery, row: Kept): boolean {
  const owner = galleryOf(row.owner);
  if (!gallery.owners.includes(owner)) return false;
  if (gallery.viewer !== null && (row.private_to === gallery.viewer || owner === gallery.viewer))
    return true;
  return !row.private_to && owner === gallery.space;
}

/** Whether a row is in the gallery, whoever sees it. */
export const isIn = (gallery: Gallery, row: Kept): boolean =>
  sameGallery(galleryOf(row.owner), gallery.space);

/** Whose a picture is, as the service answers it: the person who alone sees it when browsing, by their bare id as before
 *  their space was converted, else its gallery. So whoever may read it directly is the same before and after. */
export const answeredOwner = (row: Kept): string => row.private_to || galleryOf(row.owner);

// A team's gallery (liveworkspace/docs/specs/006-media/media.md "Team galleries"): the media owner `team:<teamId>`, the
// one the Library already copies a team item's pictures into. The service treats it as any owner; each app's api
// decides who acts for it from the caller's teams, by these rules, so the apps can't drift.

import { itemSpaceId, myWorkId } from '@liveworkspace/api-schema/my-work';

/** The index's grant on the item an upload is for, as far as this needs it. */
export type UploadItemGrantLike = {
  level: 'view' | 'participate' | 'edit';
  team: string | null;
  /** Whose item it is: where it names no team, it is in that person's own space. */
  owner?: string | null;
  trashed?: boolean;
};

export const TEAM_GALLERY_PREFIX = 'team:';

/** The media owner of a team's gallery. */
export function teamGalleryOwner(teamId: string): string {
  return `${TEAM_GALLERY_PREFIX}${teamId}`;
}

/** The team a gallery owner is, or null for a person's (or a guest's) own. */
export function teamOfGalleryOwner(owner: string | null | undefined): string | null {
  if (!owner || !owner.startsWith(TEAM_GALLERY_PREFIX)) return null;
  const id = owner.slice(TEAM_GALLERY_PREFIX.length);
  return id === '' ? null : id;
}

/** A team as the caller's token (or accounts) names it; `own`: the caller's own space. */
export type GalleryTeamClaim = {
  id: string;
  name?: string | null;
  role?: string | null;
  own?: true;
};

/** A team gallery the caller may act for: theirs to see, upload to and place from; `admin` also deletes. */
export type GalleryTeam = { id: string; name: string; admin: boolean; own?: true };

/** The caller's hold on `teamId`'s gallery, or null when they are not in the team. A person's own space is a space like
 *  any other here. While it is not converted, the media service still keeps its gallery as that person's alone and shows
 *  it to nobody else (media.md "A person's own space"), so nothing about it is refused here. */
export function galleryTeamIn(
  teams: readonly GalleryTeamClaim[] | null | undefined,
  teamId: string | null | undefined,
): GalleryTeam | null {
  if (!teamId) return null;
  const team = (teams ?? []).find((t) => t.id === teamId);
  if (!team) return null;
  return {
    id: team.id,
    name: team.name ?? '',
    admin: team.role === 'admin',
    ...(team.own ? { own: true as const } : {}),
  };
}

/** The caller's teams, read for one team in question (`need`): the token's claim, and accounts' answer when the
 *  claim lacks it (a team joined since the token was minted). */
export type GalleryTeamsReader = (need: string) => Promise<readonly GalleryTeamClaim[]>;

/** `shared`: the item is in the own space of someone not converted yet, and the uploader was added to it. They add to
 *  its gallery and never see it, so a bare hash is never looked up in it for them. */
export type GalleryOf = { owner: string; team: GalleryTeam | null; shared?: true };

/** The gallery a request names: `?team=<id>` (that team's, for a member; `null`, answered 404, for anyone else), or
 *  the caller's own (`own`, their bare media owner: the service knows which space is theirs). */
export async function requestGalleryOf({
  own,
  team,
  teams,
}: {
  own: string;
  team: string | null;
  teams: GalleryTeamsReader;
}): Promise<GalleryOf | null> {
  if (!team) return { owner: own, team: null };
  const held = galleryTeamIn(await teams(team), team);
  return held ? { owner: teamGalleryOwner(held.id), team: held } : null;
}

/**
 * The gallery an upload goes to (media.md "Team galleries", "Which gallery an upload goes to"):
 * - `?team=<id>` (the Explorer's team Gallery): that team's, for a member; `null` (refused, 404) for anyone else.
 * - else, for an item of a team the caller is in and may add to (a grant of edit or participate, not in the Trash):
 *   the team's, so a picture added to a team's document is the team's. In the caller's own space it is that space's
 *   too, and `team` is null: their own is no team to them.
 * - else, for an item that names no team and is someone else's whose own space the caller is in (`my_<owner>`), that
 *   space's, which pays for it.
 * - else the caller's own (`own`).
 * `teams` is read only when a team is in question, so a person's own upload costs no lookup.
 */
export async function uploadGalleryOf({
  own,
  team,
  item,
  teams,
}: {
  own: string;
  team: string | null;
  item: () => Promise<UploadItemGrantLike | null>;
  teams: GalleryTeamsReader;
}): Promise<GalleryOf | null> {
  if (team) return requestGalleryOf({ own, team, teams });
  const grant = await item();
  if (!grant || grant.level === 'view' || grant.trashed) return { owner: own, team: null };
  if (!grant.team) {
    if (!grant.owner || grant.owner === own) return { owner: own, team: null };
    const space = myWorkId(grant.owner);
    return (await teams(space)).some((t) => t.id === space)
      ? { owner: teamGalleryOwner(space), team: null, shared: true }
      : { owner: own, team: null };
  }
  const held = galleryTeamIn(await teams(grant.team), grant.team);
  if (!held) return { owner: own, team: null };
  return { owner: teamGalleryOwner(held.id), team: held.own ? null : held };
}

/** Whether a caller may read a team gallery's picture directly (a member), as an owner reads their own. */
export async function readsTeamPicture(
  imageOwner: string | null | undefined,
  teams: GalleryTeamsReader,
): Promise<boolean> {
  const team = teamOfGalleryOwner(imageOwner);
  return team !== null && galleryTeamIn(await teams(team), team) !== null;
}

/**
 * Whether a caller may read a picture only `imageOwner` sees when browsing (their gallery before their space was
 * converted, or a picture that came from it: the service names the person as its owner) through an item in that person's
 * own space: someone in the space, on an item there they may edit, whichever way the item names it. It serves a picture they just added, before the item's room has it placed; an editor of the
 * item could place it there anyway. `teams` is their token's claim alone, so a visitor's read asks accounts nothing.
 */
export async function readsMyWorkPicture(
  imageOwner: string | null | undefined,
  teams: readonly GalleryTeamClaim[] | null | undefined,
  item: () => Promise<UploadItemGrantLike | null>,
): Promise<boolean> {
  if (!imageOwner || teamOfGalleryOwner(imageOwner)) return false;
  const space = myWorkId(imageOwner);
  if (!(teams ?? []).some((t) => t.id === space)) return false;
  const grant = await item();
  if (grant?.level !== 'edit' || grant.trashed) return false;
  return (grant.team ?? itemSpaceId({ ownerId: grant.owner })) === space;
}

/** The team gallery an image picker shows first on a team's item (media.md "Team galleries", "In the editors"):
 *  the item's team's pictures, for a member, read with `list`; null on anyone else's item, for anyone else, and in the
 *  caller's own space, whose pictures the picker's own list already is. */
export async function pickerTeamGallery<Image>({
  item,
  teams,
  list,
}: {
  item: () => Promise<UploadItemGrantLike | null>;
  teams: GalleryTeamsReader;
  list: (owner: string) => Promise<Image[] | null>;
}): Promise<{ id: string; name: string; images: Image[] } | null> {
  const grant = await item();
  if (!grant?.team || grant.trashed) return null;
  const held = galleryTeamIn(await teams(grant.team), grant.team);
  if (!held || held.own) return null;
  const images = await list(teamGalleryOwner(held.id));
  return images ? { id: held.id, name: held.name, images } : null;
}

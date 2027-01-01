// Whose gallery a picture is in, for agents (liveworkspace/docs/specs/021-mcp/mcp.md "Whose gallery a picture is in"): the
// person's own by its name, or another space's, named by a file in it or by its id. The api decides who may see and use a space's
// gallery (media.md "Team galleries"); these only name the file or the space, and say in words what it answered.

import { ApiError, type ApiClient } from '@liveworkspace/api-client';
import { VerbRefusal } from '../define';
import { ownNameIn } from '../spaces';
import type { GalleryUpload } from './gallery';

/** The file a picture is for, or the space itself. Neither: the person's own gallery. */
export type GalleryOf = { file?: string | undefined; teamId?: string | undefined };

/** Where a picture for a file shared from someone's own space goes, while that space has no name to say: they own that
 *  gallery, and only they open it. */
export const SHARED_SPACE = 'the space the file is in';

export type Gallery = {
  name: string;
  // The space's id; null for the person's own.
  teamId: string | null;
  // Whether the person may delete its pictures.
  admin: boolean;
  images: GalleryUpload[];
};

type TeamPart = { id: string; name?: string; admin?: boolean; images?: GalleryUpload[] };
// The person's own space by its name; absent until they are converted, and from an older api.
type OwnPart = { own?: { id: string; name?: string } | null };
type ListAnswer = OwnPart & { images?: GalleryUpload[]; team?: TeamPart; space?: TeamPart };

const spaceName = (space: { name?: string }) => space.name?.trim() || 'the space';

const query = (key: 'd' | 'team', id: string) => `?${key}=${encodeURIComponent(id)}`;

/** The query an upload, a listing or a delete names its gallery by. */
export function galleryQuery({ file, teamId }: GalleryOf): string {
  if (teamId) return query('team', teamId);
  return file ? query('d', file) : '';
}

const notInSpace = () =>
  new VerbRefusal({
    status: 404,
    code: 'space_not_found',
    message: 'No such space, or the person is not in it, so its pictures are not theirs to use.',
    hint: 'name a file in the space instead, or leave the space out for their own gallery',
  });

/** The galleries a file's pictures can come from: its space's first, for a member, then the person's own; or one
 *  space's alone; or the person's own alone. */
export async function readGalleries(api: ApiClient, of: GalleryOf = {}): Promise<Gallery[]> {
  let answer: ListAnswer;
  try {
    answer = await api.json<ListAnswer>(`/images${galleryQuery(of)}`);
  } catch (err) {
    if (of.teamId && err instanceof ApiError && err.status === 404) throw notInSpace();
    throw err;
  }
  const { images = [], team, space } = answer;
  if (space) {
    return [{ name: spaceName(space), teamId: space.id, admin: space.admin === true, images }];
  }
  const own: Gallery = { name: ownNameIn(answer), teamId: null, admin: true, images };
  if (!team) return [own];
  return [{ name: spaceName(team), teamId: team.id, admin: false, images: team.images ?? [] }, own];
}

/** The one gallery a delete works on: the space's, by its id or a file in it, else the person's own. A space's is its
 *  admins' alone to delete from. */
export async function galleryToDeleteFrom(api: ApiClient, of: GalleryOf): Promise<Gallery> {
  const teamId = of.teamId ?? (of.file ? (await readGalleries(api, of))[0]!.teamId : null);
  const [gallery] = await readGalleries(api, teamId ? { teamId } : {});
  if (gallery!.admin) return gallery!;
  throw new VerbRefusal({
    status: 403,
    code: 'admin_only',
    message: `Only an admin of ${gallery!.name} can delete its pictures, and the person is not one. Nothing was deleted.`,
    hint: 'ask an admin of the space to delete them in the Explorer, under Assets, Images',
  });
}

/** Where an upload went, from the api's answer. */
export function uploadedTo(
  answer: OwnPart & { team?: { id: string; name?: string }; shared?: boolean },
): { gallery: string; teamId?: string } {
  if (answer.team) return { gallery: spaceName(answer.team), teamId: answer.team.id };
  return { gallery: answer.shared ? SHARED_SPACE : ownNameIn(answer) };
}

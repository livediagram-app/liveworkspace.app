// Every app's door onto the Image Gallery (liveworkspace/docs/specs/006-media/media.md "Team galleries", "Usage";
// blueprint "Team galleries", Work Tracker 1612): the list, the usage and the delete each app's api answers at
// `/api/images`, once, so no app's drifts and every app's Explorer reads its own api. The app binds only what is its
// own (who the caller is, their teams, its index lookup, the editor picker's item) and turns the answer into its own
// Response; the service keeps the bytes, the dedupe and the caps.
//
//   GET    /api/images[?team=]          galleryListAnswer
//   GET    /api/images/usage[?team=]    galleryUsageAnswer
//   DELETE /api/images/:id[?team=]      galleryDeleteAnswer

import { myWorkId } from '@liveworkspace/api-schema/my-work';
import {
  galleryUsage,
  pickerTeamGallery,
  requestGalleryOf,
  usageUnknown,
  type GalleryTeamsReader,
  type MediaClient,
  type MediaImage,
  type UploadItemGrantLike,
  type UsageDocument,
} from '@liveworkspace/media';
import { galleryStorageOf } from './image-upload';

/** Who asks, as the app vouches for them. */
export type GalleryCaller = {
  // The caller as the app names owners: the usage keeps the items whose `ownerId` this is (their own gallery's).
  person: string;
  // Their media owner (mediaOwner(person)): their own gallery.
  own: string;
  // `?team=`, or null (always null for a workbench session, which reaches its one item only).
  team: string | null;
  // Their own space by its name, for the answer to name their own gallery by; null or absent before they convert.
  space?: { id: string; name: string } | null;
  // The caller's teams, read only when a team is in question.
  teams: GalleryTeamsReader;
};

/** What the app answers: `body` with `status`; `notFound` (a team the caller is not in), which the app answers as its
 *  own 404; or `unavailable` (the service's own failure or this api's key), its `503 images_unavailable`. */
export type GalleryAnswer =
  | { status: number; body: Record<string, unknown>; notFound?: undefined; unavailable?: undefined }
  | { notFound: true; unavailable?: undefined }
  | { unavailable: true; notFound?: undefined };

const ok = (body: Record<string, unknown>): GalleryAnswer => ({ status: 200, body });
const notFound = (): GalleryAnswer => ({ notFound: true });

type GalleryImage = Omit<MediaImage, 'app' | 'private'>;

/** An image as the gallery lists it: the service's, less the app it was uploaded in and that only the caller sees it. */
export const gallerySummary = ({
  app: _app,
  private: _private,
  ...image
}: MediaImage): GalleryImage => image;

// A refusal from the service, passed on as it came (an unknown image), except one about this api's own key or the
// service itself, which the person can do nothing about.
function serviceAnswer(failed: { status: number; body: Record<string, unknown> }): GalleryAnswer {
  if (failed.status === 401 || failed.status >= 500) {
    console.error('[images] media service answered', failed.status, failed.body);
    return { unavailable: true };
  }
  return { status: failed.status, body: failed.body };
}

/**
 * `GET /api/images`: the caller's own gallery, every app's pictures, newest first, or with `?team=` the team's, for a
 * member (404 for anyone else), with `space: { id, name, admin }` so the Explorer offers Delete to admins alone. Their own says its space's name as `own`. With
 * Pro on, `storage`. A picture only one person sees (media.md "A person's own space") is listed for them alone. `pickerItem` (an editor's picker on an item, `?d=`) adds that item's team's pictures, for a
 * member, as `team`. `onListed` hears each listed image's owner (an app's owner cache).
 */
export async function galleryListAnswer({
  media,
  caller,
  pickerItem = null,
  onListed,
}: {
  media: MediaClient;
  caller: GalleryCaller;
  pickerItem?: (() => Promise<UploadItemGrantLike | null>) | null;
  onListed?: (imageId: string, owner: string) => void;
}): Promise<GalleryAnswer> {
  const gallery = await requestGalleryOf(caller);
  if (!gallery) return notFound();
  const listed = await media.list(gallery.owner, caller.own);
  if (!listed.ok) return serviceAnswer(listed);
  const { images } = listed.value;
  // One only the caller sees is theirs, whichever gallery it is in: remembered as the space's, anyone in it could read it.
  const heard = (image: MediaImage, owner: string) =>
    onListed?.(image.id, image.private ? caller.own : owner);
  for (const image of images) heard(image, gallery.owner);
  const team =
    gallery.team || !pickerItem
      ? null
      : await pickerTeamGallery({
          item: pickerItem,
          teams: caller.teams,
          list: async (teamOwner) => {
            const read = await media.list(teamOwner, caller.own);
            if (!read.ok) return null;
            for (const image of read.value.images) heard(image, teamOwner);
            return read.value.images.map(gallerySummary);
          },
        });
  return ok({
    images: images.map(gallerySummary),
    ...galleryStorageOf(listed.value),
    ...(team ? { team } : {}),
    ...(!gallery.team && caller.space ? { own: caller.space } : {}),
    // The team gallery's own: its name, and whether the caller is an admin (who alone deletes).
    ...(gallery.team
      ? { space: { id: gallery.team.id, name: gallery.team.name, admin: gallery.team.admin } }
      : {}),
  });
}

/** The index's batched lookup (`POST /api/index/items/lookup`), as the caller. */
export type GalleryLookup = (ids: string[]) => Promise<readonly UsageDocument[]>;

/**
 * `GET /api/images/usage`: the items, in every app, the media service says place each of the gallery's images
 * (@liveworkspace/media galleryUsage), named through the index in batches, never a read per item. `index` gives the
 * lookup, asked only when some image is placed (null when this api can't reach the index). The caller's own gallery
 * keeps their own items, or with `everyItem` every item the index lets them open (livedesign's rule, media.md
 * "Usage": each app keeps its own rule on whose items show); a team's keeps every item the index lets them see (a
 * member may place the team's pictures in their own items), and so does the caller's own once it is their space's. When the service or the index can't be read, the whole
 * answer is unknown, so the Gallery never calls a placed image unused.
 */
export async function galleryUsageAnswer({
  media,
  caller,
  index,
  everyItem = false,
}: {
  media: MediaClient;
  caller: GalleryCaller;
  index: () => GalleryLookup | null;
  everyItem?: boolean;
}): Promise<GalleryAnswer> {
  const gallery = await requestGalleryOf(caller);
  if (!gallery) return notFound();
  const answered = await media.usage(gallery.owner, caller.own);
  if (!answered.ok) {
    console.error('[images] media usage answered', answered.status);
    return ok(usageUnknown());
  }
  // Held by a Library item: used, though no item places them (libraries.md "Pictures").
  const library = answered.value.library ?? [];
  // Nothing placed: nothing to name, and the index is never asked.
  if (Object.keys(answered.value.usage).length === 0) {
    return ok({ usage: {}, unchecked: [], library });
  }
  const lookup = index();
  if (!lookup) return ok(usageUnknown());
  const keepAll = everyItem || gallery.team !== null || answered.value.space === true;
  return ok(
    await galleryUsage(answered.value.usage, lookup, {
      // Not theirs: not in the badge (gone, or another app's id, the index leaves out).
      keep: (item) => keepAll || item.ownerId === caller.person,
      library,
    }),
  );
}

/**
 * `DELETE /api/images/:id`: the caller's own picture, or with `?team=` the team's, by its admins alone (`403
 * admin_only` for a member, 404 outside the team). Their own gallery is their space's: what only they see is always theirs
 * to delete, and the rest while they are an admin of the space, which is asked only when the service says it matters. Items that place it keep their reference and show a broken
 * picture. `onRemoved` hears the deleted id (an app's owner cache).
 */
export async function galleryDeleteAnswer({
  media,
  caller,
  imageId,
  onRemoved,
}: {
  media: MediaClient;
  caller: GalleryCaller;
  imageId: string;
  onRemoved?: (imageId: string) => void;
}): Promise<GalleryAnswer> {
  const gallery = await requestGalleryOf(caller);
  if (!gallery) return notFound();
  if (gallery.team && !gallery.team.admin) return { status: 403, body: { error: 'admin_only' } };
  let removed = await media.remove(gallery.owner, imageId, { viewer: caller.own });
  if (!removed.ok && !gallery.team && removed.body.error === 'admin_only') {
    const own = (await caller.teams(myWorkId(caller.person))).find((team) => team.own);
    if (own?.role === 'admin')
      removed = await media.remove(gallery.owner, imageId, { viewer: caller.own, admin: true });
  }
  if (!removed.ok) return serviceAnswer(removed);
  onRemoved?.(imageId);
  return ok({ ok: true });
}

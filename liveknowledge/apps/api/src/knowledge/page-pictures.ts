// The gallery pictures an agent's Markdown places (docs/specs/024-agents/knowledgebase-for-agents.md "Pictures in a
// page's Markdown"; docs/specs/009-elements/images.md "Agents"): each `![alt](<gallery id>)` the page does not show
// yet must be a picture of the caller's gallery (their own, or a team's they are a member of), and its size is read
// from the media service, one read a picture. A picture the page already shows needs no check, so a page read and
// written back keeps every picture on it. An accepted suggestion's pictures were checked as its agent's person when it
// was made: they need only still be in the store.
import { readsTeamPicture } from '@liveworkspace/media';
import { isGalleryPictureSrc, markdownPictures, type Tab } from '@liveknowledge/document';
import type { PagePictureSizes } from '@liveknowledge/edit-operations';
import { mediaClient, mediaOwner, rememberMediaOwner } from '../media';
import { teamsOf } from '../routes/images';
import type { DocumentRouteContext } from '../routes/context';
import type { DocumentEnv } from '../types';

/** The most pictures one write may add that the page does not show yet: a gallery's own cap. */
export const PAGE_NEW_PICTURES_MAX = 100;

export type PictureRefusal = { status: number; code: string; message: string };

/** The sizes of the pictures asked for, or why they are refused. */
export type PictureLookup = (
  ids: readonly string[],
) => Promise<{ sizes: PagePictureSizes } | { refusal: PictureRefusal }>;

const notInGallery = (id: string): PictureRefusal => ({
  status: 400,
  code: 'picture_not_in_gallery',
  message:
    `imageId ${JSON.stringify(id)} is not in your image gallery: list_images lists the pictures you can place, ` +
    "or write the picture's https URL for the tool to upload.",
});

const unavailable: PictureRefusal = {
  status: 503,
  code: 'images_unavailable',
  message:
    'Images are not available on this server right now, so the pictures could not be placed. Write the page without them, or try again later.',
};

const tooMany: PictureRefusal = {
  status: 400,
  code: 'invalid_value',
  message: `One write places at most ${PAGE_NEW_PICTURES_MAX} new pictures: write the rest with mode "append".`,
};

/** The gallery ids the Markdown names (outside code) that the page does not show, each once, in order. */
export function newPictureIds(markdown: string, shownOn?: Pick<Tab, 'elements'>): string[] {
  const shown = new Set(
    (shownOn?.elements ?? []).flatMap((el) =>
      el.type === 'image' && typeof el.imageId === 'string' ? [el.imageId] : [],
    ),
  );
  const ids = markdownPictures(markdown, isGalleryPictureSrc).map((p) => p.src);
  return [...new Set(ids)].filter((id) => !shown.has(id));
}

// Each picture as the media service has it, or null for one it does not hold; undefined when the service is off or
// did not answer.
async function readPictures(env: DocumentEnv, ids: readonly string[]) {
  const media = mediaClient(env);
  if (!media) return undefined;
  try {
    return await Promise.all(ids.map((id) => media.get(id)));
  } catch (err) {
    console.warn('[knowledge] pictures not read', { count: ids.length, err: String(err) });
    return undefined;
  }
}

function lookup(env: DocumentEnv, mayPlace: (owner: string) => Promise<boolean>): PictureLookup {
  return async (ids) => {
    if (ids.length === 0) return { sizes: new Map() };
    if (ids.length > PAGE_NEW_PICTURES_MAX) return { refusal: tooMany };
    const read = await readPictures(env, ids);
    if (!read) return { refusal: unavailable };
    const sizes = new Map<string, { width: number; height: number }>();
    for (const [i, id] of ids.entries()) {
      const found = read[i];
      if (found) rememberMediaOwner(id, found.owner);
      if (!found || !(await mayPlace(found.owner))) {
        console.info('[knowledge] picture refused', { imageId: id });
        return { refusal: notInGallery(id) };
      }
      sizes.set(id, { width: found.image.width, height: found.image.height });
    }
    return { sizes };
  };
}

/** The caller's gallery: a picture they own, or a team's they are a member of (as GET /api/images/:id reads one). */
export function galleryPictures(ctx: DocumentRouteContext, caller: string): PictureLookup {
  let own: Promise<string> | null = null;
  return lookup(ctx.env, async (owner) => {
    own ??= mediaOwner(caller);
    if (owner === (await own)) return true;
    return !!ctx.accountUserId && readsTeamPicture(owner, teamsOf(ctx, caller));
  });
}

/** Any picture the store still holds: an accepted suggestion's, checked as its agent's person when it was made. */
export function storedPictures(env: DocumentEnv): PictureLookup {
  return lookup(env, async () => true);
}

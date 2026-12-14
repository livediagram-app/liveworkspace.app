// The gallery pictures an agent's write may place (liveknowledge/docs/specs/024-agents/knowledgebase-for-agents.md
// "Pictures in a page's Markdown"; livedocuments/docs/specs/024-agents/pages-for-agents.md "Pictures in an article's
// Markdown"; an app's images spec, "Agents"): each picture the write names that the item does not show yet must be in
// the caller's gallery (their own, or a team's they are a joined member of), and its size is read from the media
// service, one read a picture, in parallel. The app says who may place what (`mayPlace`) and how to log.
import type { MediaImageResponse } from './wire';
import { readsTeamPicture, type GalleryTeamsReader } from './team-gallery';

/** The most pictures one write may add that the item does not show yet. */
export const PLACED_PICTURES_MAX = 100;

export type PictureRefusal = {
  status: number;
  code: 'picture_not_in_gallery' | 'images_unavailable' | 'invalid_value';
  message: string;
};

/** The sizes of the pictures asked for, by id, or why they are refused. */
export type PictureLookup = (
  ids: readonly string[],
) => Promise<
  { sizes: ReadonlyMap<string, { width: number; height: number }> } | { refusal: PictureRefusal }
>;

export const notInGallery = (id: string): PictureRefusal => ({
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
    'Images are not available on this server right now, so the pictures could not be placed. Write it without them, or try again later.',
};

const tooMany: PictureRefusal = {
  status: 400,
  code: 'invalid_value',
  message: `One write places at most ${PLACED_PICTURES_MAX} new pictures: write the rest with mode "append".`,
};

/**
 * A lookup of pictures in the media service (`media` null when the app has none). `mayPlace` judges each picture's
 * owner; `seen` hears each owner read (an app's owner cache). `log` prefixes the lines it logs (`[knowledge]`).
 */
export function pictureLookup(opts: {
  media: { get: (id: string) => Promise<MediaImageResponse | null> } | null;
  mayPlace: (owner: string) => Promise<boolean>;
  seen?: (id: string, owner: string) => void;
  log: string;
}): PictureLookup {
  return async (ids) => {
    if (ids.length === 0) return { sizes: new Map() };
    if (ids.length > PLACED_PICTURES_MAX) return { refusal: tooMany };
    const { media } = opts;
    if (!media) return { refusal: unavailable };
    let read: (MediaImageResponse | null)[];
    try {
      read = await Promise.all(ids.map((id) => media.get(id)));
    } catch (err) {
      console.warn(`${opts.log} pictures not read`, { count: ids.length, err: String(err) });
      return { refusal: unavailable };
    }
    const sizes = new Map<string, { width: number; height: number }>();
    for (const [i, id] of ids.entries()) {
      const found = read[i];
      if (found) opts.seen?.(id, found.owner);
      if (!found || !(await opts.mayPlace(found.owner))) {
        console.info(`${opts.log} picture refused`, { imageId: id });
        return { refusal: notInGallery(id) };
      }
      sizes.set(id, { width: found.image.width, height: found.image.height });
    }
    return { sizes };
  };
}

/**
 * Who a caller may place pictures of: their own gallery (`own`, the media service's name for them, asked once), or a
 * team's they are a joined member of (`teams`; null for a caller with no verified account, who has no teams).
 */
export function callerGallery(
  own: () => Promise<string>,
  teams: GalleryTeamsReader | null,
): (owner: string) => Promise<boolean> {
  let mine: Promise<string> | null = null;
  return async (owner) => {
    mine ??= own();
    if (owner === (await mine)) return true;
    return teams !== null && readsTeamPicture(owner, teams);
  };
}

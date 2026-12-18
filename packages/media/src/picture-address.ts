// A picture's address as an agent gives it (liveworkspace/docs/specs/006-media/media.md "What lives where", "The
// picture read is one contract in every app"): a bare id, or the link a read tool lists
// (`https://www.liveplanner.app/api/images/<id>?p=<plan>`, or its path alone), read into the picture's id, the item it
// names and the host it is on. The one MCP's view_image and every CLI's `image get` read it, then the app's own
// picture route (`GET /api/images/<id>?d=|p=`), so both name the same pictures the same way. Pure.

import { IMAGE_REF_ID_MAX_LENGTH } from './gallery-id';
import type { MediaApp } from './apps';

/** The query parameter each app's picture route names its item by: a plan is `p`, every other app's item `d`. */
export type PictureItemParam = 'd' | 'p';

export function pictureItemParam(app: MediaApp): PictureItemParam {
  return app === 'liveplanner.app' ? 'p' : 'd';
}

export type PictureAddress = {
  imageId: string;
  // The item a link names by `d` or `p`; null for a bare id or a link without one.
  itemId: string | null;
  // The link's origin (`https://www.liveplanner.app`); null for a bare id or a path.
  origin: string | null;
};

// Where every app's picture route is.
const PICTURES_PATH = '/api/images/';
// An id is a single path segment: no slash, no space, no query, no fragment.
const ID_CHAR = /^[^\s/?#%]+$/;
// The longest item id a picture route takes (the plan routes' and the documents' cap).
const ITEM_ID_MAX = 200;

const idOrNull = (value: string): string | null =>
  value.length > 0 && value.length <= IMAGE_REF_ID_MAX_LENGTH && ID_CHAR.test(value) ? value : null;

/** An id, a picture link or its path, read; null when it is none of them. */
export function parsePictureAddress(input: string): PictureAddress | null {
  const text = input.trim();
  if (!text.includes('/')) {
    const id = idOrNull(text);
    return id ? { imageId: id, itemId: null, origin: null } : null;
  }
  let url: URL;
  try {
    // A path alone is read against a placeholder origin, which is never answered.
    url = new URL(text, 'https://picture.invalid');
  } catch {
    return null;
  }
  if (url.protocol !== 'https:' && url.protocol !== 'http:') return null;
  if (!url.pathname.startsWith(PICTURES_PATH)) return null;
  let raw: string;
  try {
    raw = decodeURIComponent(url.pathname.slice(PICTURES_PATH.length));
  } catch {
    return null;
  }
  const imageId = idOrNull(raw);
  if (!imageId) return null;
  const named = url.searchParams.get('p') ?? url.searchParams.get('d');
  const itemId = named && named.length <= ITEM_ID_MAX ? named : null;
  const origin = url.hostname === 'picture.invalid' ? null : url.origin;
  return { imageId, itemId, origin };
}

/** The picture route's path under `/api` for one picture of one item (`/images/<id>?p=<plan>`), or the owner's own
 *  picture with no item. */
export function picturePath(
  imageId: string,
  param: PictureItemParam,
  itemId: string | null,
): string {
  const path = `/images/${encodeURIComponent(imageId)}`;
  return itemId === null ? path : `${path}?${param}=${encodeURIComponent(itemId)}`;
}

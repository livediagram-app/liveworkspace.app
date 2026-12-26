// One document's whole set of images as the reference sync carries it (liveworkspace/docs/specs/006-media/media.md
// "References"), for every app whose documents report one by one.

import { MEDIA_REFS_MORE_MAX, MEDIA_REFS_PER_DOCUMENT_MAX } from './limits';
import type { MediaRefsSync } from './wire';

/**
 * The sync that replaces what the service holds for `document` with `images`. Up to `MEDIA_REFS_PER_DOCUMENT_MAX` it
 * is the plain entry and says `complete`. Past it the rest go in `more`, and it does not say `complete`: a service from
 * before `more` keeps the first part alone. Null past what one sync carries at all: part of a set would drop the
 * rest's references, so nothing is sent and the service keeps what it last had for the document.
 */
export function documentRefsSync(
  document: string,
  images: readonly string[],
): MediaRefsSync | null {
  if (images.length <= MEDIA_REFS_PER_DOCUMENT_MAX)
    return { documents: [{ document, images: [...images] }], complete: true };
  if (images.length > MEDIA_REFS_PER_DOCUMENT_MAX + MEDIA_REFS_MORE_MAX) return null;
  return {
    documents: [
      {
        document,
        images: images.slice(0, MEDIA_REFS_PER_DOCUMENT_MAX),
        more: images.slice(MEDIA_REFS_PER_DOCUMENT_MAX),
      },
    ],
  };
}

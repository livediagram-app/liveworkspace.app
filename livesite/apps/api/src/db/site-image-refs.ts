// A site's pictures in the image reference index (docs/specs/009-elements/images.md "Reference index", "A site's
// pictures"): every picture address a tab's site names that is one of the editor's own (`/api/images/<id>?d=<site>`)
// references its id. Read from the text, so a site of any shape (and a body that won't parse) counts each one; a
// stray match only keeps bytes, which is the side the index fails to.
import {
  imageRefIds,
  imageRefIdsFromData,
  isGalleryImageId,
} from '@liveworkspace/api-kit/image-refs';
import { parsePictureAddress } from '@liveworkspace/media';

// A JSON string holding the picture route's path.
const PICTURE_STRING = /"((?:[^"\\]|\\.)*\/api\/images\/(?:[^"\\]|\\.)*)"/g;

/** The gallery ids the picture addresses in `text` (JSON) name, each once. */
export function siteImageIdsFromText(text: string): string[] {
  if (!text.includes('/api/images/')) return [];
  const ids = new Set<string>();
  for (const m of text.matchAll(PICTURE_STRING)) {
    let address: string;
    try {
      address = JSON.parse(`"${m[1]}"`) as string;
    } catch {
      continue;
    }
    const id = parsePictureAddress(address)?.imageId;
    if (isGalleryImageId(id)) ids.add(id);
  }
  return [...ids];
}

/** A tab's references: its elements' and pages' (imageRefIds), then its site's. */
export function tabImageRefIds(tab: {
  elements?: unknown;
  pages?: unknown;
  site?: unknown;
}): string[] {
  const site = tab.site === undefined ? [] : siteImageIdsFromText(JSON.stringify(tab.site));
  return [...new Set([...imageRefIds(tab.elements, tab.pages), ...site])];
}

/** A stored body's references: imageRefIdsFromData's, then the site's. */
export function tabImageRefIdsFromData(data: string): string[] {
  return [...new Set([...imageRefIdsFromData(data), ...siteImageIdsFromText(data)])];
}

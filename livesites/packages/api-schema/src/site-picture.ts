// What a site's picture says about itself (docs/specs/030-site/site-picture.md "Limits"), beside its SVG, in a header of
// `GET /api/sites/:id/tabs/:tabId/render.svg`: URI-encoded JSON, read by the MCP to tell the assistant what it is not
// seeing.
import type { SitePicture } from '@livesites/design/site-picture';

export const SITE_PICTURE_HEADER = 'X-Site-Picture';

export type SitePictureFacts = Omit<SitePicture, 'svg'> & {
  /** How many were not drawn; `notDrawn` says the first of them. */
  notDrawnCount: number;
};

/** The facts an answer carries, or null for one that carries none this reads. */
export function sitePictureFacts(headers: Headers): SitePictureFacts | null {
  const value = headers.get(SITE_PICTURE_HEADER);
  if (!value) return null;
  try {
    return JSON.parse(decodeURIComponent(value)) as SitePictureFacts;
  } catch {
    return null;
  }
}

// A tour's address (liveworkspace/docs/specs/006-media/tours.md "The route"), apart from the tour list so only the
// player, loaded on the first press, pays for the sites list it needs (and the apps section's preview, loaded when it
// first comes on screen).

import { workspaceOriginFor } from '@liveworkspace/sites';
import { TOURS, tourPreviewFile, type TourSite } from './tours';

const toursOrigin = (host: string) => `${workspaceOriginFor(host)}/api/media/tours`;

/** The tour's address as seen from a page on `host`: staging's bucket from a staging site. */
export function tourVideoUrl(site: TourSite, host: string): string {
  return `${toursOrigin(host)}/${TOURS[site].file}`;
}

/** The tour's muted 720p copy, the apps section's preview, as seen from a page on `host`. */
export function tourPreviewUrl(site: TourSite, host: string): string {
  return `${toursOrigin(host)}/${tourPreviewFile(site)}`;
}

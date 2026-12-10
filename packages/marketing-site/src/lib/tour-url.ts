// A tour's address (liveworkspace/docs/specs/006-media/tours.md "The route"), apart from the tour list so only the
// player, loaded on the first press, pays for the sites list it needs.

import { workspaceOriginFor } from '@liveworkspace/sites';
import { TOURS, type TourSite } from './tours';

/** The tour's address as seen from a page on `host`: staging's bucket from a staging site. */
export function tourVideoUrl(site: TourSite, host: string): string {
  return `${workspaceOriginFor(host)}/api/media/tours/${TOURS[site].file}`;
}

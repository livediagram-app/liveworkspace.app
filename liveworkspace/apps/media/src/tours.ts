// The apps' tours (liveworkspace/docs/specs/006-media/tours.md "The route"): `GET` and `HEAD /api/media/tours/<file>`,
// no key, the intro video each landing hero plays. A file's name carries its version, so the answer is cached for a
// year; a video element asks for it a range at a time, as a shared walkthrough's.

import { notFound } from './http';
import { servePublicFile } from './public-file';

/** A tour's file name: lowercase words joined by hyphens, an `.mp4`. Never a path. */
export const TOUR_FILE = /^[a-z0-9]+(?:-[a-z0-9]+)*\.mp4$/;

export const tourKey = (file: string) => `tours/${file}`;

export function handleTour(request: Request, bucket: R2Bucket, file: string): Promise<Response> {
  if (!TOUR_FILE.test(file)) return Promise.resolve(notFound());
  return servePublicFile(request, bucket, tourKey(file), 'video/mp4');
}

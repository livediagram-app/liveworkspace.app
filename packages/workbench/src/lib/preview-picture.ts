// An item's preview as its box draws it (liveworkspace/docs/specs/006-media/previews.md): an app's item is an SVG
// snapshot, drawn at its box's own size over its own background; an uploaded file's thumbnail is a picture, as it is.

import { scalableSnapshotSvg, svgBackgroundColor } from '@liveworkspace/api-schema/snapshot-svg';

/** The answer of `GET /api/previews/items/:id` as an object URL, which whoever asked revokes. */
export async function previewPicture(
  answer: Response,
): Promise<{ url: string; backgroundColor: string | null }> {
  const type = answer.headers.get('content-type') ?? '';
  if (type.startsWith('image/') && !type.startsWith('image/svg'))
    return { url: URL.createObjectURL(await answer.blob()), backgroundColor: null };
  const svg = await answer.text();
  return {
    url: URL.createObjectURL(new Blob([scalableSnapshotSvg(svg)], { type: 'image/svg+xml' })),
    // The letterbox matches the snapshot's own background (its first rect) instead of a generic slate.
    backgroundColor: svgBackgroundColor(svg),
  };
}

// The built-in pictures livesites ships (docs/specs/030-site/site-model.md "Sections and nodes"): the one registry of
// their ids and names. An image node names one by id (`art`) while it has no picture of its own; each is drawn in the
// theme's colours (render-art.ts). An id no longer here draws the default, never nothing.
import { ART_KINDS, type ArtKind } from './types';

export type BuiltInImage = { id: ArtKind; label: string };

const LABELS: Record<ArtKind, string> = {
  arches: 'Arches',
  sun: 'Sunrise',
  waves: 'Waves',
  grid: 'Grid',
  blob: 'Shapes',
  stripes: 'Stripes',
  rings: 'Rings',
  stack: 'Stack',
  portrait: 'Portrait',
  plate: 'Plate',
  leaf: 'Leaf',
  peaks: 'Peaks',
};

/** Every built-in picture, in the image picker's order. */
export const BUILT_IN_IMAGES: readonly BuiltInImage[] = ART_KINDS.map((id) => ({
  id,
  label: LABELS[id],
}));

/** The built-in picture drawn when an image names none, or one no longer in the registry. */
export const DEFAULT_BUILT_IN_IMAGE: ArtKind = 'blob';

/** The built-in picture an id names, or the default for one that is unknown. */
export function builtInImage(id: string | undefined): BuiltInImage {
  return (
    BUILT_IN_IMAGES.find((b) => b.id === id) ??
    BUILT_IN_IMAGES.find((b) => b.id === DEFAULT_BUILT_IN_IMAGE)!
  );
}

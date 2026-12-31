// The shared page picture fill, and the overlay a new one starts with.
import type { PageImageOverlay } from '@liveworkspace/design-model/page-image';

export * from '@liveworkspace/design-model/page-image';

// A new picture's overlay strength: text stays readable whatever the picture.
const PAGE_IMAGE_DEFAULT_STRENGTH = 0.6;

/** The overlay a page's picture takes, a new pick's default: a light wash on a light canvas, a
 *  dark one on a dark canvas. */
export function defaultPageImageOverlay(dark: boolean): PageImageOverlay {
  return { kind: dark ? 'dark' : 'light', strength: PAGE_IMAGE_DEFAULT_STRENGTH };
}

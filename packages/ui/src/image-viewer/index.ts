// `@liveworkspace/ui/image-viewer` (liveworkspace/docs/specs/006-media/image-viewer.md "Cost"): the viewer as a lazy
// panel, so its code is its own chunk and a page that never opens a picture never fetches it. A host mounts
// `LazyImageViewer` while it is open and calls `LazyImageViewer.preload()` when a pointer comes over a picture.
import { lazyPanel } from '../lazy-panel';
import type { ImageViewerProps } from './types';

export type { ImageViewerProps, ViewerImage, ViewerImageSource } from './types';

export const LazyImageViewer = lazyPanel<ImageViewerProps>('ImageViewer', () =>
  import('./ImageViewer').then((m) => m.ImageViewer),
);

// `@liveworkspace/file-viewer` (liveworkspace/docs/specs/006-media/file-viewer.md "Cost"): the viewer as a lazy panel, so
// its code is its own chunk and a page that never opens a file never fetches it. A host mounts `LazyFileViewer` while it
// is open and calls `LazyFileViewer.preload()` when a pointer comes over a file.
import { lazyPanel } from '@liveworkspace/ui/lazy-panel';
import type { FileViewerProps } from './types';

export type { FileViewerActions, FileViewerProps, ViewerFile } from './types';

export const LazyFileViewer = lazyPanel<FileViewerProps>('FileViewer', () =>
  import('./FileViewer').then((m) => m.FileViewer),
);

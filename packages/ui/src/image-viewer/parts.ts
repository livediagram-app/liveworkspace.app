// `@liveworkspace/ui/viewer-parts` (liveworkspace/docs/specs/006-media/image-viewer.md "The parts"): what the image viewer
// is made of, for the file viewer (packages/file-viewer), which shows an image the same way inside its own bars. Loaded
// by a viewer's own chunk alone, never by a page.
export { ViewerArrow } from './ViewerArrow';
export { ViewerModal, isTopViewer, useViewerKeys } from './ViewerModal';
export { ViewerStage, useRoomSize } from './ViewerStage';
export { useZoomView, type ZoomView } from './use-zoom-view';
export { ZOOM_MAX, ZOOM_MIN, fitSize, swipeOf, zoomPercent, type Size, type View } from './zoom';
export type { ViewerImage } from './types';

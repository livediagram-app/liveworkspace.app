// Collaborators' live drags (docs/specs/008-canvas/drag-preview.md "Live movement for collaborators"): the
// workbench's bookkeeping (liveworkspace/docs/specs/011-workbench/peer-activity.md "One presence code"), bound to this
// editor's patch parsers and drag-preview store.

import { parseDragPreviewPatches } from '@livedocuments/api-schema';
import { createPeerDragPreviews } from '@liveworkspace/workbench/hooks/collab/peer-drag-previews';
import {
  clearPeerPreview,
  peerPreviewIds,
  setPeerPreview,
} from '@liveworkspace/document-editor/lib/drag-preview';

export { PEER_PREVIEW_EXPIRY_MS } from '@liveworkspace/workbench/hooks/collab/peer-drag-previews';

export const {
  receivePeerDragPreview,
  endPeerDragPreview,
  prunePeerDragPreviews,
  isDragging: isPeerDragging,
  resetPeerDragPreviewsForTests,
} = createPeerDragPreviews({
  parsePatches: parseDragPreviewPatches,
  setPeerPreview,
  clearPeerPreview,
  peerPreviewIds,
});

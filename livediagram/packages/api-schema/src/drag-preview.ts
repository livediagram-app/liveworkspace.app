// A dragger's preview on the wire (docs/specs/008-canvas/drag-preview.md "Live movement for
// collaborators"): @liveworkspace/element-model's, keeping the entity
// field an arrow end joins (docs/specs/009-elements/entity.md "Field to field").

import {
  parseDragPreviewPatches as parsePatches,
  type DragPreviewPatch,
} from '@liveworkspace/element-model/drag-preview';
import {
  parseDragPreviewRide as parseRide,
  type DragPreviewRide as Ride,
} from '@liveworkspace/element-model/drag-preview-ride';

export {
  DRAG_PREVIEW_ARROW_FIELDS,
  DRAG_PREVIEW_BOX_FIELDS,
  DRAG_PREVIEW_MAX_ELEMENTS,
  type DragPreviewPatch,
} from '@liveworkspace/element-model/drag-preview';
export { DRAG_PREVIEW_MAX_RIDE_IDS } from '@liveworkspace/element-model/drag-preview-ride';

export type DragPreviewRide = Ride<DragPreviewPatch>;

export const parseDragPreviewPatches = (raw: unknown): DragPreviewPatch[] | null =>
  parsePatches(raw, { entityFields: true });

export const parseDragPreviewRide = (raw: unknown): DragPreviewRide | null =>
  parseRide(raw, parseDragPreviewPatches);

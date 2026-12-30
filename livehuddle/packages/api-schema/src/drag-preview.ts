// A dragger's preview on the wire (docs/specs/008-canvas/drag-preview.md "Live movement for
// collaborators"): one patch per element the gesture changes, geometry only, so a collaborator can
// draw the movement live. Presence: relayed unordered, never logged, never replayed.

import {
  parseDragPreviewRide as parseRide,
  type DragPreviewRide as Ride,
} from '@liveworkspace/element-model/drag-preview-ride';

export { DRAG_PREVIEW_MAX_RIDE_IDS } from '@liveworkspace/element-model/drag-preview-ride';

// docs/specs/008-canvas/blueprints/DEFAULTS.md D71: past this, a gesture sends no patches and
// collaborators see it on release.
export const DRAG_PREVIEW_MAX_ELEMENTS = 200;

export type DragPreviewPatch = {
  id: string;
  x?: number;
  y?: number;
  width?: number;
  height?: number;
  rotation?: number;
};

export const DRAG_PREVIEW_BOX_FIELDS = ['x', 'y', 'width', 'height', 'rotation'] as const;
const num = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v);
const obj = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null;

// The patches a received op carries, or null when it is malformed or too large (the whole op is then
// dropped). Fields that are not box geometry are left out: an arrow is a retired element that never moves
// (docs/specs/002-project-scope/not-in-livehuddle.md "The element engine", part 4), so its ends and bends are too.
export function parseDragPreviewPatches(raw: unknown): DragPreviewPatch[] | null {
  if (!Array.isArray(raw) || raw.length > DRAG_PREVIEW_MAX_ELEMENTS) return null;
  const out: DragPreviewPatch[] = [];
  for (const item of raw) {
    if (!obj(item) || typeof item.id !== 'string') return null;
    const patch: DragPreviewPatch = { id: item.id };
    for (const k of DRAG_PREVIEW_BOX_FIELDS) {
      if (item[k] === undefined) continue;
      if (!num(item[k])) return null;
      patch[k] = item[k];
    }
    out.push(patch);
  }
  return out;
}

// A very large move on the wire: the one offset most of its elements ride.
export type DragPreviewRide = Ride<DragPreviewPatch>;
export const parseDragPreviewRide = (raw: unknown): DragPreviewRide | null =>
  parseRide(raw, parseDragPreviewPatches);

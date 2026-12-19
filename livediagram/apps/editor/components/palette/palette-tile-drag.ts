import { eventStormingNoteSize, SHAPE_DEFAULT_SIZE } from '@livediagram/document';
import {
  ICON_DND_MIME,
  PALETTE_DND_MIME,
  STICKER_DND_MIME,
  TECH_ICON_DND_MIME,
} from '@/lib/dnd-mime';
import { setPaletteDragPreview, suppressNativeDragImage } from '@/lib/palette-drag-preview';
import type { PaletteTileDef } from './palette-tile-defs';

// What a tile's drag carries (docs/specs/010-palette/palette-drag-ghost.md): its MIME type and value, or undefined for a
// tool that arms a gesture rather than places an element. One definition, which the drag writes and Quick Pick reads
// back to know which tile was carried (quick-pick-use).
export function tileDragPayload(
  action: PaletteTileDef['action'],
): { mime: string; value: string } | undefined {
  switch (action.type) {
    case 'shape': {
      const choice =
        action.session ?? action.reaction ?? action.mode ?? action.estimateScale ?? action.variant;
      // `kind` or `kind|choice`, so a dragged Poll drops a poll, not a timer.
      return { mime: PALETTE_DND_MIME, value: choice ? `${action.kind}|${choice}` : action.kind };
    }
    case 'sticky':
      return {
        mime: PALETTE_DND_MIME,
        value: action.esKind ? `sticky|${action.esKind}` : 'sticky',
      };
    case 'icon':
      return { mime: ICON_DND_MIME, value: action.iconId };
    case 'tech-icon':
      return { mime: TECH_ICON_DND_MIME, value: action.iconId };
    case 'sticker':
      return { mime: STICKER_DND_MIME, value: action.stickerId };
    default:
      return undefined;
  }
}

// The drag payload of a catalogue tile (docs/specs/010-palette/palette-drag-ghost.md), one definition for every
// rendering of it: the grid tile, the Toolbar strip's tile, and the list row (category rows and search
// results). Returns undefined for tools that arm a gesture rather than place an element.
export function tileDragStart(
  action: PaletteTileDef['action'],
): ((e: React.DragEvent) => void) | undefined {
  const payload = tileDragPayload(action);
  if (!payload) return undefined;
  const copy = (e: React.DragEvent) => {
    e.dataTransfer.setData(payload.mime, payload.value);
    e.dataTransfer.effectAllowed = 'copy';
  };
  switch (action.type) {
    case 'shape':
      return (e) => {
        copy(e);
        const { width, height } = SHAPE_DEFAULT_SIZE[action.kind];
        setPaletteDragPreview({ kind: action.kind, width, height });
        suppressNativeDragImage(e);
      };
    case 'sticky':
      return (e) => {
        copy(e);
        const size = action.esKind
          ? eventStormingNoteSize(action.esKind)
          : { width: 200, height: 200 };
        // A note has no shape kind: a square footprint at its real size reads as the note it becomes.
        setPaletteDragPreview({ kind: 'square', ...size, note: true, workshop: !!action.esKind });
        suppressNativeDragImage(e);
      };
    default:
      return copy;
  }
}

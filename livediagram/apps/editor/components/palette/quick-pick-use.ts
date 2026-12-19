import type { PendingDraw } from '@/lib/draw-mode';
import { tileActive } from './PaletteTileGrid';
import type { PaletteTileDef } from './palette-tile-defs';
import { tileDragPayload } from './palette-tile-drag';

// Which of a mode's tiles is being used (docs/specs/007-editor/toolbar-layout.md "Quick Pick"): the armed one, or
// the one a drag carries. Pure, so the hook that counts a use when its element lands (useQuickPick) stays thin.

/** The tiles Quick Pick can hold: each tile of the mode's categories once, in order, that places an element. An opener
 *  (it opens a category) or a tile with presets (it opens them) is not an element, nor one this editor cannot place
 *  (an image without uploads). */
export function quickPickable(
  categories: readonly { tiles?: readonly PaletteTileDef[] | null | undefined }[],
  hasImage: boolean,
): PaletteTileDef[] {
  const seen = new Set<string>();
  const out: PaletteTileDef[] = [];
  for (const category of categories) {
    for (const def of category.tiles ?? []) {
      if (seen.has(def.id)) continue;
      seen.add(def.id);
      if (def.action.type === 'open' || def.variants?.length) continue;
      if (def.needsImage && !hasImage) continue;
      out.push(def);
    }
  }
  return out;
}

/** The tile an armed intent stands for (a press from Search or a key arms one without a tile): the first of `tiles`
 *  that lights for it. */
export function tileForPending(
  tiles: readonly PaletteTileDef[],
  pending: PendingDraw | null | undefined,
): PaletteTileDef | null {
  if (!pending) return null;
  return tiles.find((def) => tileActive(def, pending)) ?? null;
}

/** The tile a palette drag carries, read back from its payload. */
export function tileForDrag(
  tiles: readonly PaletteTileDef[],
  data: Pick<DataTransfer, 'getData'> | null | undefined,
): PaletteTileDef | null {
  // A drag with no readable data (another kind of drag) carries no tile.
  if (typeof data?.getData !== 'function') return null;
  for (const def of tiles) {
    const payload = tileDragPayload(def.action);
    if (payload && data.getData(payload.mime) === payload.value) return def;
  }
  return null;
}

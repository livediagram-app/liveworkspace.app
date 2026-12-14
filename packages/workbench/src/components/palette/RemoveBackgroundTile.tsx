'use client';

// The Image section's Remove Background tile, or Restore Original once cut out
// (liveworkspace/docs/specs/011-workbench/remove-background.md "In the editor"), every editor's one copy. It sits after
// Crop Image (where an editor has it) and before Remove Image. The handlers are absent where the picture may not
// change (a Participant, a Viewer, an embed), and then no tile is drawn.
import { lucideHistory, lucideScissors } from '@liveworkspace/icons/lucide';
import { lucideGlyph } from '@liveworkspace/ui';
import { MenuTile } from '../primitives/MenuTiles';
import { MENU_ICON_PX } from './menu-icon-base';

export const RemoveBackgroundGlyph = lucideGlyph(lucideScissors, MENU_ICON_PX);
export const RestoreOriginalGlyph = lucideGlyph(lucideHistory, MENU_ICON_PX);

type Target = { id: string; originalImageId?: string };

export type RemoveBackgroundHandlers = {
  onRemoveBackground?: (elementId: string) => void;
  onRestoreOriginal?: (elementId: string) => void;
};

/** Whether the tile shows for this picture: Restore Original on a cut-out, Remove Background on any other. */
export function hasRemoveBackgroundTile(
  target: Target,
  handlers: RemoveBackgroundHandlers,
): boolean {
  return !!(target.originalImageId ? handlers.onRestoreOriginal : handlers.onRemoveBackground);
}

/** The Image section's grid: three tiles sit in one row, any other count two by two, so no label wraps to three
 *  lines. */
export function imageTileCols(tiles: number): 2 | 3 {
  return tiles === 3 ? 3 : 2;
}

export function RemoveBackgroundTile({
  target,
  onClose,
  ...handlers
}: RemoveBackgroundHandlers & { target: Target; onClose: () => void }) {
  if (!hasRemoveBackgroundTile(target, handlers)) return null;
  const restore = !!target.originalImageId;
  return (
    <MenuTile
      icon={restore ? <RestoreOriginalGlyph /> : <RemoveBackgroundGlyph />}
      label={restore ? 'Restore Original' : 'Remove Background'}
      onClick={() => {
        (restore ? handlers.onRestoreOriginal : handlers.onRemoveBackground)?.(target.id);
        onClose();
      }}
    />
  );
}

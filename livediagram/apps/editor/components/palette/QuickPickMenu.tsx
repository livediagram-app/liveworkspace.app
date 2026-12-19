'use client';

import { lucideGlyph } from '@livediagram/ui';
import { lucideX } from '@liveworkspace/icons/lucide';
import { ContextMenu } from '@liveworkspace/workbench/components/palette/ContextMenu';
import { MENU_ICON_PX } from '@liveworkspace/workbench/components/palette/context-menu-icons';
import {
  MenuActionRow,
  MenuHeader,
} from '@liveworkspace/workbench/components/primitives/PortalMenu';

// A Quick Pick's menu (docs/specs/007-editor/toolbar-layout.md "Quick Pick", Work Tracker 1986): opened by a
// right-click, a long press or Shift+F10 on a pick, named for it, with its one verb. The shared context menu, so it sits
// at the pointer on a desktop and is a bottom sheet on a phone, and closes on an outside press or Escape.

const RemoveGlyph = lucideGlyph(lucideX, MENU_ICON_PX);

export const REMOVE_FROM_QUICK_PICK = 'Remove From Quick Pick';

export function QuickPickMenu({
  at,
  name,
  onRemove,
  onClose,
}: {
  // Where it opens, in viewport pixels: the pointer, or the pick's corner from the keyboard.
  at: { x: number; y: number };
  // The pick's name, as its tile reads.
  name: string;
  onRemove: () => void;
  onClose: () => void;
}) {
  return (
    <ContextMenu position={at} label="Quick Pick menu" onClose={onClose}>
      <MenuHeader title={name} />
      <MenuActionRow
        plain
        label={REMOVE_FROM_QUICK_PICK}
        icon={<RemoveGlyph />}
        onClick={() => {
          onRemove();
          onClose();
        }}
      />
    </ContextMenu>
  );
}

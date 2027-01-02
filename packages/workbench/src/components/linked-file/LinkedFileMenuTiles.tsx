'use client';

// A linked file's part of the element menu (liveworkspace/docs/specs/004-index/linked-files.md "Selected"), in place of Change
// Image and the rest a gallery picture has: Open File and Replace, as its toolbar says, then what the editor adds (Crop).
import type { ReactNode } from 'react';
import type { LinkedFile } from '@liveworkspace/element-model/linked-file';
import { lucideMaximize2, lucideReplace } from '@liveworkspace/icons/lucide';
import { lucideGlyph } from '@liveworkspace/ui';
import { MENU_ICON_PX } from '../palette/menu-icon-base';
import { MenuTile, MenuTileGrid } from '../primitives/MenuTiles';
import { chooseLinkedFile, openLinkedFile } from './linked-file-desk';
import { linkedFileWords as words } from './linked-file-words';
import { useLinkedFile } from './useLinkedFile';

const OpenGlyph = lucideGlyph(lucideMaximize2, MENU_ICON_PX);
const ReplaceGlyph = lucideGlyph(lucideReplace, MENU_ICON_PX);

export function LinkedFileMenuTiles({
  elementId,
  file,
  onClose,
  extra,
}: {
  elementId: string;
  file: LinkedFile;
  onClose: () => void;
  // One tile more.
  extra?: ReactNode;
}) {
  const here = useLinkedFile(file.id).status === 'here';
  return (
    <MenuTileGrid cols={here && extra ? 3 : 2}>
      {here ? (
        <MenuTile
          icon={<OpenGlyph />}
          label={words.open}
          onClick={() => {
            openLinkedFile(file.id);
            onClose();
          }}
        />
      ) : null}
      <MenuTile
        icon={<ReplaceGlyph />}
        label={here ? words.replace : words.chooseAnother}
        onClick={() => {
          chooseLinkedFile(elementId);
          onClose();
        }}
      />
      {here ? extra : null}
    </MenuTileGrid>
  );
}

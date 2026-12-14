import type { ReactNode } from 'react';
import {
  Glyph,
  lucideGlyph,
  PlusIcon as SharedPlusIcon,
  TrashIcon as SharedTrashIcon,
} from '@livehuddle/ui';
import { lucideCloudUpload, lucideDownload, lucideExternalLink } from '@liveworkspace/icons/lucide';

// The editor's own glyphs for the menus and panes that need one (the Explorer header menu, the search panel, the tab
// organiser, the image picker and the offline item menu), each at the set's default size with a `size` prop.
//
// The close / dismiss X is not here: it is CloseIcon in @livehuddle/ui.

type IconProps = { size?: number };

// In-house drawings of this set: a 16-unit grid through the house Glyph.
function G16({ size, children }: { size: number; children: ReactNode }) {
  return (
    <Glyph size={size} units={16}>
      {children}
    </Glyph>
  );
}

// ---------- Sections -------------------------------------------------

export function DocumentIcon({ size = 13 }: IconProps) {
  return (
    <G16 size={size}>
      <rect x="2" y="2" width="12" height="12" rx="2" />
      <path d="M5 6h6M5 9h4" />
    </G16>
  );
}

// ---------- Verbs ----------------------------------------------------

// The shared verbs from @livehuddle/ui, at this set's default sizes.
export function PlusIcon({ size = 12 }: IconProps) {
  return <SharedPlusIcon size={size} />;
}

export function TrashIcon({ size = 13 }: IconProps) {
  return <SharedTrashIcon size={size} />;
}

export const OpenIcon = lucideGlyph(lucideExternalLink, 13);

// Offline Mode conversions (docs/specs/006-document/offline-mode.md), from the document menu: a cloud with
// an arrow going up into it, and a tray with an arrow coming down.
export const SyncIcon = lucideGlyph(lucideCloudUpload, 14);
export const TakeOfflineIcon = lucideGlyph(lucideDownload, 14);

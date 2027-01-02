import { ItemMark } from '@liveworkspace/explorer/file-sign';
import {
  lucideBookOpen,
  lucideCircle,
  lucideCircleHelp,
  lucideFolder,
  lucidePanelsTopLeft,
  lucideShare2,
  lucideSlidersHorizontal,
  lucideSquarePlus,
  lucideUsers,
  lucideZap,
} from '@liveworkspace/icons/lucide';
import type { IconPrim } from '@liveworkspace/icons';
import { Glyph, Prims } from '@liveworkspace/ui';
import type { ComponentType } from 'react';
import type { EditorSearchItem } from '../../lib/editor-search/types';

// The search panel's result-kind glyphs (docs/specs/008-canvas/canvas-and-palette.md "Search panel"): a compact icon
// per kind, the same one the rest of the editor uses for that thing, so the list scans by shape without reading
// labels. A palette result ADDS (plus-in-a-box); a command DOES (a bolt); a setting opens Settings (its sliders).
const KIND_PRIMS: Record<string, readonly IconPrim[]> = {
  shared: lucideShare2,
  team: lucideUsers,
  folder: lucideFolder,
  tab: lucidePanelsTopLeft,
  palette: lucideSquarePlus,
  command: lucideZap,
  setting: lucideSlidersHorizontal,
  help: lucideCircleHelp,
  blog: lucideBookOpen,
};

/** A result's icon: its app's logo when it opens in any app, the editor's own for its files (`ItemIcon`), and for the
 *  kinds only it finds (`own`). */
export function SearchResultIcon({
  item,
  itemKind,
  ItemIcon,
  own,
}: {
  item: EditorSearchItem<never, string, unknown> | { kind: string };
  itemKind: string;
  ItemIcon: ComponentType<{ size: number }>;
  own?: Record<string, readonly IconPrim[] | ComponentType<{ size: number }>> | undefined;
}) {
  if (item.kind === 'workspace' && 'app' in item)
    return <ItemMark item={{ app: item.app, title: item.name }} size={13} />;
  if (item.kind === itemKind) return <ItemIcon size={13} />;
  const mine = own?.[item.kind];
  if (typeof mine === 'function') {
    const OwnIcon = mine;
    return <OwnIcon size={13} />;
  }
  return (
    <Glyph size={13} units={24}>
      <Prims prims={mine ?? KIND_PRIMS[item.kind] ?? lucideCircle} />
    </Glyph>
  );
}

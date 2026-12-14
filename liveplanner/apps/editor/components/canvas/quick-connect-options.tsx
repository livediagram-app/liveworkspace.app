import type { ReactNode } from 'react';
import type { QuickConnectKind } from '@/lib/canvas';
import { DuplicateIcon as SharedDuplicateIcon, Glyph, Prims } from '@liveplanner/ui';
import {
  lucideArrowUpRight,
  lucideBetweenHorizontalEnd,
  lucideBetweenVerticalEnd,
  lucideType,
} from '@liveworkspace/icons/lucide';

// The quick-connect ring's option catalogue + glyphs (docs/specs/008-canvas/canvas-and-palette.md / 51),
// split out of QuickConnectRing the same way the other per-surface
// icon files are: the ring keeps its geometry + unfold render, this
// file owns what the menu offers and how each action looks.

const OPTION_ICON_SIZE = 16;

export type Option = {
  kind: QuickConnectKind | 'arrow' | 'add-row' | 'add-column';
  label: string;
  description: string;
  icon: ReactNode;
};

// Table structural adds (docs/specs/008-canvas/canvas-and-palette.md): offered on the matching side's ring.
export const ADD_ROW_OPTION: Option = {
  kind: 'add-row',
  label: 'Add Row',
  description: 'Append a row at the bottom of the table.',
  icon: <AddRowIcon />,
};
export const ADD_COLUMN_OPTION: Option = {
  kind: 'add-column',
  label: 'Add Column',
  description: 'Append a column on the right of the table.',
  icon: <AddColumnIcon />,
};

// Listed order matches the spec; they fan across the arc in this order.
export const OPTIONS: Option[] = [
  {
    kind: 'duplicate',
    label: 'Duplicate',
    description: 'Copy this element to the side.',
    icon: <DuplicateIcon />,
  },
  {
    kind: 'arrow',
    label: 'Arrow',
    description: 'Drag out an arrow from this side.',
    icon: <ArrowIcon />,
  },
  {
    kind: 'text',
    label: 'Text',
    description: 'Add a text label to the side (no connector).',
    icon: <TextIcon />,
  },
];

// --- Option glyphs (stroked like the floating controls) ---

function DuplicateIcon() {
  return <SharedDuplicateIcon size={OPTION_ICON_SIZE} />;
}
function ArrowIcon() {
  return (
    <Glyph size={OPTION_ICON_SIZE} units={24}>
      <Prims prims={lucideArrowUpRight} />
    </Glyph>
  );
}
function TextIcon() {
  return (
    <Glyph size={OPTION_ICON_SIZE} units={24}>
      <Prims prims={lucideType} />
    </Glyph>
  );
}

// A grid gaining a row along the bottom / a column on the right.
function AddRowIcon() {
  return (
    <Glyph size={OPTION_ICON_SIZE} units={24}>
      <Prims prims={lucideBetweenHorizontalEnd} />
    </Glyph>
  );
}
function AddColumnIcon() {
  return (
    <Glyph size={OPTION_ICON_SIZE} units={24}>
      <Prims prims={lucideBetweenVerticalEnd} />
    </Glyph>
  );
}

// What the scenes' Palette strip offers (docs/specs/007-editor/toolbar-layout.md "The category bar"):
// the category bar of an infographic page (the editor's Design layout, apps/editor/components/palette/palette-layouts.ts,
// the kind an unchosen page takes), each category's glyph and its one-word name, in the editor's order and bands.
// Drawn from the editor's own glyphs (@livedocuments/ui). The strip is ToolbarStrip (hero-editor-chrome.tsx).

import {
  ComponentsTabIcon,
  ConceptsTabIcon,
  DataTabIcon,
  IconsTabIcon,
  MediaTabIcon,
  ShapesTabIcon,
  TechTabIcon,
  WriteTabIcon,
} from '@livedocuments/ui';
import type { ComponentType } from 'react';

// A category on the bar: its glyph (the editor's own, @livedocuments/ui) and its one-word name.
type BarCategory = { key: string; label: string; Icon: ComponentType };

// The bar's categories, band by band (a hairline between bands): Common, Structure, Decorate, Dynamic.
export const PAGES_BAR: readonly (readonly BarCategory[])[] = [
  [
    { key: 'shapes', label: 'Shapes', Icon: ShapesTabIcon },
    { key: 'write', label: 'Write', Icon: WriteTabIcon },
  ],
  [
    { key: 'concepts', label: 'Concepts', Icon: ConceptsTabIcon },
    { key: 'components', label: 'Components', Icon: ComponentsTabIcon },
  ],
  [
    { key: 'icons', label: 'Icons', Icon: IconsTabIcon },
    { key: 'technology', label: 'Tech', Icon: TechTabIcon },
    { key: 'media', label: 'Media', Icon: MediaTabIcon },
  ],
  [{ key: 'data', label: 'Data', Icon: DataTabIcon }],
];

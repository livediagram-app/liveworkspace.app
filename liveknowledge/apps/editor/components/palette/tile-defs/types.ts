import type { ShapeKind } from '@liveknowledge/document';

// Every palette tile glyph is drawn at this size (docs/specs/004-interface-design/iconography.md), so a strip of
// tiles reads as one set.
export const TILE_GLYPH_PX = 18;

// The section a tile is filed in: its category, or Tools for the Write tiles (grouped by `toolGroup`).
export type PaletteTileSection = 'shapes' | 'tools' | 'concepts';

// What clicking (or drag-dropping) the tile does. 'shape' descriptors also
// drive the tile's drag-to-place payload + pending-draw highlight; the
// singleton tools map one-to-one onto the editor's add-handlers.
type PaletteTileAction =
  | {
      type: 'shape';
      kind: ShapeKind;
      // A creation-time variant of the kind (packages/document shape-variants.ts): the Callout card, a Funnel.
      variant?: string;
    }
  // A Write text style (docs/specs/008-canvas/canvas-and-palette.md "Text styles").
  | { type: 'text'; preset?: import('@liveknowledge/document').TextPresetId }
  | { type: 'sticker'; stickerId: string }
  | { type: 'sticky' }
  // A single line-art catalogue entry as a tile (the Icons category).
  | { type: 'icon'; iconId: string };

// The group a Tools tile renders under: Write, its own category (docs/specs/010-palette/palette-top-level-categories.md).
export type ToolGroupId = 'write';

export const TOOL_GROUPS: { id: ToolGroupId; label: string }[] = [{ id: 'write', label: 'Write' }];

export type PaletteTileDef = {
  // Stable id: palette layouts (palette-layouts.ts) and the Search panel address tiles by it, so
  // renaming one means renaming it there too.
  id: string;
  section: PaletteTileSection;
  // Which Tools-tab group the tile renders under. Required exactly when
  // `section === 'tools'` (a test pins this); meaningless elsewhere.
  toolGroup?: ToolGroupId;
  label: string;
  // Overrides the caption derived from `label` where that runs too long
  // for the tile (see IconButton).
  caption?: string;
  description: string;
  // A short line rendered UNDER the tile in list layouts (the Tools tab).
  // Separate from `description`, which is the fuller hover card / search text:
  // this one has to fit a palette-width row, so it is a clause, not a
  // sentence, and it says what the tool IS rather than how to use it.
  blurb?: string;
  icon: React.ReactNode;
  shortcut?: string;
  // IconButton flags (docs/specs/008-canvas/canvas-and-palette.md theme tinting): `filled` tiles preview the
  // theme's element fill; `noTint` tiles keep fixed colours.
  filled?: boolean;
  noTint?: boolean;
  // Greyed out with its reason (no press, no drag, the reason in its hover card).
  disabled?: { reason: string };
  // Ends a group of related tiles in its category: a fixed divider follows it on the Toolbar
  // strip, between it and the next tile shown (docs/specs/007-editor/toolbar-layout.md "Fixed
  // dividers"). Never more than two per category.
  dividerAfter?: true;
  // Presets of this tile's element (docs/specs/009-elements/card.md "Card presets"): on the Toolbar strip the tile is
  // drawn as an opener (its glyph with a caret) whose popover offers them; elsewhere the tile places its own element.
  variants?: readonly PaletteTileDef[];
  // The line under the presets popover's title: what can still change after one is placed.
  variantsHint?: string;
  // The row gathers separate elements rather than presets of one (the Devices row, the plural noun its side panel
  // counts them in): Search and the tile counts list each of them in place of the row, and pressing the row only opens
  // them.
  parentOf?: string;
  action: PaletteTileAction;
};

import type { ShapeKind, TextPresetId } from '@liveknowledge/document';
import type { PendingDraw } from '@/lib/draw-mode';
import type { PaletteTint } from '@/components/palette/palette-controls';

export type CanvasTool = 'pan' | 'select' | 'format';

// The palette strip's inputs (docs/specs/007-editor/toolbar-layout.md): the canvas tool, the add
// handlers every tile calls, and the tab's state the tiles read.
export type PaletteProps = {
  canvasTool: CanvasTool;
  onSetCanvasTool: (tool: CanvasTool) => void;
  // Enter zen mode (docs/specs/007-editor/zen-mode.md), offered as a Zen entry in the canvas-tool
  // dropdown, its last entry. An action, not a tool: firing it leaves the
  // current tool selected. Omit to hide the entry; exit stays on the zoom
  // dock (the only chrome left in zen).
  onToggleZen?: () => void;
  // True when the active tab has no elements. Disables the canvas tools that
  // need existing content (Format / Laser / Spotlight).
  canvasEmpty?: boolean;
  // `opts` carries the creation-time choice for the kinds that have one, so a tile per choice places
  // that choice rather than the factory default.
  onAddShape: (
    kind: ShapeKind,
    opts?: {
      plan?: string;
      variant?: string;
    },
  ) => void;
  // Drops a curated icon glyph (shape kind 'icon') carrying the chosen
  // catalogue id at the viewport centre. Picked from the Icons
  // accordion's searchable grid.
  onAddIcon: (iconId: string) => void;
  // Sticker (docs/specs/010-palette/stickers.md) — its own element kind, so its own handler: unlike an
  // icon it never folds into the selected shape.
  onAddSticker: (stickerId: string) => void;
  // A Write text style; none, a Paragraph.
  onAddText: (preset?: TextPresetId) => void;
  onAddSticky: () => void;
  // Disarm the armed tool: its tile pressed again (docs/specs/008-canvas/canvas-and-palette.md "Placement on add").
  onCancelDraw?: () => void;
  // Currently-queued draw-to-size intent, or null. When set, the
  // matching palette button (shape, text, sticky)
  // renders pressed so the user can see what's queued for the next
  // canvas drag. Only populated when user-preferences.drawToAdd is
  // on; otherwise null and no button shows the pressed treatment.
  pendingDraw?: PendingDraw | null;
  // Fired after a tile is used, so a surface that hangs the palette in a
  // popover (the Toolbar strip's More) can put it away.
  onTileUsed?: () => void;
  // Active tab theme's element colours, so the palette tiles preview the
  // theme: shape / device tiles render filled in the theme's
  // fill + stroke, line-art tools + icons tint to the stroke. Undefined (the
  // Default theme) leaves the palette in its default slate look. See docs/specs/008-canvas/canvas-and-palette.md.
  themeTint?: PaletteTint;
};

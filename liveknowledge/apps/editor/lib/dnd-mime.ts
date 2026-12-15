// The DataTransfer types of this editor's palette drags. They carry the product's name, so a tile dragged
// from another product's editor is not read here.

// DataTransfer MIME for dragging a palette icon onto a shape. Shared by
// the palette (drag source) and BoxedElementView (drop target) so the
// type string can't drift. Value carried = the icon id.
export const ICON_DND_MIME = 'application/x-liveknowledge-icon';

// Drag-from-palette MIME: a palette tile dragged onto the canvas drops a new
// element at that point. Value carried = the ShapeKind (shapes + devices).
export const PALETTE_DND_MIME = 'application/x-liveknowledge-palette';

// A sticker tile dragged from the palette: its own type, so a drop on a shape cannot read it as an icon.
export const STICKER_DND_MIME = 'application/x-liveknowledge-sticker';

// A coloured mark dragged from the palette (a Brands mark, docs/specs/010-palette/brand-icons.md): its own type, so a
// drop on a shape cannot fold it in as an inline icon; it always lands as a standalone icon element.
export const TECH_ICON_DND_MIME = 'application/x-liveknowledge-tech-icon';

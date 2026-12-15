// The DataTransfer types of this editor's palette drags. They carry the product's name, so a tile dragged
// from another product's editor is not read here.

// DataTransfer MIME for dragging a palette icon onto a shape. Shared by
// the palette (drag source) and BoxedElementView (drop target) so the
// type string can't drift. Value carried = the icon id.
export const ICON_DND_MIME = 'application/x-livedesign-icon';

// Drag-from-palette MIME: a palette tile dragged onto the canvas drops a new
// element at that point. Value carried = the ShapeKind (shapes + devices).
export const PALETTE_DND_MIME = 'application/x-livedesign-palette';

// A sticker tile dragged from the palette: its own type, so a drop on a shape cannot read it as an icon.
export const STICKER_DND_MIME = 'application/x-livedesign-sticker';

// A coloured mark (a Brands mark, docs/specs/010-palette/brand-icons.md) dragged from the palette: its own type, so
// a drop on a shape cannot fold it in as an inline icon. It drops as a standalone icon element. Value = the mark's id.
export const TECH_ICON_DND_MIME = 'application/x-livedesign-tech-icon';

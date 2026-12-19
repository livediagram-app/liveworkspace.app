// Whether a placed line-art icon draws as an icon or acts as a shape (livediagram/docs/specs/004-interface-design/
// iconography.md "Acts as a shape"). Icon mode is the glyph as it always was: in the band opposite its caption, stroke
// only. Shape mode draws the glyph's own ink edge to edge in its box, fills its closed outlines and puts the label
// inside. Absent means 'icon', so every document saved before the field opens unchanged.

export type IconMode = 'icon' | 'shape';

export const ICON_MODES: readonly IconMode[] = ['icon', 'shape'];

// The square a glyph dropped as a Shape lands at: room to hold other elements, where an icon's 120 leaves room for a
// two-line caption under its glyph.
export const ICON_SHAPE_DROP_PX = 160;

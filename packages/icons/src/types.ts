// Shared types for the two icon catalogues (docs/specs/008-canvas/canvas-and-palette.md "Icons" line art +
// docs/specs/010-palette/technology-icons.md Technology brand marks). Moved here from the editor app so the data
// can be consumed by every renderer: the editor (async, via its
// icon-registry chunk), the api worker's live-image / thumbnail render,
// and the MCP worker's inline render.

export type IconPrim =
  | { t: 'path'; d: string }
  | { t: 'circle'; cx: number; cy: number; r: number }
  | { t: 'line'; x1: number; y1: number; x2: number; y2: number }
  | { t: 'rect'; x: number; y: number; w: number; h: number; rx?: number }
  | { t: 'polyline'; points: string }
  | { t: 'polygon'; points: string }
  | { t: 'ellipse'; cx: number; cy: number; rx: number; ry: number }
  // A literal text glyph, centred on (x, y) at `size` px in the 0..24 art
  // box. Exists for the Emoji catalogue entries (docs/specs/010-palette/emoji-icons.md): colour-emoji
  // font glyphs ignore SVG stroke / fill, so the line-art tint wrapper is
  // a harmless no-op around them. Renderers set stroke="none" on the
  // <text> so a non-emoji character wouldn't render hollow either.
  | { t: 'text'; text: string; x: number; y: number; size: number };

// Optional paint on ONE primitive, for the few glyphs that mix a filled dot or
// a heavier / fainter stroke into line art (the selection-mode glyphs,
// mode-glyphs.ts). Everything else leaves paint to the wrapper, as before.
export type PrimStyle = {
  // Filled in the current colour, unstroked (a dot).
  fill?: boolean;
  // Stroke width in the glyph's own units.
  sw?: number;
  opacity?: number;
};
export type StyledPrim = IconPrim & PrimStyle;

export type IconDef = {
  id: string;
  label: string;
  // Extra search terms beyond the label, so "db" finds "database" and
  // "gear" finds "settings".
  keywords: string;
  prims: IconPrim[];
};

export type TechProvider = 'aws' | 'azure' | 'cloudflare' | 'firebase' | 'generic';

export type TechIconDef = {
  id: string;
  label: string;
  // Optional shorter caption for the palette tile, where a long label
  // would truncate (and e.g. "Virtual Machine" / "Virtual Network" would
  // clip to the same ambiguous prefix). The full `label` is still used for
  // search, the aria-label, and the on-canvas element. Omit when `label`
  // already fits.
  short?: string;
  provider: TechProvider;
  // Extra search terms beyond the label (so "object storage" finds S3).
  keywords: string;
  // Tile fill — the service / brand colour.
  color: string;
  // Inner SVG markup in a 0..24 art box, drawn on top of the tile. The
  // renderer wraps it in a white line-art group, so a bare <path>/<circle>
  // strokes white; a filled mark sets fill="#fff" stroke="none" itself.
  glyph: string;
};

// The Brands catalogue's groups (docs/specs/010-palette/brand-icons.md), in browse order.
export type BrandGroup =
  | 'work'
  | 'docs'
  | 'chat'
  | 'code'
  | 'design'
  | 'crm'
  | 'storage'
  | 'commerce'
  | 'automation'
  | 'monitoring';

// A Brands mark (docs/specs/010-palette/brand-icons.md): the everyday SaaS tools teams draw. It renders exactly as a
// Technology mark does (a tile in the brand colour with the mark on it, `color` + `glyph`), so it is the same icon
// element on the same render path; only the browse fields differ.
export type BrandIconDef = {
  id: string;
  label: string;
  // Shorter palette caption where `label` would truncate.
  short?: string;
  group: BrandGroup;
  // Other names people type for it ("JIRA", "G Suite", "MS Teams").
  aliases: string;
  // Extra search terms (what the tool is for).
  keywords: string;
  // Tile fill: the brand colour.
  color: string;
  // Markup in the 0..24 box drawn on the tile: the Simple Icons mark, filled in the ink that reads on the colour,
  // or for a brand Simple Icons does not carry, a drawn line-art stand-in (stroked white, as a Technology glyph).
  glyph: string;
  // Where the mark comes from: 'simple-icons' (the brand's own mark, CC0 through Simple Icons) or 'drawn' (our
  // generic glyph in the brand colour, for a brand whose mark is not in Simple Icons).
  source: 'simple-icons' | 'drawn';
};

// What the coloured-mark renderers read: a Technology or a Brands mark.
export type ColouredMarkDef = TechIconDef | BrandIconDef;

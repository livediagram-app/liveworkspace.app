# Style presets

Ready-made looks for a shape, each derived from the active theme.

## Shapes

- **Style presets**: one-click looks derived from the active theme, one
  flat 4-wide grid ordered in **four tiers**, each tier quiet → loud so the
  grid reads as a run of ramps. The tiers are an ordering only: headings over
  them were tried and dropped, since they cost more menu height than they
  earned.
  - **Theme**: the accent at rising intensity: the theme's own look first
    (plus a card per branch hue on multi-colour themes), then Soft / Tinted /
    Solid / Bold.
  - **Neutral**: theme-independent greys: Ghost / Paper / Muted / Slate /
    Inked. Paper is a plain white card with a hairline grey edge; Slate a
    filled mid-grey, emphasis without the accent.
  - **Border**: line treatments: Hairline / Outline / Dotted / Dash-Dot /
    Frame. Hairline is the accent as a thin line with the label in the same
    colour (a line drawing); Dash-Dot carries the `dash-dot` border pattern.
  - **Status**: the semantic set, the same under every theme: Info /
    Success / Warning / Danger / Highlight (violet, "look here", for a
    callout that is none of the four states).

  Each preset is a _complete_ style: it sets the shape's fill, border
  (stroke) and text colour AND a matching border weight + pattern together
  (Bold → thick, Outline → dashed, Dotted → dotted, Dash-Dot → dash-dot,
  Frame → thick, Ghost → thin dashed, Hairline / Paper → thin), but **never
  the corner radius**: radius is a silhouette choice the user makes
  separately, and presets clobbering it read as the preset breaking the shape
  (the radius-defined Pill preset left with that rule; a stored 'pill'
  binding simply stops re-deriving). Every preset's label meets the 4.5:1 text
  floor on its fill, in both halves of every theme ([Light and dark](../011-theme/light-and-dark.md)):
  Bold darkens its fill so its white label reads, and any other short label is
  walked away from its fill. Twenty looks on a single-accent theme
  (five per group); a multi-colour theme adds its branch cards. The set is
  deduped on the whole look (colours and border) but **not capped**: a cap would cut a tier
  short (the old 20-cap dropped Danger on six-branch themes).

### Colour presets track the theme

A colour preset is theme-relative, not a frozen set of hex values. When applied
to a shape we store the preset's **stable id** (e.g. `bold`, `soft`,
`branch-0`) on the shape alongside the concrete colours it wrote. Changing the
diagram's **theme** then re-derives the bound preset for the new theme: a
shape on the **Bold** preset becomes the new theme's Bold look rather than
staying pinned to the previous theme's colours. The binding is dropped the
moment the user hand-edits any of the shape's colours or resets it to theme
(at which point the preset no longer describes the shape). Starter **templates**
use this too: a template's key element ships with a `colorPreset`, so it stands
out in whatever theme the tab is created with.

## Implementation notes

- Colour presets are theme-derived via `shapeColorPresets(theme)` in
  `apps/live/lib/themes.ts` (reusing the existing `tint` / `shade` /
  `isLightColor` colour helpers), so they always track the active theme like
  the colour-picker swatches (`themePresetColors`). Each preset carries a
  stable `id`; `shapeColorPresetById(theme, id)` / `rederiveColorPresetForTheme`
  resolve a stored id back to colours for a theme, and the theme-change paths
  (`recolourElementsForTheme` / `switchThemeElements`) call them so a
  preset-bound shape re-derives instead of being preserved as a manual
  override. The `colorPreset` binding lives on `ShapeElement` in
  `packages/design`.

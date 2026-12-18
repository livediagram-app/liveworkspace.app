# Iconography

Every icon livediagram draws follows one grammar, so a glyph looks the same weight in the toolbar, a menu, the help centre and on the canvas.

## Vocabulary

- **Outline icon**: single-colour line art on a 24-unit square grid, round caps and joins, painted with `currentColor` (chrome) or the element's stroke colour (canvas).
- **On-screen stroke**: the stroke width a person sees, in CSS pixels: `strokeWidth × renderedSize / viewBox`. Weight is specified in on-screen pixels, never in viewBox units.
- **Chrome icon**: an icon in the application interface (toolbars, menus, panels, dialogs, the help centre, marketing, telemetry).
- **Canvas icon**: a line-art glyph from the Icons catalogue placed on the canvas (`shape: 'icon'`), or shown as a palette thumbnail.
- **Technology tile**: a coloured tile with a white generic glyph ([Technology icons](../010-palette/technology-icons.md)).
- **Art**: pictures that are not icons: marketing feature art, background-pattern thumbnails, style swatches, effect previews, brand marks. Art is outside this grammar.

## Source

- The base vocabulary is [Lucide](https://lucide.dev) (ISC), the maintained successor of Feather (MIT), whose geometry the Icons catalogue already uses.
- Lucide is **vendored, not depended on**: a generator copies the pinned SVG data of the glyphs we use into the repo, one module per glyph, so a page carries only the glyphs it draws. No icon library is a runtime dependency, so bundles are unaffected.
- A Dependabot pull request that moves `lucide-static` is re-vendored by CI: the monorepo's `.github/workflows/lucide-revendor.yml` sets the manifest's pin to the new version, runs the generator, commits the result to the pull request, then approves the pull request runs its commit starts, which GitHub holds for approval as a bot's push; only pull request runs count as the pull request's required checks. A glyph the new version dropped fails the generator, and so the workflow, by name.
- A glyph is drawn in-house only when Lucide has no fitting glyph (floor-plan furniture, livediagram-specific actions, effect previews). In-house glyphs follow the same grid, caps, joins and weight.
- Attribution: the repository's `THIRD_PARTY_NOTICES.md` carries the full Lucide ISC and Feather MIT notices, and the Icons catalogue source points to it.

## Weight

| Rendered size | On-screen stroke |
| ------------- | ---------------- |
| over 12px     | 1.25px           |
| 12px or less  | 1px              |

- The weight holds whatever the viewBox, the rendered size, a CSS resize or a canvas zoom (the stroke is non-scaling), so the same glyph never reads heavier in one place than another.
- 1.25px keeps line art light on 1x screens, where a 1.5px line smears across two pixels and reads as 2px.
- Filled glyphs (play, pause, a filled star for a rating) are allowed where the filled state carries meaning; they are the exception, not a style.

## Ink insets

- Every glyph exposes the blank margin its drawing leaves on each side, stroke included, in rendered px: `--glyph-ink-l`, `--glyph-ink-r`, `--glyph-ink-t`, `--glyph-ink-b` on the `<svg>`.
- The insets are computed from the glyph's geometry during render (no DOM measurement), so static pages carry them and nothing shifts after paint.
- A glyph whose geometry can't be read (a transform, an opaque child component) carries no insets.
- Containers use them to measure padding to the ink (optical alignment).
- The marketing hero's scene chrome (`hero-glyph-ink`) also centres each glyph vertically by them, moving it half the difference of its top and bottom insets: drawn at 11px in 24px chips, a glyph whose ink sits off its box's middle would otherwise read past the 0.5px optical tolerance.

## One home, one icon per meaning

- Every chrome icon renders through one icon primitive (`Glyph`), which owns size, weight, caps and joins. App code does not draw raw `<svg>` icons; art is allow-listed.
- Icons used by two or more apps live in `packages/ui/src/icons`; an app's own icons live in its icon modules.
- Each meaning has one glyph (one copy, one duplicate, one share, one folder, one sparkle, one trash, one plus). A second drawing of the same meaning is a bug.
- A glyph's name says what it depicts; a glyph depicts its meaning (align is not a window, reactions are not a sun).

## Canvas icons

- Palette thumbnails render at the chrome weight.
- A placed canvas icon has an **icon weight**: `thin`, `regular` or `bold`, picked in the icon's context menu. `regular` is the default and matches the chrome weight. The stroke is non-scaling, so the weight holds at any element size and zoom.
- Floor-plan furniture is drawn top-down, and no two pieces share a silhouette.

- The Icons catalogue holds, besides the editor's general glyphs (people, devices, files, actions, furniture),
  subjects: food and drink, shops and money, travel, nature and weather, people and pets, learning, health, media and
  work (`icon-catalog-3.ts`), each Lucide's glyph vendored through the manifest, so a page or diagram about a bakery, a
  startup or a trip has an icon of its subject in the line-art set rather than an emoji. The palette's Icons tab browses them in their
  own categories: Food & Drink, Shopping & Money, Business, Travel, Nature & Weather, Life & Health, Learning &
  Media (the code-review glyphs in Computing, the verified shield in Security).

## Acts as a shape

Any glyph of the Icons catalogue can act as a **Shape** instead of an icon, so a folder can be a container: drawn edge
to edge in its box, filled, with its label inside.

- **Two modes**, one optional field on the icon element: `iconMode` is `'icon'` (or absent, every document saved
  before it) or `'shape'`. Icon mode is the glyph as it always was: drawn in the band opposite its caption, stroke
  only, its aspect kept, the caption beneath.
- **Shape mode draws the glyph edge to edge.** The glyph's own drawn bounds (its ink, not the 0..24 grid with its
  margin) fill the box: with Lock Aspect Ratio on (the default) the glyph keeps its proportions and meets the box on
  its long side, centred on the other; with it off the glyph stretches to the box. The stroke stays the icon weight in
  on-screen pixels at any size (non-scaling), and so it may sit half a stroke past the box edge, as a shape's border
  does.
- **Fill and border.** In Shape mode the glyph takes the element's fill colour (the theme's shape fill when it sets
  none) inside its closed outlines: rectangles, circles, ellipses, polygons and paths every subpath of which closes.
  Its strokes take the border colour. Open lines (a line, a polyline, an open path) take the border only. The Colours
  category shows the fill swatch for a glyph in Shape mode.
- **The label sits inside**, as a shape's does: centred unless aligned elsewhere, wrapping in the box. Switching to
  Shape mode moves a caption left at the icon default (centre, bottom) to the middle; switching back moves a
  centred one back beneath. The text itself never changes.
- **Which glyphs.** The Icons catalogue's line art only. Technology marks, Brands, Stickers and the older emoji icons
  (a text glyph, `isLegacyEmojiIconId`) draw their own art and have no Shape mode: no switch in their panels and no
  Acts As in their menus, and a stored `iconMode` on one is ignored.
- **Choosing it.** The Icons panel's **Drop as Shape** switch sets how new icons drop (off: as icons), remembered per
  person in this browser. An icon element's menu has an **Acts As** category with a **Shape** switch, flipping one
  icon or every line-art icon of a selection as one undoable step. A glyph dropped as a Shape lands 160 by 160,
  aspect-locked, with room to hold things; an icon lands 120 by 120.
- **Everywhere the same.** Exports (SVG, PNG, PDF), copy and paste, the format painter and presets, and every peer in
  the room draw the mode and colours as the canvas does. A peer on an older client, which does not know the field,
  shows the glyph in Icon mode until it updates.
- **A container too.** Like any closed shape, a glyph in Shape mode can hold what sits inside it: Acts As shows a
  **Container** switch under Shape ([Container shapes](../009-elements/container-shapes.md)). In Icon mode it is an
  icon and has no Container switch; a stored one is ignored until it is a Shape again.

### A shape everywhere

In Shape mode the glyph is a shape on every surface, named for its glyph (a folder is a Folder Shape), and in Icon mode
an icon on every one. Switching modes swaps all of them at once:

- **Its name.** The selection badge and toolbar read **Selected Folder Shape**, in Icon mode Selected Icon. The
  canvas aria-label, the announcements and the selection count say `Folder shape "Q3 Reports"` and "3 folder shapes",
  and the Select Similar filter groups it with the other folder shapes, apart from the icons.
- **Its menu.** The shape sections: Colours with fill, and Border with its strength and pattern, as a rectangle's. The
  icon's Weight section is gone; the border strength draws the glyph's line, solid unless a pattern is set.
- **Its animations.** The Shape set (Pulse, Bounce, Shake and the rest), as a rectangle's, not the Icon set's looping
  ones. A stored icon animation stays on the element, so switching back plays it again, but it is not drawn in Shape
  mode. A glyph dropped as a Shape arrives still; the four animated glyphs move only when dropped as icons.
- **Style.** The format painter, presets and multi-selection Style sections give and take fill, border and border
  pattern, as a rectangle's.
- **Dropping it on a box.** Dragging an icon onto a shape makes it that shape's inline icon; a glyph in Shape mode is
  a shape and is never folded in.
- **On a dark page.** It inks as a box, as a rectangle does, not as a line drawing.
- **Agents.** The outline and the CLI print it as `icon … icon=folder shape`: the kind stays `icon` (so a ref still
  matches), and the `shape` flag says it acts as one.
- **Telemetry.** Adding or copying one reports `Element Added IconShape`, never `Icon`.

Kept as an icon on purpose, in both modes: it cannot be morphed into another shape kind (it is still that glyph); it
takes no isometric extrusion and no hand-drawn wobble; its label is not text-like for layout; Technology marks and the
shape-art lookups key on its `iconId`; and the palette search and inline-icon pickers list it as an icon.

## Technology tiles

- Tiles keep generic glyphs; vendor trademarks are not used. Vercel's mark is replaced by a generic glyph for the same reason.
- The white glyph on a tile follows the outline grammar at the chrome weight for the tile's rendered size.
- Two services of the same provider never share a glyph.

## Guarding

- A glyph's drawn geometry (bounding-box centre, stroke included) sits within 0.5px of its viewBox centre at its rendered size. Glyphs asymmetric by design (the play triangle) carry a named, logged exception.
- Unit tests enforce the centring rule over the shared icons, the Icons catalogue, the technology tiles, the context-menu icons and the Settings category glyphs.
- Unit tests pin the size steps: every context-menu icon at its step, every palette tile glyph at 18px (`TILE_GLYPH_PX`).
- A lint rule rejects raw `<svg>` outside the icon homes and the art allow-list.
- A contact sheet of every icon (`pnpm icons:sheet`) renders each glyph at 1x and 4x for review on demand. It is not a CI snapshot: pixel output varies across machines, and the code diff already carries the drawing.

## Relation to optical alignment

- Icons in controls come in size steps of 12, 14, 16, 20 and 24px. Status badges (under 12px) and illustration-scale glyphs sit outside the steps.
- One control family uses one size step, drawn on the 24-unit grid so the ink reads the same size: menu rows and section headers 14px, a menu's icon-only quick-action buttons 16px.
- One glyph carries one meaning: settings are sliders, tools a wrench.
- Icons keep their rendered box sizes when their geometry changes, so layout does not shift.
- Iconography owns the drawing: path data, weight, the vocabulary, the icon primitive, the lint rule and the centring test. [Optical alignment](optical-alignment.md) owns everything around the glyph: containers, slots, text centring, row baselines and the ink audit. Its primitives take any icon as a child.

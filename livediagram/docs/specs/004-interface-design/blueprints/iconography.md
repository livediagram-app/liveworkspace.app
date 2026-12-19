# Iconography blueprint

Derived from [Iconography](../iconography.md).

## Domain and naming

| Term (spec)        | Identifier                                                                                                                                          | Home                                                                                |
| ------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------- |
| On-screen stroke   | `ICON_STROKE_PX`, `ICON_STROKE_PX_SMALL`                                                                                                            | `../packages/icons/src/weight.ts`                                                   |
| Stroke in units    | `strokeUnits(px, sizePx, units)` (exporters, tech tiles)                                                                                            | `../packages/icons/src/weight.ts`                                                   |
| Ink geometry       | `primsBounds`, `inkInsets`                                                                                                                          | `../packages/icons/src/ink.ts`                                                      |
| Glyph child reader | `childPrims(children)`                                                                                                                              | `../packages/ui/src/icons/glyph-ink.ts`                                             |
| Non-scaling rule   | `.lvd-glyph *`                                                                                                                                      | `../packages/tailwind-config/theme.css`                                             |
| Icon size step     | `GlyphSize` = `12 \| 14 \| 16 \| 20 \| 24`, `GLYPH_SIZES`                                                                                           | `../packages/icons/src/weight.ts`                                                   |
| Icon primitive     | `Glyph`                                                                                                                                             | `../packages/ui/src/icons/Glyph.tsx`                                                |
| Icon weight        | `IconWeight` = `'thin' \| 'regular' \| 'bold'`                                                                                                      | `../packages/model-core/src/icon-weight.ts`                                         |
| Icon weight px     | `ICON_WEIGHT_PX`, `DEFAULT_ICON_WEIGHT`                                                                                                             | `../packages/model-core/src/icon-weight.ts`                                         |
| Element field      | `iconWeight?: IconWeight`                                                                                                                           | `BoxedElement` in `element-types.ts`                                                |
| Icon mode          | `IconMode` = `'icon' \| 'shape'`, `ICON_MODES`, `ICON_SHAPE_DROP_PX` (160)                                                                          | `../packages/model-core/src/icon-mode.ts`                                           |
| Mode field         | `iconMode?: IconMode`                                                                                                                               | `ShapeElement` in `../packages/element-model/src/element.ts` and `element-types.ts` |
| Acts as a shape    | `iconTakesShapeMode(iconId)`, `isShapeModeIcon(el)`, `iconActsAsShape(el)`, `iconShapeKeepsAspect(el)`, `withIconMode(el, mode)`                    | `../packages/element-model/src/icon-mode.ts`                                        |
| Shape-mode art     | `primIsClosed`, `pathIsClosed`, `iconShapeBounds`, `iconShapeViewBox`, `iconShapeMarkup`, `iconShapeArt`                                            | `../packages/icons/src/shape-art.ts`                                                |
| Drop mode          | `useIconDropMode`, `readIconDropMode`, `setIconDropMode`, key `palette:icon-drop-mode`                                                              | `../packages/workbench/src/components/palette/icon-drop-mode.ts`                    |
| Vendored Lucide    | one `lucide<Name>` module per glyph in `../packages/icons/src/lucide/`, re-exported by `lucide.generated.ts`, subpath `@liveworkspace/icons/lucide` | written by `../packages/icons/scripts/vendor-lucide.ts`                             |
| Vendor manifest    | `../packages/icons/lucide-manifest.json`                                                                                                            | pinned version + glyph names                                                        |
| Centring exception | `CENTRING_EXCEPTIONS`, `ASYMMETRIC`                                                                                                                 | each centring test (named glyph → reason)                                           |
| Art allow-list     | `ICON_ART_ALLOWLIST`, `RAW_ICON_SVG`                                                                                                                | `packages/oxlint-config/raw-svg.ts`                                                 |

"Glyph" is the rendered icon; "icon" in `shape: 'icon'` is the canvas element. Do not use either as a synonym for the other in code.

## Behaviour and state

- `Glyph` sets `strokeWidth = weight ?? glyphStrokePx(size)` in on-screen px and the class `lvd-glyph`, whose rule makes every child `vector-effect: non-scaling-stroke`; CSS sizing and canvas zoom leave the weight alone.
- `Glyph` reads its children's geometry (`childPrims`: intrinsic shapes, `g`, fragments, `Prims`) and sets `--glyph-ink-l/r/t/b` from `inkInsets` (2 decimals, clamped at 0; stroke 0 for filled glyphs). An unreadable child (transform, other component) omits the variables.
- The canvas icon's stroke is `ICON_WEIGHT_PX[element.iconWeight ?? DEFAULT_ICON_WEIGHT]` in screen pixels (`vector-effect: non-scaling-stroke`, as today).
- A remote participant's selection keeps its highlight stroke, `ICON_REMOTE_HIGHLIGHT_PX`.
- An icon drawn inside another shape (`shape-inline-icon-layout`) uses `ICON_WEIGHT_PX.regular`.
- Palette thumbnails (Icons tab, Popular, search results) render through `Glyph`-equivalent sizing at `ICON_STROKE_PX`.
- Setting the weight on a multi-selection applies to every `shape: 'icon'` line-art element. Technology tiles ignore it.
- Acts as a shape: `iconActsAsShape(el)` is true only for a `shape: 'icon'` element with `iconMode: 'shape'` whose `iconId` takes the mode (`iconTakesShapeMode`: set, not a Technology or Brands id, not a legacy emoji id). Everything below branches on it, never on the raw field.
- Shape mode on the canvas: `IconGlyph` with `shape` draws an `inset-0` svg whose `viewBox` is `iconShapeViewBox(prims)`, `preserveAspectRatio` `xMidYMid meet` when `aspectLocked`, else `none`, `overflow: visible`, `fill` the element's fill (`fillColor ?? defaultFillColor`), `stroke` its stroke colour, the weight non-scaling as in Icon mode. An open prim (`!primIsClosed`) carries `fill="none"`. No caption band: the label renders as a shape's label (`iconCaptionBand` null).
- Switching: `withIconMode(el, mode)` sets `iconMode` (`undefined` for `'icon'`) and moves a centre/bottom (or unset) caption to `middle` going to Shape, and a centre/middle one back to `bottom` going to Icon. Other alignments, and the label, are kept. A multi-selection commit maps every selected element through it in one `commitStyle` (one history step); a non-taking element is returned unchanged.
- Drop: `addIcon` and the palette drop read `readIconDropMode()`; `'shape'` with a taking id adds `iconMode: 'shape'` to the draw intent, and `iconDropAsShape` (`apps/editor/lib/draw-commit.ts`) makes the created element `withIconMode(createShape('icon'), 'shape')` sized `ICON_SHAPE_DROP_PX` square, on a tap and on a palette drag alike. An icon added into a selected shape (inline icon) ignores the drop mode.
- A shape everywhere (spec "A shape everywhere", Work Tracker 1916): `isIconGlyph(el)` (`icon-mode.ts`) is `shape === 'icon' && !iconActsAsShape(el)`, and every branch that treats an icon as an icon reads it, not `shape === 'icon'`: the animation sets (`hasOwnShapeSet`, `takesShapeMotions` in `animation-membership.ts`; `ownCategoryOf` in `AnimationSections.tsx`), the icon-animation commit and preview (`useStylePreview`, `useElementStyle`), the multi Weight gate (`MultiStyleSections`), and the drag fold into a box (`editor-drag-release.ts`). `ShapeContentRouter` passes no `iconAnimation` in Shape mode. Names: `elementKindLabel` returns `<Title Case glyph> Shape`, `kindLabel` `<Glyph words> shape` via `iconGlyphWords(iconId)`. Border: `ElementAppearanceSections` and `MultiSelectionContextMenu` take a glyph acting as a shape as borderable (no Weight section); `iconShapeLine(el, weightPx)` gives the line, `BORDER_STROKE_PX[strokeWidth]` when set else the icon weight, and `BORDER_DASH_ARRAY[strokeStyle]`, on the canvas (`IconShapeGlyph`'s `dash`) and in the export (`svgIconAsShape`, both over the art's scale). Telemetry: `elementTelemetryType` and the draw path report `ICON_SHAPE_TELEMETRY` (`'IconShape'`, in `PALETTE_TELEMETRY_TYPES.icons`). Page ink: `inkKindOf` is `'box'`. Views: `attributesOf` prints the `shape` flag. A Shape drop sets no `defaultIconAnimation`.
- Kept as icon on purpose (`shape === 'icon'` read raw): morph exclusion (`EditorContextMenu`, `MultiSelectionContextMenu`), `isometric.ts`, `finishWobblesArt`, `layout-slots.ts` `isTexty`, `acceptsInlineIcon`, the tech-icon size and checks, `palette-catalogue-search`, `preview-emoji`, the art lookups in `svg-render-describe` and `svg-render`, `shape-factory`, the template builder, `useInlineIconMutators`, and `boxed-element-label`'s inline-icon branch.

## Interfaces and contracts

```ts
// ../packages/icons/src/weight.ts
export const ICON_STROKE_PX = 1.25;
export const ICON_STROKE_PX_SMALL = 1;
export const ICON_SMALL_MAX_PX = 12;
export type GlyphSize = 12 | 14 | 16 | 20 | 24;
export const GLYPH_SIZES: readonly GlyphSize[];
export function strokeUnits(px: number, sizePx: number, units: number): number; // px * units / sizePx
export function glyphStrokePx(sizePx: number): number;

// ../packages/ui/src/icons/Glyph.tsx
type IconProps = Omit<SVGProps<SVGSVGElement>, 'width' | 'height' | 'strokeWidth'> & {
  size?: number; // px, default 16; controls use GLYPH_SIZES
  weight?: number; // on-screen px override; default glyphStrokePx(size)
};
type GlyphProps = IconProps & { units?: number; filled?: boolean };

// ../packages/model-core/src/icon-weight.ts
export type IconWeight = 'thin' | 'regular' | 'bold';
export const ICON_WEIGHTS: readonly IconWeight[];
export const ICON_WEIGHT_PX: Record<IconWeight, number>; // thin 0.75, regular 1.25, bold 2
export const DEFAULT_ICON_WEIGHT: IconWeight; // 'regular'
export const ICON_REMOTE_HIGHLIGHT_PX = 3;
export function iconWeightPx(w: IconWeight | undefined): number;
```

- `strokeUnits` rejects non-finite or non-positive `sizePx` / `units` by throwing `RangeError('strokeUnits: size and units must be positive')`.
- `iconMode` on the wire is the closed enum `ICON_MODES` (`ELEMENT_FIELD_VALUES.iconMode`), and rides the openapi `ShapeElement` schema; it is one of `ICON_FIELDS`, so the MCP's restyle carry (`carry-style.ts`) and the edit operations' icon format group keep it.

```ts
// ../packages/model-core/src/icon-mode.ts
export type IconMode = 'icon' | 'shape';
export const ICON_MODES: readonly IconMode[];
export const ICON_SHAPE_DROP_PX = 160;

// ../packages/icons/src/shape-art.ts
export function pathIsClosed(d: string): boolean; // every subpath ends in Z/z
export function primIsClosed(p: IconPrim): boolean; // rect, circle, ellipse, polygon, closed path
export function iconShapeBounds(prims: readonly IconPrim[]): Bounds | null; // null: a text prim, or no geometry
export function iconShapeViewBox(prims: readonly IconPrim[]): string | null;
export function iconShapeMarkup(prims: readonly IconPrim[]): string; // open prims carry fill="none"

// ExportIconArt / IconExportArt gain, for line art that takes the mode:
//   shape?: { viewBox: string; markup: string }
// svgIconShape(el, art, stroke, fill?) draws Shape mode when iconActsAsShape(el) && art.shape && fill.
```

- `iconWeight` on the wire (api-schema, openapi, MCP) is the closed enum. Any other value is rejected by the existing element validation, with a message naming the field.

## Data and persistence

- `iconWeight` is optional and persisted with the element like `iconSize`. Absent means `regular`. No migration.
- Documents saved before this change render at 1.25px instead of 2px. This is the intended refinement.
- The format painter copies `iconWeight` (format group `size`). Change summaries list it under `ICON_KEYS`.
- `iconMode` is optional, persisted with the element. Absent means `'icon'`, so every saved document opens unchanged. No migration. Copy, paste and duplicate carry it with the element; the format painter copies it (format group `size`, with `iconWeight`), and presets apply to a glyph acting as a Shape.
- An older client receiving an op with `iconMode` stores and syncs the unknown optional field untouched and draws the glyph in Icon mode.
- The drop preference is per browser (`palette:icon-drop-mode`, `'shape'` or absent), read and written inside try/catch; a refused storage means icons drop as icons.

## Errors and edge cases

- Unknown `iconWeight` in stored data (hand-edited JSON) renders as `regular` through `iconWeightPx`.
- A `Glyph` with a non-positive `size` draws nothing visible; `strokeUnits` (exporters) rejects it with a `RangeError`.
- Off-step control sizes (11, 13, 15, 18) move to the nearest step during migration; the optical-alignment ink audit catches any shift.
- The vendor script fails (non-zero exit, message `vendor-lucide: unknown glyph <name>`) when a manifest name is missing from the pinned package.
- Emoji `text` prims keep `stroke="none"`, so weight does not affect them.
- A glyph with a `text` prim (a legacy emoji icon) has no shape bounds, so no Shape mode: `iconTakesShapeMode` is false for `isLegacyEmojiIconId` ids, and `iconShapeBounds` returns null for any prim list holding text.
- A glyph whose ink is flat on one axis (a straight line) gets a viewBox at least `MIN_SHAPE_EXTENT` (1 unit) on that axis, centred, so the viewBox is never empty.
- A stored `iconMode` on a Technology, Brands or emoji icon, or an unknown value, is ignored: the element draws in Icon mode.
- Export with no resolved `shape` art (an old resolver) falls back to the Icon mode drawing.
- An unlocked Shape-mode glyph in the export scales its stroke by the geometric mean of the two axis scales (`px / sqrt(sx * sy)`), as resvg ignores `vector-effect`; the canvas stays exactly non-scaling. A locked one divides by the one uniform scale, exactly as the canvas.

## Security and trust

- Vendored SVG data is copied at build time from a pinned, integrity-checked package. Nothing is fetched at runtime.
- `iconWeight` is a closed enum, so it cannot inject markup into exports.

## Performance and limits

- The vendored glyphs are only the manifest's, each a module of its own, so a page's first load carries only the glyphs its code imports. A bundler keeps an export any chunk uses in every chunk that loads its module, so when one module held every glyph, each glyph a lazy catalogue draws was in every first load (6 to 12 KiB gzipped per editor page, measured 2026-11-09).
- `lucide.generated.ts` and `src/lucide/` are excluded from Prettier (`.prettierignore`) because their test compares the raw generator output.
- There is no runtime cost beyond one multiplication per rendered `Glyph`.
- Shape-mode bounds and markup are computed once per glyph's prim list (`WeakMap` keyed by the catalogue's prims array), never per render or frame; `pathBounds` keeps its own string cache. `pathIsClosed` is one left-to-right scan of the path string (no backtracking regex), linear in its length; a CPU-time test covers a 20,000-segment path.

## Presentation and UX

- The icon context menu gains a **Weight** accordion section of three tiles (Thin, Regular, Bold), each drawing the selected glyph at that weight (`IconWeightTiles`). The multi-selection menu shows the same row when the selection holds a line-art icon.
- Copy: row label "Weight"; tiles "Thin", "Regular", "Bold".
- Acts As: an accordion `MenuAccordionSection` titled "Acts As" in the placement band, after Size and Shape, before Rotation, shown when the element (or any member of a multi-selection) is a glyph that takes the mode. One `SwitchRow` (size `sm`) named "Shape" with the hint "Edge to edge, takes fill"; on when the element (the first taking member) acts as a Shape. The section is a column of rows, so another switch row slots in below.
- Icons panel: on the Icons side of an editor that passes `dropAsShape`, the browse's `itemsFooter` holds a right-aligned `SwitchRow` "Drop as Shape" (size `sm`) at the bottom of the right pane (rail layout) or under the items (drill-in layout). The search placeholder is "Search…" in both cases.
- Hover previews the weight live, as the Size row does.
- Menu icons: `MENU_ICON_PX = 14` (rows, section headers, tiles) and `QUICK_ACTION_ICON_PX = 16` (icon-only buttons), exported from `apps/editor/components/palette/context-menu-icons.tsx`; every menu glyph module sizes to them.
- Contact sheet: `pnpm icons:sheet` renders every exported `*Icon` / `*Glyph` of the editor's icon modules and `@livediagram/ui`, plus every palette tile, at 1x and 4x into `$ICON_SHEET_DIR` (default `/tmp/icon-sheet`), then screenshots each page (dark, 2x) (`apps/editor/scripts/icon-sheet/`).

## Accessibility

- The Acts As "Shape" switch and the panel's "Drop as Shape" switch are `role="switch"` rows (`SwitchRow`), named by their words, Space and Enter flip them, and each keeps a 44px touch target on a phone.
- The search box's accessible name stays descriptive ("Search icons and stickers", "Search icons") though its placeholder is "Search…".
- Weight tiles are toggle buttons (`aria-pressed`), like every menu tile row (`SizeButton`), and keyboard-operable.
- `Glyph` stays `aria-hidden`. The control that holds it carries the name.
- At 1–1.25px on-screen stroke, glyphs keep 3:1 non-text contrast against the dark and light surfaces the contrast audit already covers.

## Web experience

- `Glyph` has an explicit `width`/`height`, and sizes are unchanged, so there is no CLS.
- The vendored glyphs add no network requests.

## Observability

- Weight change: `track('Element', 'Changed', 'IconWeight')`, the pair every style commit uses (`commitStyle` in `useStylePreview`).
- Mode change: `track('Element', 'Changed', 'IconMode')` through the same `commitStyle`.
- The vendor script logs `vendor-lucide: wrote <n> glyphs from lucide-static@<version>`.
- The centring test failure names the file, the export and the offset in px.

## Testing

| Spec rule                         | Test                                                                                                                                                                                                                                                                                                          |
| --------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| On-screen weight by size          | `weight.test.ts`; `icons.test.tsx` (every shared icon); e2e `icon-weight.spec.ts` (computed non-scaling)                                                                                                                                                                                                      |
| Ink insets                        | `ink.test.ts`, `glyph-ink.test.tsx`                                                                                                                                                                                                                                                                           |
| One weight whatever viewBox       | `icons.test.tsx` (Glyph weight): 16, 20 and 24 units at 16px give the same px                                                                                                                                                                                                                                 |
| Glyph centred within 0.5px        | `centring.test.ts` over every exported glyph in both homes                                                                                                                                                                                                                                                    |
| Vendored, pinned, attributed      | `lucide-vendor.test.ts`: pinned version, manifest equals exports, files current, a module per glyph, licence verbatim                                                                                                                                                                                         |
| Icon weight default + map         | `icon-weight.test.ts`                                                                                                                                                                                                                                                                                         |
| Export honours weight             | `svg-render.test.ts`                                                                                                                                                                                                                                                                                          |
| Weight UI                         | e2e `icon-weight.spec.ts`: regular by default, set Bold, reload                                                                                                                                                                                                                                               |
| Weight on elements                | `style-presets.test.ts` (`applyIconWeightToEl`), `format-painter.test.ts`                                                                                                                                                                                                                                     |
| Shape mode: closed prims, bounds  | `shape-art.test.ts`: closed detection per prim kind, relative and absolute Z, every catalogue line-art glyph has finite non-empty bounds and renders markup; CPU-time on a long path                                                                                                                          |
| Shape mode model                  | `icon-mode.test.ts` (element-model): which ids take it, `withIconMode` alignment moves, Tech/emoji ignored, `supportsFillColor`, `svgIconShape` locked meet vs unlocked none                                                                                                                                  |
| Shape mode export                 | `svg-render.test.ts` (document): ink-box viewBox, fill and border, label inside the box, a Technology mark unchanged; `icon-glyph.test.tsx` (canvas)                                                                                                                                                          |
| Acts As and Drop as Shape UI      | `EditorContextMenu.acts-as.test.tsx` (single and multi menus, line art only), `IconsCategoryTab.test.tsx` (switch on the Icons side only, "Search…"), `ActsAsRows.test.tsx` (rail footer in the right pane), `draw-commit.test.ts` (160 Shape drop, 120 icon drop)                                            |
| Shape mode is a shape everywhere  | `icon-mode.test.ts` (`isIconGlyph`, `iconShapeLine`, export dash), `element-kind-label.test.ts`, `element-names.test.ts`, `element-telemetry.test.ts` (IconShape), `AnimationSections.test.tsx` and `animation-membership.test.ts` (Shape set), `page-ink-rules.test.ts`, `attributes.test.ts` (`shape` flag) |
| Furniture silhouettes distinct    | `icon-catalog.test.ts`: no two ids share prims                                                                                                                                                                                                                                                                |
| No same-provider tech glyph dupes | `tech-icon-catalog.test.ts`                                                                                                                                                                                                                                                                                   |
| No raw svg outside homes          | `liveworkspace/no-raw-icon-svg` with `RAW_ICON_SVG` (literal width 8–24px), `raw-svg.test.ts`                                                                                                                                                                                                                 |
| Tech tiles centred                | `tech-centring.test.ts` (32px tile; rotated-orbit glyphs named in `CENTRED_BY_CONSTRUCTION`)                                                                                                                                                                                                                  |
| Menu icons: one step, centred     | `context-menu-icons.test.tsx` (`MENU_ICON_PX` 14, `QUICK_ACTION_ICON_PX` 16; `ASYMMETRIC` exceptions)                                                                                                                                                                                                         |
| Palette tile step                 | `palette-tile-defs.test.tsx` (`TILE_GLYPH_PX` 18)                                                                                                                                                                                                                                                             |
| Settings glyphs centred           | `settings-icons.test.tsx`                                                                                                                                                                                                                                                                                     |
| Contact sheet drift               | `pnpm icons:sheet` (on-demand review sheets)                                                                                                                                                                                                                                                                  |

## Constants and configuration

| Constant                   | Value | Provenance                                        | Safe range |
| -------------------------- | ----- | ------------------------------------------------- | ---------- |
| `ICON_STROKE_PX`           | 1.25  | spec Weight (operator choice after 1x comparison) | 1–1.5      |
| `ICON_STROKE_PX_SMALL`     | 1     | spec Weight                                       | 0.75–1.25  |
| `ICON_SMALL_MAX_PX`        | 12    | spec Weight                                       | 10–12      |
| `ICON_WEIGHT_PX.thin`      | 0.75  | defaults ledger                                   | 0.75–1.25  |
| `ICON_WEIGHT_PX.regular`   | 1.25  | spec (matches chrome)                             | fixed      |
| `ICON_WEIGHT_PX.bold`      | 2     | defaults ledger                                   | 1.75–3     |
| `ICON_REMOTE_HIGHLIGHT_PX` | 3     | existing hardcoded value                          | 2.5–4      |
| `ICON_SHAPE_DROP_PX`       | 160   | spec Acts as a shape (room to hold things)        | 120–240    |
| Icon drop size             | 120   | `shape-default-size.ts` (two-line caption)        | fixed      |
| `MIN_SHAPE_EXTENT`         | 1     | defaults ledger D74                               | 0.5–2      |
| Centring tolerance         | 0.5px | spec Guarding / optical alignment                 | fixed      |

## Assets and external resources

- Lucide: `lucide-static` pinned in `../packages/icons/lucide-manifest.json`, ISC, source <https://github.com/lucide-icons/lucide>. The glyph data is generated by `pnpm icons:vendor`.
- Feather: the paths already in `icon-catalog-1.ts` (ids 1–98 of the review), MIT, <https://github.com/feathericons/feather>.
- Both notices are printed in full in `THIRD_PARTY_NOTICES.md`. `../packages/icons/src/index.ts` and the generated file header point to it.

## Defaults ledger

See `DEFAULTS.md` rows D36–D40 and D74–D76.

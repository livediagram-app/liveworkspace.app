# Page Designs: Blueprint

The engineering detail of [Page Designs](../page-designs.md).

## Files

`packages/page-designs/src/` (`@liveworkspace/page-designs`, every module also its own subpath):

- `catalogue.ts`: `PAGE_DESIGN_FAMILIES`, `PAGE_DESIGN_IDS`, `PAGE_DESIGNS`, `PAGE_DESIGN_BY_ID`, `designsOfFamily`,
  `pageDesignLabel`.
- `tuning.ts`: `PageDesign`, `DesignTuning`, `DESIGN_RANGES`, `parsePageDesign`, `compactPageDesign`,
  `defaultTuning`, `resolveTuning`, the page override (`PAGE_DESIGN_NONE`).
- `draw-kit.ts`: the palette (`DesignPalette`), layers and their motion (`DesignLayer`, `LayerMotion`), plates, the
  seeded random source and SVG helpers, and `PAGE_MARGIN_FRACTION` (livedocuments' page margin, which a frame keeps
  inside; livedocuments' `page-layout.ts` re-exports it).
- `draw-<family>.ts` and `drawers.ts`: each family's drawers, joined by id (typed against the catalogue).
- `render.ts`: `paintPageDesign` (memoised, `DESIGN_CACHE_MAX` 160 drawings), `pageDesignSvg` (the still frame as a
  group), `calmStops`, `calmMaskCss`, `grainLayerSvg`, `scrimsSvg`, `hashKey`.
- `image.ts`: `motionMarkup(svg, motion, size)` (a layer's motion as SMIL), `pageDesignDocument(painted, { animate,
idPrefix })` (the whole SVG document, `preserveAspectRatio="xMidYMid slice"`), `svgDataUrl(svg)`, `designMoves`.

livedocuments' `packages/document/src/page-designs/index.ts` re-exports the catalogue, tuning and render modules and
the draw kit's types, so `@livedocuments/document`'s surface is unchanged.

## Tests

- `catalogue.test.ts`: every design draws at three page sizes, light and dark, in budget; ids, families and styles.
- `tuning.test.ts`: the lenient read, compaction and defaults.
- `image.test.ts`: each motion kind's SMIL, still and moving documents for the whole catalogue (no script, no style
  element), speed, and the `data:` address read back.

livedocuments' tests of what it keeps (palette, resolution, guard, backdrops, exports, Side Rail inside the margin)
stay in its package and import the shared modules.

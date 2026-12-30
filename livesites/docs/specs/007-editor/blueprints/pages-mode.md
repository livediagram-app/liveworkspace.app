# Pages blueprint

Derived from [Pages](../pages-mode.md). Implementation detail only; the spec owns
every site decision.

## Domain and naming

| Term                        | Identifier                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                           |
| --------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Page                        | `Page` (`{ id, orientation, size?, fit?, rowAt?, background?, name?, kind?, locked?, startedBlank? }`), `packages/design/src/page.ts`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                |
| Fit to Content sides        | `PageSides` (`{ width, height }`), `parsePageSides`, `clampPageSide`, `FIT_PAGE_MIN_SIDE`, `FIT_PAGE_MAX_SIDE`, `../packages/model-core/src/page-fit.ts`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                             |
| Row anchor                  | `RowAt` (`{ x, y }`), `parseRowAt` (`page-fit.ts`); `rowAnchorOf(pages)`, `withOneRowAnchor` and `withRowAnchorKept` (private), `page.ts`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                            |
| Page kind                   | `PageKind` (`'wireframe'`); `pageKindOf(page)` (absent, or a kind livesites does not have, a stored logo, photo or model page among them, reads `null`: a blank page), `tabPageKind(pages)` (the first page's, `null` for a blank one), `lastPageOfTabKind(pages)` (what the + adds another of), `newWireframePage(...)` ([Wireframe pages](../wireframe-pages.md))                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                  |
| The first page's choice     | `offersPageKindChoice(pages, pageId, contentCount)`, `withPageKindChosen(tab, pageId, kind, device?)`, `packages/design/src/page-units.ts`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                           |
| Units of the row            | `PageUnit` (`{ pageIds }`, one page each), `pageUnits`, `withUnitMoved` (`page-units.ts`)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                            |
| A page laid out             | `LaidOutPage` (`Page & { index, rect: PageRect }`)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                   |
| Page size                   | `PageSizeId` (`'a4' \| 'device' \| 'fit'`), `PAGE_SIZES` (`deviceOnly` on `device`, `fitOnly` on `fit`), `PAGE_SIZE_IDS`, `pageSizesFor(kind)`, `pageSizeChoices(page)`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                              |
| Orientation                 | `PageOrientation`, `PAGE_ORIENTATIONS`; `pageHasOrientation(page)`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                   |
| Page background             | `PageBackground` (`{ fill?: PageFill; pattern?: PagePattern }`)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                      |
| Fill                        | `PageFill` (`{ kind: 'solid'; color }` \| `{ kind: 'gradient'; from; to; angle }` \| `PageImageFill`)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                |
| Picture fill                | `PageImageFill` (`{ kind: 'image'; imageId; tone?; overlay?: PageImageOverlay; position?: PageImagePosition; credit?: ImageCredit; preview? }`), `PageImageOverlay` (`{ kind: PageImageOverlayKind; strength; color? }`), `PageImageOverlayKind` (`'light' \| 'dark' \| 'tint' \| 'fade'`), `PageImagePosition` (`'top' \| 'bottom'`, absent is centre), `isPageImageId`, `parsePageImageFill`, `samePageImage`, `pageImageTone`, `pageImageOverlayColor`, `mixHex`, `defaultPageImageOverlay`, `pageImageIds`, `withPageImageIds`, `packages/design/src/page-image.ts`                                                                                                                                                                                                                                                                                                              |
| Picture blur                | `blur` on `PageImageFill`; `PAGE_IMAGE_BLUR_MAX`, `parsePageImageBlur`, `pageImageBlurSigma` (`../packages/page-background/src/image-blur.ts`, re-exported by `page-image.ts`); the copy's plan and box blur (`blurCopyPlan`, `boxBlurRgba`, same file; `paintBlurredCopy` in `image-blur-paint.ts` beside it, so the API Workers reading the rules name no canvas type; `makeBlurCopy`, `serveBlurCopies` in `image-blur-worker.ts`); `acquireBlurredImage`, `clearBlurCache`, `BLUR_CACHE_SIZE` (`../packages/workbench/src/lib/page-image-blur.ts`, its worker bound as `blurWorker` in `apps/live/lib/workbench-bindings.ts`, entry `apps/live/lib/page-image-blur.worker.ts`); `useBlurredPageImage`, `BLUR_SETTLE_MS` (`../packages/workbench/src/hooks/canvas/useBlurredPageImage.ts`); the export's `feGaussianBlur` in `pageImageSvg` (`packages/design/src/page-frame.ts`) |
| Pattern                     | `PagePattern` (`'dots' \| 'grid' \| 'lines'`), `PAGE_PATTERNS`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                       |
| The tab's pages             | `pagesOf(tab)` (never empty), `layOutPages(pages)`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                   |
| A page's measures           | `pageDimensions`, `pageSizeLabel`, `pageLabel(page, index, count)`, `pageMargin`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                     |
| Pure page edits             | `PageEdit`, `PageEditRefusal`, `pagesSharing`, `pageLockRefuses`, `pageLockSet`, `pageRenamed`, `pageTurned`, `pageResized`, `pageBackgroundSet`, `pageBackgroundStored`, `pageAdded`, `pageDuplicated`, `pageRemoved`, `pageMovedTo`, `pageLaidOut`, `packages/design/src/pages-edits.ts` (shared with the agents' page changes)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                    |
| Background edit             | `sameFill`, `withBackgroundPatch`, `PAGE_GRADIENT_ANGLE`, `packages/design/src/page-paint.ts` (re-exported by `apps/live/lib/page-paint.ts`)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                         |
| The page an element is on   | `pageIdAt`, `pageIdOf`, `crossesPages` (`../packages/element-model/src/page-of.ts`)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                  |
| Page edit carrying content  | `withPages(tab, next)`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                               |
| What is on a page           | `elementAnchorPoint`, `elementIdsOnPage`, `packages/design/src/page-content.ts`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                      |
| Duplicate / replace content | `withDuplicatedPage`, `withPageContentReplaced`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                      |
| Page surface                | `pageFillTone`, `pageSurface`, `pageIsDark`, `elementPageSurfaces`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                   |
| Re-inking                   | `pageInkFor(tab, pageId, background, memory?)` / `withPageInkFor`, `pagesInkFor(tab, inks, memory?)`, `PageInk` (`page-ink.ts`), `inkToward`, `worstContrast`, `mixHex` (`page-ink-contrast.ts`), `pageGroundUnder`, `gradientPosition` (`page-ink-ground.ts`), `inkKindOf`, `INK_ROLE_CONTRAST` (`page-ink-rules.ts`); `InkMemory`, `InkRecall`; `legibleOn(color, tone)` (other callers' single-tone helper)                                                                                                                                                                                                                                                                                                                                                                                                                                                                       |
| Chart ink (render time)     | `chartMarkInk(color, ground)`, `chartTextInk(color, ground)`, `chartPageGrounds(elements, pages, layers?)`, `isPaletteChart` (`chart-ink.ts`); `chartFrame(el, palette, ground?)`, `sankeyFrame(el, palette, ground?)`; `BoxedExportOptions.chartGrounds`; canvas `ChartGroundsProvider` / `useChartGround` (`CanvasSurfaceContext.tsx`, provided by `PageClip`); `exportChartInk(tab, page)` (`apps/live/lib/export-chart-ink.ts`)                                                                                                                                                                                                                                                                                                                                                                                                                                                  |
| Re-fit                      | `withContentFittedToPage(tab, ids, pageId, { centre?, keepSize? })`; `labelTextScale`, `withPickedTextSize` (`packages/design/src/label-text-scale.ts`)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                              |
| Snap boxes                  | `pageSnapBoxes(pages)` (ids `page-snap:<id>`, `page-margin:<id>`)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                    |
| Into pages                  | `contentClusters`, `pageAround(box, id)`, `withContentOnAPage(tab)`, `withPageSplit(tab, pageId)`, `packages/design/src/paginate.ts`; `PageEdits.splitPage`; `SplitPagesIcon` (`../packages/ui/src/icons/actions.tsx`)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                               |
| Page layout                 | `PageLayoutId` (`WireframeLayoutId`, `page-layouts.ts`); `layoutCatalogueFor(kind, deviceClass?)`, `pageLayoutById` (`layout-catalogue.ts`), all `packages/templates/src/`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                           |
| Carried content             | `carryPageContent(previous, placed)`, `warmLayoutPlaceholders()`, `packages/templates/src/page-layout-carry.ts`; roles `title`, `large`, `body`, `figure`; the page's elements `elementsOnPage` (`packages/design/src/page-content.ts`)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                              |
| Layout kit                  | `kit(box)`, `Kit`, `heading`, `LayoutBox`, `page-layout-kit.ts`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                      |
| A layout for a page         | `buildPageLayout(layout, page)`; with the page's content carried in, `buildPageLayoutOver(layout, page, previous)`, `packages/templates/src/page-layout-build.ts`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                    |
| Page export                 | `pageExportFrame`, `PageExportFrame`, `EXPORT_PAPER` (`apps/live/lib/export-page.ts`); `ImageExportOpts.page`; `exportPagesAsPdf`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                    |
| Export pages                | `PageScope`, `PageExportFormat`, `DEFAULT_PAGE_SCOPE`, `exportPages`, `exportPageLabel`, `zipEntryName`, `sanitizeFilename` (`apps/live/lib/export-pages.ts`); `writeZip` (`../packages/workbench/src/lib/zip-writer.ts`), on `crc32` (`../packages/workbench/src/lib/crc32.ts`)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                     |
| Export page row             | `ExportPagePicker` (scope + page); `ImageExportPanel` `pagePicker`; `PAGES_FORMATS`, `PAGES_CARD_COPY` (`ExportTabDialog.tsx`)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                       |
| Animated background export  | `motionParts`, `MotionNode`, `MotionBox`, `MotionWave`, `MotionGroup`, `MotionGrid`, `MotionFill`, `MotionAnim`, `wavePath`, `waveLine` (`../packages/page-background/src/motion-parts.ts`, the binding of `../packages/page-background/src/motion-parts.ts`; the fourth carousel page's motions in `motion-parts-page-four.ts` beside it); `openingPhase`, `openingPose`, `poseAt`, `cubicBezier`, `ANIM_ORIGIN`, `animOrigin` (`../packages/page-background/src/motion-frame.ts`); `paintMotionFrame`, `MotionFrameCache`, `motionFrameHref`, `blurredDisc`, `rgba` (`page-motion-canvas.ts`); `pageGradientLine`, `pageExportFrame`'s `overFill`                                                                                                                                                                                                                                  |

"Page" in code and specs; "sheet" only for the drawn view of one. "Layout" is what goes onto one
page; "template" stays the whole-tab starting point.

## Constants and configuration

| Constant                                                          | Value                                                              | Where / provenance                                                                                                                       |
| ----------------------------------------------------------------- | ------------------------------------------------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------- |
| `A4_SHORT_SIDE`, `A4_LONG_SIDE`                                   | 794, 1123                                                          | `page.ts`; A4 at 96 px per inch                                                                                                          |
| `PAGE_SIZES`                                                      | spec "Sizes" table                                                 | `page.ts`                                                                                                                                |
| `PAGE_GAP`                                                        | 96 px                                                              | Editor modes "The pages"                                                                                                                 |
| `MAX_PAGES`                                                       | 600                                                                | Spec "Page actions", bulk-create.md                                                                                                      |
| `PAGINATE_MAX_PAGES`                                              | 20 pages per Split Into Pages                                      | `paginate.ts`; spec "Into pages"                                                                                                         |
| `FIT_PAGE_MIN_SIDE`                                               | 200 px                                                             | `page-fit.ts`; spec "Sizes"                                                                                                              |
| `FIT_PAGE_MAX_SIDE`                                               | 19200 px (14400 pt, a PDF's largest page, at 0.75 pt per px)       | `page-fit.ts`; spec "Sizes"                                                                                                              |
| `PAGE_NAME_MAX`                                                   | 60                                                                 | D23                                                                                                                                      |
| `PAGE_MARGIN_FRACTION`                                            | 0.07                                                               | Spec "Layouts", "Snapping"                                                                                                               |
| `PAGE_GRADIENT_ANGLE`                                             | 160 (CSS degrees)                                                  | `packages/design/src/page-paint.ts`; spec "Backgrounds"                                                                                  |
| `PAGE_PATTERN_PITCH`                                              | 24 px                                                              | Spec "Backgrounds"                                                                                                                       |
| Pattern ink                                                       | `rgb(15 23 42 / 0.1)` light, `rgb(255 255 255 / 0.14)` dark        | `pagePatternInk`; D24                                                                                                                    |
| Theme tints / shades                                              | wash 0.93, tint 0.8, deep 0.6, glow 0.85 / 0.7, dusk 0.65 / 0.4    | spec "From the theme" (wash, tint, deep); D25 (glow, dusk)                                                                               |
| Default gradient angle on read                                    | 180                                                                | `parseFill`; D31                                                                                                                         |
| `PAGE_INK_FLOOR`                                                  | 3 (contrast)                                                       | `legibleOn` default floor; WCAG 1.4.3 large text (re-inked text uses `PAGE_INK_CONTRAST`)                                                |
| `PAGE_INK_CONTRAST`                                               | 4.5 (contrast)                                                     | Text under it is re-inked; WCAG 1.4.3 AA                                                                                                 |
| `PAGE_INK_TARGET`                                                 | 7 (contrast)                                                       | Re-inked text reaches it; WCAG 1.4.6 AAA; safe range 4.5 to 10; spec "Re-inking"                                                         |
| `PAGE_LINE_CONTRAST`                                              | 3 (contrast)                                                       | Lines, glyphs, marks: floor and target; WCAG 1.4.11                                                                                      |
| `PAGE_CARD_FLOOR`, `PAGE_CARD_TARGET`                             | 1.25, 1.4 (contrast); safe 1.1 to 1.5                              | Spec "Re-inking" Cards; D83                                                                                                              |
| `CHART_MARK_CONTRAST`, `CHART_TEXT_CONTRAST`, `CHART_TEXT_TARGET` | 3, 4.5, 7 (contrast)                                               | `chart-ink.ts`: series floor and target (WCAG 1.4.11); a chart's text floor (AA) and target (AAA); spec "Charts adapt as they are drawn" |
| `CHART_INK_MEMORY`                                                | 512 adapted colours; safe 64 to 4096                               | `chart-ink.ts`: the render-time cache, cleared when full                                                                                 |
| `GRADIENT_SAMPLES`                                                | 5 points across the element                                        | `@liveworkspace/element-model/page-ink-ground`; D84                                                                                      |
| `INK_SEARCH_STEPS`, `INK_REFINE_STEPS`                            | 20 steps of 0.05, then 8 halvings                                  | `page-ink-contrast.ts`: the least change to within 0.0002                                                                                |
| `PAPER_TONE`                                                      | `#ffffff`                                                          | Spec "Re-inking": the paper as printed                                                                                                   |
| `WIDE_RATIO`                                                      | 1.15                                                               | `page-layout-kit.ts`; spec "Layouts" tall / wide                                                                                         |
| `LARGE_PX`, `FIGURE_MAX_CHARS`, `ROW_TOLERANCE`                   | 32 px (the large size), 12 chars, 4 px                             | `page-layout-carry.ts`; spec "Content carries over", D86                                                                                 |
| `MIN_SHRINK`, `GLYPH_WIDTH`, `BOLD_GLYPH_WIDTH`, `LINE_HEIGHT`    | 0.4, 0.55, 0.6, 1.25                                               | `page-layout-carry.ts`; spec "Words fit their new place", D86                                                                            |
| `REFERENCE_BOXES`, `SCREEN_BOXES`, `WATCH_BOXES`                  | 760 x 1075 and 1700 x 956 px; those and 361 x 760 px; 174 x 214 px | `page-layout-carry.ts`: the boxes the wireframe layouts' placeholders are gathered from (a watch's in `WATCH_BOXES`), D86                |
| `TITLE_FILL`, `GLYPH_WIDTH`                                       | 0.72, 0.6                                                          | `page-layout-kit.ts`; D26                                                                                                                |
| `PAGINATE_CLUSTER_GAP`                                            | 120 px                                                             | `paginate.ts`; spec "Into pages"                                                                                                         |
| `LANDSCAPE_RATIO`                                                 | 1.1                                                                | `paginate.ts`; spec "Into pages"                                                                                                         |
| `EXPORT_PAPER`                                                    | `#ffffff`                                                          | `export-page.ts`; spec "Export"                                                                                                          |
| `PAGE_IMAGE_OVERLAY_MAX`                                          | 0.9                                                                | `page-image.ts`; spec "Image backgrounds" (Strength 0% to 90%)                                                                           |
| `PAGE_IMAGE_BLUR_MAX`                                             | 0.04                                                               | `image-blur.ts`; spec "Image backgrounds" (Blur: 4% of the shorter side)                                                                 |
| `PAGE_IMAGE_DEFAULT_STRENGTH`                                     | 0.6                                                                | `page-image.ts`; spec "A picture is readable by default"                                                                                 |
| `PAGE_IMAGE_LIGHT`, `PAGE_IMAGE_DARK`                             | `#ffffff`, `#0f172a`                                               | `page-image.ts`; the Light and Dark washes                                                                                               |
| `PAGE_IMAGE_UNKNOWN_TONE`                                         | `#808080`                                                          | `page-image.ts`; a picture whose tone was not sampled                                                                                    |
| `PT_PER_PX`                                                       | 0.75                                                               | `@liveworkspace/vector-export/pdf-page-size`; spec "Export"                                                                              |

## Data and persistence

- `Tab.pages?: Page[]`, in row order, stored with the tab (synced and saved as any tab
  field). Absent: one page in the legacy `pageOrientation` (Editor modes "The pages"), its kind
  unchosen.
- **Parsing** (`parsePage`, `parseFill`, `parseBackground`, private to `page.ts`):
  - no string `id` or no valid `orientation`: the page is skipped;
  - `size` kept when a `PageSizeId` other than `'a4'` (A4 is stored as absent); `'fit'` only on a
    page with valid `fit` sides (`parsePageSides`: both finite and positive, rounded,
    clamped to `FIT_PAGE_MIN_SIDE`..`FIT_PAGE_MAX_SIDE`), else read as A4 with no `fit`;
  - `rowAt` kept when both `x` and `y` are finite (rounded); `withOneRowAnchor` keeps it on the
    first page carrying it and drops it from any other;
  - a fill kept when `solid` with a 3- or 6-digit hex `color`, or `gradient` with hex `from` / `to`;
    a gradient's `angle` defaults to 180 when not a finite number and is normalised to 0..359;
  - an `image` fill kept by `parsePageImageFill` when `isPageImageId(imageId)` (a gallery id
    `/^[A-Za-z0-9_-]{1,128}$/`, or a `data:image/(png|jpeg|gif|webp);base64,` URI); `tone` kept when
    a 6-digit hex; `overlay` kept when its kind is one of `PAGE_IMAGE_OVERLAY_KINDS` with a finite
    `strength` (clamped to 0..`PAGE_IMAGE_OVERLAY_MAX`, rounded to 0.01) and, for `tint`, a 6-digit
    hex `color`; `position` kept when `top` or `bottom`; `credit` kept when `isImageCredit`;
    `preview` never kept;
  - `pattern` kept when one of `PAGE_PATTERNS`; a background with neither fill nor pattern is
    dropped;
  - `name` trimmed and cut to `PAGE_NAME_MAX`; empty is dropped;
  - `kind: 'wireframe'` as its spec says; anything else (a stored `logo`, `photo`, `model`, `infographic`, `slide`
    or `article` page included): no kind (a blank page), its size kept
    only when it is `a4` or a valid `fit`;
  - a stored `logo` or `photo` size is read as A4;
  - `locked` and `startedBlank` kept only when `true`;
  - a repeat of an id already read is skipped; at most `MAX_PAGES` are read.
- Layout: `layOutPages` centres the first page on `rowAnchorOf(pages)` (the origin when
  no page carries `rowAt`); `pageDimensions` reads `fit` for a `'fit'` page.
  `withPages(tab, next)` hands the current anchor to `next[0]` when no page of `next`
  carries one (`withRowAnchorKept`), so deleting the carrier keeps the row in place.
- No migration: every new field is optional and absent on old data; old pages parse unchanged (as
  blank pages, their row on the origin).

## Behaviour and state

### Re-fit (`withContentFittedToPage`)

Bounds of the given ids (boxes, free arrow ends). `s = min(1, roomW / w, roomH / h)` against the
margin box. Scaled (`s < 1`) or `centre`: the content's centre goes to the page's centre; else it
keeps its place. Then nudged so its scaled half-extents sit inside the margin box (centred when it
cannot). Boxes map position and size; text elements and shapes also multiply `textScale` by `s`; free arrow
ends map; pinned ends follow. Returns the same tab when nothing moves.

Every label renderer reads the scale through `labelTextScale(el)` (`packages/design/src/label-text-scale.ts`):
`textScale ?? 1` on a text or a shape, 1 on anything else. It multiplies the label's fixed px (a preset
or an exact px) and every rich-text run's px; `textSize: 'scale'` already follows the box and ignores
it. Readers: a shape's inline
icon (`inlineIconMetrics(element, label, textSize)` reads it off the element, so the glyph shrinks with
the words), the export's label and icon caption (`svg-render-describe.ts`) and inline icon, and the lint's label measure. The layout
thumbnails draw no shape labels, so they need nothing. A picked Text Size drops it
(`withPickedTextSize(el, size)` in the same module), and an agent's `text` field clears it the same way. A re-fit never takes it under
`TEXT_SCALE_MIN`, and `dropMalformedStyles` drops a `textScale` that is not a number.

### Carried content (`carryPageContent`)

`carryPageContent(previous, placed)` returns `placed` (same ids and order, so pinned arrows hold)
with content copied in; geometry and look are always the placed element's.

- Placeholders: built once (`placeholders()`, memoised in the module; warmed by
  `warmLayoutPlaceholders` through `prefetchWhenIdle` when a `LayoutGallery` mounts) from every
  `WIREFRAME_LAYOUTS` entry, a watch's (`wf-watch`) in each `WATCH_BOXES` box and every other in each
  `SCREEN_BOXES` box: every text label (trimmed) and every shape's `contentKey` (`[shape, SHAPE_CONTENT fields]`
  as JSON).
- Words: `previous` texts whose trimmed label is not a placeholder, and every `placed` text, sort
  into roles (`byRole`): `figure` when `isFigure(label)` (at most `FIGURE_MAX_CHARS`, a digit, no run
  of three letters); else `title` for the page's most prominent word text (largest `typePx` =
  `LABEL_FONT_PX[textSize] x textScale`, topmost on a tie; decided over all of the page's texts, so a
  placeholder title keeps the role) when at least `LARGE_PX`; else `large` when at least `LARGE_PX`;
  else `body`. Each role pairs in reading order (`readingOrder`: top, then left within
  `ROW_TOLERANCE`). Leftovers walk `ROLE_FALLBACK` (`title` to large, body; `large` to body, title;
  `body` to large, title; `figure` none), taking the next free slot.
- `withWords(slot, from)`: the slot with `from.label`, and `from.richText` (or none); `textScale`
  multiplied by `fitShrink`: 1 when the estimated wrapped height fits (`lines x px x LINE_HEIGHT`,
  a line's glyphs at `GLYPH_WIDTH` or `BOLD_GLYPH_WIDTH` of px), else the largest factor in
  [`MIN_SHRINK`, 1] that fits (12 bisection steps), rounded to 0.01.
- Pictures: `previous` images with an `imageId`, largest area first, into `placed` images largest
  first: `IMAGE_CONTENT` (`imageId`, `naturalWidth`, `naturalHeight`, `credit`, `alt`) and
  `objectFit: 'cover'`.
- Shapes: `previous` shapes with content (`hasContent`: a non-blank string or any value in
  `SHAPE_CONTENT`) and a non-placeholder `contentKey`, in reading order, each into the next free
  `placed` shape of the same `shape` kind: its `SHAPE_CONTENT` fields.
- Everything else (arrows, unmatched elements, other types) is not carried.

### Into pages (`withContentOnAPage`, `withPageSplit`)

- `pageAround(box, id)`: a blank page (no `kind`), landscape when wider than
  `LANDSCAPE_RATIO` x its height; A4 (no `size`) when the box fits A4's margin box that way round;
  else `size: 'fit'` with `fit` = the box plus `m` all round, where `m` starts at
  `ceil(min side x 0.07)` and grows to the page's own `pageMargin` until it holds (or a side reaches
  `FIT_PAGE_MAX_SIDE`, where the content runs off, unscaled). Never sets `rowAt`.
- `withContentOnAPage(tab)` (entering the mode): no elements: null. The content box is the union of
  every element's bounds (an arrow by its resolved ends).
  - No `pages` stored: null when the box lies inside the first page (1 px slack); else one page
    `pageAround(box)` with `rowAt` the box's centre (rounded). Elements are returned as they are
    (same array); `pageOrientation` dropped.
  - `pages` stored: null when any page has been made something of (`locked`, a `kind`,
    a `name` or a `background`), or any element's anchor point
    (`elementAnchorPoint` over `elementIndexFor`, linear) is on a page; else the stored pages are
    replaced by that one page.
- `withPageSplit(tab, pageId)` (Split Into Pages): null unless the page exists, is `'fit'` and
  unlocked, and its content (`elementIdsOnPage`) makes 2 or more clusters. Room =
  `min(MAX_PAGES - (pages - 1), PAGINATE_MAX_PAGES)`, null under 2; clusters past the
  room merge into the last. Each cluster gets `pageAround(its box, nextPageId)` with the
  split page's `background` and its `name` (the first as is, the rest `"<name> <n>"`, the name cut to
  `PAGE_NAME_MAX - 4` first); the new pages replace the
  page in the row through `withPages` (the split page's content stays put, later pages
  move with theirs, the anchor is kept), then each cluster goes onto its page with
  `withContentFittedToPage(..., { centre: true, keepSize: true })`: moved, never scaled.
- `contentClusters`: union-find over pinned arrow ends and pairs of bounds within the gap (edge to
  edge, O(n²) on the split page's content, run once per press); reading order by rows
  (`top < row's first bottom`) then x.

### Surfaces and ink

- `elementPageSurfaces(elements, pages)`: an element's page by its anchor point; only pages with a
  fill are entered.
- Re-inking (`pageInkFor`, spec "Re-inking"; `pagesInkFor` for several pages, which lays out the
  pages, indexes the elements and sorts them onto their pages once, then inks each page in `inks`
  order with one memory, pruned once at the end): the page's elements in paint
  order (`layerBands(..., { includeHidden: true })`), anchors precomputed over `elementIndexFor`.
  Each element's ground is the topmost earlier **cover** whose box holds its anchor, else
  `pageGroundUnder(background, page.rect, box)`; a cover of unknown tone (`null`) leaves the
  element alone. `inkKindOf(el)`:
  - `ink` (text, arrows, open paths and sketches, line-art icons, actor, progress, rail, rating,
    process, charts): `strokeColor` as `line` (an arrow's as `text` when labelled with no `textColor`;
    not a chart's), `arrowheadColor` as `line`, `textColor` as `text` (a text element always,
    others when labelled), all against the ground's `tones`.
  - `box` (`BOX_KINDS` shapes, stat rows, closed paths and sketches, annotations): no drawn fill
    (`boxFill` null) is an outline: `strokeColor` as `line`, label as `text`. A fill of its own is a
    `card` when labelled or holding a later element's anchor (`holdsAny`), else a `mark`; a card is
    measured against the ground's `mean`, a mark against its `tones`; a border (`boxBorder`: not
    `strokeWidth: 'none'`, own or default stroke) at its floor keeps the fill (`restore`: the
    recalled author fill back). A stat row's `strokeColor` (figures) and `textColor` (captions)
    are `text` on its fill. Otherwise the label is `text` against `labelFill` (the fill as
    re-inked); the box becomes a cover in that fill.
  - `table`: `strokeColor` `line` on the ground; `textColor` on its own fill else the ground;
    `headerTextColor` on `headerFill` else that; a filled table is a cover.
  - `keep`: sticky and link card (a cover in their fill), image, video and every other shape kind
    (a `null` cover), Technology icons and emoji (no cover).
- A field (`field`): only a `#rrggbb` (`isOpaqueHex`) is read. Its base is the recalled `from` when
  the recall's `to` equals it, else itself; `inkToward(base, tones, floor, target)` from
  `INK_ROLE_CONTRAST[role]`; the result `=== base` drops the recall, else records
  `{ from: base, to: next }`. The memory drops ids not on the tab (`pruned`).
- No colour of its own (`UNSET`, the empty string, as a recall's `from`): judged (`onCard`) on a
  cover whose `canvasSurface` differs from the page's (`fresh` is the card surface's default), and
  straight on a page with a fill whose ground tones are not all `PAPER_TONE` (`fresh` is the
  page's own default, `drawn` too); on the plain paper, a white fill and a cover of the page's own
  lightness it is not judged. It covers a text element's or label's `textColor`
  (`defaultTextColor`), an ink kind's and an unfilled box's `strokeColor` (`defaultStrokeColor`),
  an unfilled box's label, an arrow's `strokeColor` (`defaultArrowStrokeColor`, read only when a
  hex), and the label of a box with a fill of its own; never with a `penColour` /
  `penTextColour`. The page's ink (`drawn`) at its floor stays unset; else `inkToward(fresh)` is
  written. A patch value of `undefined` deletes the field (back to unset).
- `inkToward`: unchanged at or over `floor`; else, toward white (`tint`) and toward black
  (`shade`), the least amount whose `worstContrast` reaches `max(floor, target)` (20 even steps,
  then 8 halvings in the first passing step); the smaller amount wins (a tie goes lighter); when
  neither reaches it and `target` is over `floor`, the same search for `floor`; when neither
  reaches that, the end with the higher worst contrast.
- `pageGroundUnder`: paper `PAPER_TONE`; solid and image `pageFillTone`; a gradient's box corners
  placed by `gradientPosition` (CSS angle: direction `(sin a, -cos a)`, line length
  `|w sin a| + |h cos a|`, clamped 0 to 1), `GRADIENT_SAMPLES` `mixHex` tones across `[lo, hi]`
  (deduplicated) and the mean at `(lo + hi) / 2`. An image fill's tone comes from
  `pageImageTone` through `pageFillTone`: the image background work owns that estimate.
- `legibleOn(color, tone, floor)` stays for single-tone callers (image
  placeholders): tints or shades in steps of 0.1 from 0.2 until `PAGE_INK_CONTRAST`.

### Locking a page

- Data: `Page.locked?: true` (`packages/design/src/page.ts`), parsed for every
  kind; `withDuplicatedPage` drops it from a copy.
- `packages/design/src/page-lock.ts`: `elementsOnLockedPages(elements, laidOutPages)` (centre by
  `elementBounds`, arrows resolved) and `guardLockedPages(prev, next, prevPages, nextPages)`:
  while the pages' layout and locks are unchanged, an element held by a locked page whose place
  (bounds and rotation) changed gets its previous `x`/`y`/`width`/`height`/`rotation` back (look
  fields pass), a new element landing on one is left out, and an existing one moved onto one is put
  back; deletions pass; `blocked` reports it.

### Kinds, adding, getting around

- **One kind a tab**: `tabPageKind(pages)` (`packages/design/src/page.ts`) = `pageKindOf(pages[0])`,
  `null` for a blank first page (or no pages); `pageAdded` refuses `kind_not_offered` when the tab has a
  page and `kind !== tabPageKind(pages)`, before the room check; `pageAddedLike` refuses it when the
  source's kind is not the tab's. `pageDuplicated` copies a page's own kind, so it passes. The first
  page's choice is the only change of kind (`withPageKindChosen`, one unchosen empty page).

### Copying a background

- `backgroundPatchFor(target, background)`: `{ fill, pattern }` (absent ones clear the target's), for any target.
- `pageBackgroundSpread(tab, pageId, memory?)`: targets = pages of `pageKindOf(source)` outside
  `pagesSharing(source)`; none → `no_other_pages`. Each target through `pageBackgroundStored`
  with the patch; a refusal (a lock) counts `skipped`, the rest `applied`; then every page to
  re-ink through one `pagesInkFor`, threading the ink memory.
- `pageBackgroundCopied(tab, from, to, memory?)`: unknown → `unknown_page`; a page sharing the
  source → no edit; `pageLockRefuses(to)` → `locked`; else `pageBackgroundSet`.

### Export

- A picture fill's `backgroundSvg` is `pageImageSvg(fill, rect, href, id)`: the raw tone rect, the
  `<image preserveAspectRatio="xMid{YMin|YMid|YMax} slice">` when `href` (an inline URI, or
  `imageHref(imageId)`: `renderTabToSvg` / `renderTabToCanvas` pass `opts.images?.get(id)?.href`),
  then the overlay (a `fill-opacity` rect, or a `<linearGradient id="<id>-fade">` rect for Fade).
  The Map passes no `imageHref`: tone and overlay only. The Contents thumbnails pass their
  `useImageSources` URLs ("Pictures" under Contents). `loadTabImages` loads the
  pages' pictures (`pageImageIds(tab.pages)`) with the elements' images, each once.

`ImageExportOpts.page` makes `renderTabToCanvas` / `renderTabToSvg` use `pageExportFrame(page)`:
bounds = the page rect, no padding, no tab backdrop or pattern; background =
`backgroundSvg` (rect fill or `<linearGradient>` along the CSS gradient line, then a `<pattern>`
anchored at the page's corner); surface = `pageSurface(page) ?? 'light'`; elements filtered to
those whose bounds meet the page (arrows kept). The canvas rasterises `backgroundSvg` first.

A page whose fill is a gradient with a `motion` exports its opening frame:

- `motionParts(motion, { w, h }, motionPaint(fill))` (`../packages/page-background/src/motion-parts.ts`, one copy for every product in
  `../packages/page-background/src/motion-parts.ts`) lists
  every part as data: `MotionBox` (`left`, `top`, `width`, `height`, `round?`, `fill: MotionFill`,
  `halo?`, `anim?`), `MotionWave` (`stroke?`: a thread, its `waveLine` stroked rather than filled;
  `periods` even so the line meets itself at the loop), `MotionGroup` (`anim?`, `mask?:
'from-below'`; an `orbit` group turns about the page's centre) and `MotionGrid`; `MotionAnim` is
  `{ name: MotionAnimName, d, dl?, x?, y?, r?, rest? }` (`r` in degrees, `--pm-r`), one name per
  `pm-<name>` keyframes. The fourth page's loops (`warp`, `orbit`, `blip`,
  `bars`, `tumble`) carry their resting transform in their class, so `animation: none` under
  reduced motion leaves each part posed. Warp, Orbits, Radar, Equaliser, Confetti and Threads live
  in `motion-parts-page-four.ts` (Flow to Clouds in `motion-parts-first-pages.ts`); a Radar blip's `dl` is `-RADAR_TURN x (1 - angle / 360)`, so
  it is lit as the sweep's edge reaches its angle at any speed. Nothing else defines a part.
- `openingPose(anim)` (`../packages/page-background/src/motion-frame.ts`): `openingPhase` = `(-dl / d)` modulo 1 (the speed
  divides both, so it cancels), `reversed` on an odd loop (`sweep` alternates); `poseAt(anim, p)`
  restates each keyframes as tracks eased per step (`ease-in-out` = `cubicBezier(0.42, 0, 0.58, 1)`,
  `spread` = `cubicBezier(0.2, 0.6, 0.4, 1)`, the rest linear) into `MotionPose { tx, ty, scale, sx,
sy, rotate, opacity }` (`warp` eased `cubicBezier(0.42, 0, 1, 1)`, `blip` `cubicBezier(0, 0, 0.58, 1)`), turned
  and scaled about `animOrigin(anim)`: the centre, or `ANIM_ORIGIN`'s `warp` `[0, 0.5]` and `bars`
  `[0.5, 1]`, which a test holds to the stylesheet's `transform-origin`.
- `paintMotionFrame(ctx, motion, fill, rect, cache?)` (`page-motion-canvas.ts`): clipped to
  `rect`, alpha x `paint.strength`; a box is translated to its centre plus the pose, turned, scaled
  and faded, then its fill drawn (`glow` / `fade`: an elliptical radial gradient reaching its sides;
  `bokeh`: reaching its farthest corner; `lines`: 2px bands every `gap` at 45 degrees; `beam`; `mesh`:
  its spots painted bottom layer first; `rays`: 5 of every 12 degrees from straight up; `ring`: a
  stroke inside the box; `streak`: clear tail to full head; `sweep`: `createConicGradient` from
  straight up, clear to three quarters, full at the edge; `bar`: `from` at 15% at its foot to `to`
  at its top). A `halo` is the disc of radius plus spread under a Gaussian of half the
  blur, `blurredDisc` sampled into 12 stops. A masked group and the grid paint into a layer at the
  context's scale and keep it `destination-in` their mask. The grid projects its lines through
  `rotateX(62deg)` and a perspective of 0.6 x the page's height from the middle of its band.
- `renderTabToCanvas` paints it after `backgroundSvg` (over the pattern, as on screen), at the
  page rect's offset from the frame, passing `opts.motionFrames`. `exportPagesAsPdf` and
  `exportPages` create one `MotionFrameCache` per export when none is given; it keeps the
  last `FRAMES_KEPT` (2) painted frames, keyed by motion, stops, size and scale.
- `renderTabToSvg` passes `pageExportFrame`'s `overFill` an `<image preserveAspectRatio="none">`
  of `motionFrameHref(fill, width, height)`: the gradient along `pageGradientLine` with the frame
  painted over it, a JPEG at `FRAME_JPEG_QUALITY` (0.9), the last `FRAME_CACHE_SIZE` (8) kept;
  `overFill` sits after the fill and before the pattern: the picture is opaque, so over the pattern it would hide
  it (the PNG and PDF, which paint the motion alone, paint it over the pattern). Without a canvas (a test run) it is
  undefined and the gradient stands alone.
  `exportPagesAsPdf` renders each page and writes one PDF page per image with a MediaBox of the page
  size x `PT_PER_PX`. The dialog's `pages` prop (Pages mode, tab scope) selects the page row.

The dialog offers `PAGES_FORMATS` (pdf, png, svg, file) with `PAGES_CARD_COPY` for the page formats. Each image format holds its own `PageScope` (state `scopes`, unset =
`DEFAULT_PAGE_SCOPE`: pdf `all`, png and svg `one`). `exportPages({ tab, pages, page, scope,
format, opts })`:

- pdf: `exportPagesAsPdf(tab, scope === 'all' ? pages : [page], opts)`.
- png / svg, one: `exportTabAsPng` / `exportTabAsSvg` with `{ ...opts, page }`.
- png / svg, all: each page rendered in turn, then `writeZip` (stored, no compression, UTF-8
  names, DOS date and time of now) of `zipEntryName(page, count, ext)` =
  `NN <sanitizeFilename(exportPageLabel(page, count))>.<ext>`; returns `ext: 'zip'`.

The download is `<baseName>.<ext>`, with ` - <page label>` for one page. `ExportPagePicker`
renders the **All pages** / **One page** `SegmentSlider` group, the page `Select` (more than one
page; "Page to export", or "Page to preview" with `Preview: ` options under All pages) and the
outcome line.

The Import dialog takes `formats`; `EditorTabDialogs` passes none, so it offers JSON and SVG.

## Interfaces and contracts

- The pure edits (`pages-edits.ts`) answer `{ tab }` (the same tab when nothing changes) or
  `{ refused: PageEditRefusal }` (`unknown_page`, `locked`, `size_not_offered`,
  `page_limit`, `last_page`, `not_a_wireframe`,
  `kind_not_offered`).
- `offersPageKindChoice(pages, id, count)`: true only for the only page, unchosen, empty.
  `withPageKindChosen`: null when the page no longer offers it.
- `PageLayout.build(box: LayoutBox): Element[]`: pure; every element inside the box (1 px slack),
  save a full bleed (a square-cornered image or square panel set to the page's edges), which reaches at most `box.bleed` (the page margin, passed by
  `buildPageLayout` for every page but a wireframe; `Kit.bleed`, 0 when absent) past it and meets
  the page edge; arrows only between the layout's own elements; fresh ids each call.
- `withContentOnAPage(tab)`, `withPageSplit(tab, pageId)`: the tab with `pages`, or null (nothing
  to do); `pageAround(box, id)`: always a page.
- `pageExportFrame(page, paper?)`: never throws; the paint is decorative and a rasterise failure
  leaves the paper.

## Errors and edge cases

| Case                                   | Handling                                                    |
| -------------------------------------- | ----------------------------------------------------------- |
| Malformed stored page / field          | Skipped / dropped by `parsePage` (Data and persistence)     |
| Edit to a page removed meanwhile       | The commit's `find` misses; the tab is unchanged            |
| Duplicate or add at the limit          | The control is absent / disabled; the commit also refuses   |
| Delete of the last page                | The tab is cleared; Start Building comes back; Undo         |
| Add of a kind other than the tab's     | `pageAdded` `kind_not_offered`: no edit, logged             |
| Stored page with a repeated id         | Skipped after the first                                     |
| Two quick edits                        | Each re-reads the tab at commit time                        |
| Re-fit of content larger than the room | Scaled down, never up                                       |
| Split past 20 clusters or the limit    | The rest share the last new page, sized around them         |
| Split of a page with one cluster       | No edit; a toast says there is nothing to split             |
| Content wider than `FIT_PAGE_MAX_SIDE` | The page stops at the limit; the content runs off, unscaled |
| Carrier of the row anchor deleted      | The anchor moves to the new first page; the row stays       |
| Malformed `fit` or `rowAt`             | Read as A4 / dropped (the row on the origin)                |
| Gradient rasterise failure in export   | Caught; the paper stays                                     |
| Page picture deleted or not servable   | The sheet and export paint its tone under its overlay       |
| Thumbnail unreadable for the tone      | The stored picture is sampled; failing that, mid grey       |
| A page fails to render in a .zip       | The export rejects; the dialog's existing error path shows  |
| A page label with path characters      | `sanitizeFilename` replaces them in zip and download names  |
| One page in the tab                    | No page `Select`; All and One give the same page            |

## Security and trust

No server path is added: pages are tab data, written by the
existing tab sync and validated on read (`parsePage`). Colours are validated hex before
they reach CSS or SVG; SVG markup escapes every colour (`xmlEscape`). The layout preview injects
only the renderer's own markup, whose labels are escaped. A page picture names a gallery id or an
inline raster URI, never a URL (`isPageImageId`); the sheet's CSS `url()` takes only a `blob:`,
inline raster or `https:` source with no quote, backslash or line break (`pageImageCssUrl`); the
SVG `href` is escaped. The api counts a page picture as an image reference
(`../packages/api-kit/src/image-refs.ts` `imageRefIds(elements, pages)` and its SQL twin in
`db/image-refs.ts`), so retention keeps it and placement grants let a share visitor read it.

## Performance and limits

- At most `MAX_PAGES` pages; per-render layout is O(pages).
- `elementPageSurfaces` and `pageSnapBoxes` run per render: O(elements x pages) and
  O(pages); the provider's value is stable while the entries are, so element views do not
  re-render during a drag that keeps elements on their pages.
- Entering the mode (`withContentOnAPage`) is O(elements): one bounds pass and one anchor-point
  pass over `elementIndexFor` (measured 1.4 ms at 3000 elements, against 67 ms for the clustering
  it replaced; guarded by a 5000-element budget test). `contentClusters` is O(n²) in the split
  page's elements, run only when Split Into Pages is pressed (57 ms at 3000).
- An animated page's opening frame (measured in headless Chromium at 1920 x 1080, 2x): 1 ms
  (Snowfall) to 122 ms (Mesh) to paint, once per distinct background per export; the SVG's JPEG
  encodes in 13 to 44 ms at 29 to 141 KiB. A frame kept for reuse is 33 MB of pixels, so an export
  keeps two.
- A Fit to Content page's image export is drawn at 2x, lowered by `exportScale` (shared,
  `@liveworkspace/model-core/export-canvas`) so no canvas side passes `MAX_EXPORT_CANVAS_SIDE` (16384 px) and the
  canvas holds no more than `MAX_EXPORT_CANVAS_AREA` (16,777,216 pixels, the iOS Safari limit), since a canvas past
  either comes out blank; its PDF page is at most 14400 pt.
- Carrying content: gathering the placeholders builds every wireframe layout in each of its screens (the two
  reference boxes and a phone's, `SCREEN_BOXES`; a watch's layouts in a watch's, `WATCH_BOXES`), once per session
  (measured 63 ms warm with the wireframes under heavy machine load, in vitest on an M-series Mac), warmed while idle
  as the layouts open; a carry itself is linear in the page's elements plus the layout's (guarded by a budget test:
  placeholders warm in under 400 ms, a 300-element carry in under 20 ms).
- Re-inking runs on a fill press and on each hovered swatch, never per frame: O(n²) in the page's
  elements for `holdsAny` and covers, a bounded search per colour field (at most 2 x 28 x
  `GRADIENT_SAMPLES` contrasts). Measured 44 ms for 600 elements all re-inked on a steep gradient
  (`page-ink.test.ts` keeps it under 1500 ms). The memory is bounded by the tab's elements and
  20 tabs. Apply to All and a theme change re-ink many pages in one `pagesInkFor` walk:
  O(elements x pages) to sort elements onto pages once, not once a page. Measured 130 ms CPU for
  99 full pages of 50 elements (251 ms page by page; under coverage 175 ms against 706 ms);
  `pages-background-copy.test.ts` keeps it under 1500 ms CPU.
- Chart ink runs at render time. `chartPageGrounds` runs on every `PageClip` render (an
  edit or drag frame) and returns at once with no filled page or no chart; otherwise O(n) to
  find pages plus a backward cover scan per chart. Measured 0.49 ms for 600 elements with 40
  charts on a filled page (`chart-ink.test.ts` keeps it under 50 ms). The provider keys on the
  entries, so a drag that moves no chart's ground re-renders no chart. One adaptation (`inkToward`)
  measures 55 us uncached; `CHART_INK_MEMORY` caches by colour and ground, so a hover redraw is a
  map lookup.
- PDF export renders each page at scale 2; memory is one canvas at a time.
- An all-pages .zip holds every page's bytes at once (20 pages max) and is stored uncompressed
  (PNG and SVG gain little from deflate); `crc32` is a 256-entry table, O(bytes).

## Testing

Each spec section (or rule group) mapped to the test files that cover it; every file and case was
read against the code.

| Spec rule                                                                                                                 | Test                                                                                                                                                                                                                                                                                                                   |
| ------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Page kinds: read, absent is a blank page, a stored article page read as a blank page                                      | `packages/design/src/page.test.ts` "page kinds"                                                                                                                                                                                                                                                                        |
| A new page's id is unique, never reused                                                                                   | `page.test.ts` "name a new page uniquely, never reusing a page number"                                                                                                                                                                                                                                                 |
| The row anchor: read, one carrier, kept when its carrier is deleted                                                       | `page.test.ts` "the row anchor"                                                                                                                                                                                                                                                                                        |
| Sizes: A4's measures, the row                                                                                             | `page.test.ts` "are A4 at 96 px per inch", "lay out in a row: the first centred on the origin, each next a gap to the right"                                                                                                                                                                                           |
| A dark page has light ink; own colours re-inked                                                                           | `page-ink.test.ts` (every floor on paper, pale, white, dark, navy, grey, red, yellow, Night, Sunrise, a steep gradient and a picture; idempotent; cards, marks, outlines, covers, kept kinds, locks, going back, one edit, cost); `page-ink-contrast.test.ts`; `../packages/element-model/src/page-ink-ground.test.ts` |
| Export: defaults per format, zip entry names, filename sanitising                                                         | `apps/live/lib/export-pages.test.ts`                                                                                                                                                                                                                                                                                   |
| Export: the zip writer's CRC and round trip                                                                               | `../packages/workbench/src/lib/zip-writer.test.ts`                                                                                                                                                                                                                                                                     |
| Export: a page's PDF size, past the limit shrunk                                                                          | `packages/vector-export/src/pdf/core.test.ts` "links and page size"                                                                                                                                                                                                                                                    |
| Export: an animated page's opening frame (parts, poses, paint, cache; PNG / PDF over the gradient, SVG under the pattern) | `../packages/page-background/src/motion-parts.test.ts`; `../packages/page-background/src/motion-frame.test.ts` (the poses); `page-motion-canvas.test.ts`; `export-tab-page-motion.test.ts`; `packages/design/src/page-frame.test.ts` "markup over the paper"                                                           |
| Export: the page formats and JSON alone; no Hidden layers option                                                          | `apps/live/components/dialogs/ExportTabDialog.pages.test.tsx`                                                                                                                                                                                                                                                          |
| Into pages: page around content, nothing moved, stored pages kept when made into something                                | `packages/design/src/paginate.test.ts` "pageAround", "withContentOnAPage", "withContentOnAPage: cost"                                                                                                                                                                                                                  |
| No template changes entering Pages (issue #491, Sailboat)                                                                 | `packages/templates/src/template-into-pages.test.ts`                                                                                                                                                                                                                                                                   |
| Image backgrounds: parse, safe ids, tone under the overlay, ids and re-homing                                             | `packages/design/src/page-image.test.ts`                                                                                                                                                                                                                                                                               |
| Image backgrounds: references (retention, grants), Offline Mode, agents                                                   | `../packages/api-kit/src/image-refs.test.ts` "page background picture"; `apps/api/src/db/image-refs-writers.test.ts`; `apps/live/lib/offline/offline-images.test.ts` "re-homes a page background"; `packages/edit-operations/src/pages/page-changes.test.ts` "keeps a picture background", `summary.test.ts`           |

## Defaults ledger

See [DEFAULTS.md](DEFAULTS.md), rows D23 to D31, D55 to D58 and D81 to D87 (D32 and D79 went with slide decks).

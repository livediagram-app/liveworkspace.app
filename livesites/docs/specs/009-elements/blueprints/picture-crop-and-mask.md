# Picture crop, mask and greyscale: blueprint

Derived from [Picture crop, mask and greyscale](../picture-crop-and-mask.md). The spec decides; this file only adds
engineering precision. Defaults are ledgered in [DEFAULTS.md](DEFAULTS.md) as `Dn`.

The rules, the crop math and the overlay are livedocuments' too, so they live in shared packages; this product binds
them to its element union and its menus. Paths starting `../` are from the monorepo root.

Scope, by file:

| File                                                     | Role                                                                                                                                                                                                                                                            |
| -------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `../packages/element-model/src/image-frame.ts`           | `ImageCrop`, `ImageMask`, `IMAGE_MASKS`, `MASK_LABEL`, `isImageCrop`, `isImageMask`, `cleanImageCrop`, `imageLayout`, `imageMaskPath`, `imageDrawsCover`, `imageIsShaped`, `withImageMask`, `withImageGreyscale`; re-exported by `packages/design/src/index.ts` |
| `packages/design/src/element-types.ts`                   | `crop`, `mask`, `greyscale` on `ImageElement`                                                                                                                                                                                                                   |
| `packages/design/src/element-fields.ts`                  | The three fields on the image's field list                                                                                                                                                                                                                      |
| `packages/design/src/validate.ts`                        | `IMAGE_FIELD_CHECKS` rows for the three fields                                                                                                                                                                                                                  |
| `../packages/element-model/src/svg-render-image-icon.ts` | `svgImageShape`: layout, mask clip, greyscale filter; re-exported by `../packages/element-model/src/svg-render-image-icon.ts`                                                                                                                                   |
| `packages/design/src/svg-render-describe.ts`             | The image `ExportShape` covers when masked (`imageDrawsCover`)                                                                                                                                                                                                  |
| `packages/design/src/svg-render-boxed.ts`                | No sketch edge round a masked picture                                                                                                                                                                                                                           |
| `../packages/workbench/src/lib/image-canvas-draw.ts`     | `drawPictureOnCanvas`: the same layout and clip on a 2D canvas, for `apps/live/lib/export-tab-canvas-draw.ts`                                                                                                                                                   |
| `../packages/workbench/src/lib/image-greyscale.ts`       | `canvasFilters`, `greyPixels`, `greyCopy`: the canvas filter, else a grey copy of the pixels                                                                                                                                                                    |

## Domain and naming

| Term      | Identifier                     | Meaning                                                              |
| --------- | ------------------------------ | -------------------------------------------------------------------- |
| Crop      | `ImageElement.crop: ImageCrop` | The kept part, fractions of the picture                              |
| Mask      | `ImageElement.mask: ImageMask` | The shape the box is cut to                                          |
| Greyscale | `ImageElement.greyscale: true` | Drawn without colour                                                 |
| Layout    | `imageLayout(...)`             | Where the kept part and the whole picture sit in the box             |
| Frame     | the crop session's `frame`     | The box being cropped to, canvas units, in the element's local frame |
| Picture   | the crop session's `picture`   | The whole picture's rectangle, same frame                            |

Banned synonyms: "clip" for the mask (a clip is the renderer's), "trim", "black and white".

## Data and persistence

- `ImageCrop = { x: number; y: number; width: number; height: number }`. `isImageCrop(v)`: an object of four finite
  numbers, `x, y >= 0`, `width, height >= IMAGE_CROP_MIN (0.02)`, `x + width <= 1 + 1e-6`, `y + height <= 1 + 1e-6`.
- `cleanImageCrop(c)`: rounds each to 4 decimals, clamps into range, returns `undefined` for the whole picture
  (every side within 0.001 of it).
- `IMAGE_MASKS = ['circle', 'rounded', 'arch', 'hexagon', 'diamond', 'triangle', 'star', 'blob']`.
- No migration: all three are new and optional. Readers that meet a bad value ignore it (`imageLayout` and
  `imageMaskPath` read through the guards); `elementValidationIssue` refuses one on the write paths (agents, API).

## Interfaces and contracts

- `elementValidationIssue` answers `{ field: 'crop', rule: 'fractions { x, y, width, height } of the picture, each
side at least 0.02, inside 0..1' }`, `{ field: 'mask', rule: 'one of circle, rounded, ...' }`,
  `{ field: 'greyscale', rule: 'true' }`.
- The MCP image element text names the three fields (`packages/agent-verbs/src/mcp/element-docs.ts`).
- `imageContext.onCommitImageCrop?: (id, { x, y, width, height, crop? }) => void`: present only for an Editor
  (`!isReadOnly`), outside a locked tab.

## Errors and edge cases

| Case                                  | Handling                                   |
| ------------------------------------- | ------------------------------------------ |
| Crop on an image with no natural size | Box proportions stand in for the picture's |
| Stored crop out of range              | Ignored on draw; refused on agent writes   |
| Unknown mask                          | Ignored on draw; refused on agent writes   |
| Picture removed while cropping        | Session ends without a change              |
| Done with nothing changed             | No commit, no event                        |
| PNG export without `ctx.filter`       | `greyCopy` draws a grey copy               |

## Security and trust

Pure geometry and CSS; no new network calls. `imageMaskPath` emits numbers only, so the `clip-path` string and the
SVG path carry no user text. Participants are refused the three fields by the participant allow-list (none is text).

## Testing

| Rule                              | Test                                                      |
| --------------------------------- | --------------------------------------------------------- |
| Guards, clean, layout, mask paths | `../packages/element-model/src/image-frame.test.ts`       |
| Validation; a Participant refused | `packages/design/src/image-frame-fields.test.ts`          |
| SVG export: clip, crop, greyscale | `packages/design/src/image-frame-fields.test.ts`          |
| PNG / PDF painter                 | `../packages/workbench/src/lib/image-canvas-draw.test.ts` |

## Constants and configuration

| Name                 | Value | Provenance                                   |
| -------------------- | ----- | -------------------------------------------- |
| `IMAGE_CROP_MIN`     | 0.02  | Spec "The fields"                            |
| `MASK_ROUNDED_RATIO` | 0.2   | Spec "Rounded" (a fifth of the shorter side) |
| `MASK_STAR_INNER`    | 0.4   | Spec "Star"                                  |

## Defaults ledger

D199, D200, D201 in [DEFAULTS.md](DEFAULTS.md).

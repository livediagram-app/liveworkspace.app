# Remove Background: blueprint

Derived from [Remove Background](../remove-background.md). The spec decides; this file only adds engineering
precision. Paths are from the monorepo root; `<editor>` is each editor app (`livediagram/apps/editor`,
`livedocuments/apps/editor`, `livedesign/apps/live`, `livehuddle/apps/editor`, `liveknowledge/apps/editor`, `livesites/apps/live`) and
`<product>/packages/<model>` its document model (`@livedesign/design` for livedesign and `@livesites/design` for livesites, `@<product>/document` for the
rest).

## Scope, by file

| File                                                                                                     | Role                                                                                                                                                  |
| -------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------- |
| `<product>/packages/<model>/src/element-types.ts`                                                        | `originalImageId?: string` on `ImageElement`, in each of livediagram, livedocuments, livedesign, livehuddle, liveknowledge and livesites              |
| `<product>/packages/<model>/src/element-fields.ts`                                                       | `originalImageId` on the image's field list                                                                                                           |
| `<product>/packages/<model>/src/validate.ts`                                                             | `IMAGE_FIELD_CHECKS` row (or the image check): a non-empty string                                                                                     |
| `<product>/packages/<model>/src/element-images.ts`                                                       | `elementOriginalImageId`, `elementsHeldImageIds` (placed and original), `withMappedImageId` maps the original too                                     |
| `packages/api-kit/src/image-refs.ts`                                                                     | `imageRefIds` and `imageRefIdsFromText` count an image element's `originalImageId`, for every api                                                     |
| `<editor>/lib/offline/offline-images.ts`                                                                 | `tabImageIds` reads `elementsHeldImageIds`, so Take Offline embeds the original                                                                       |
| `<editor>/hooks/canvas/useUnusedImageOffer.ts`                                                           | Offers the held pictures of the deleted elements                                                                                                      |
| `<editor>/hooks/canvas/useEditorImages.ts`                                                               | Change Image and Remove Image drop `originalImageId`                                                                                                  |
| `<editor>/app/…/editor-state/` (the hook's call)                                                         | Binds `useRemoveBackground`: elements, the picture commit, the gallery read and upload, telemetry, `allowed`                                          |
| `<editor>/components/palette/ElementContentSections.tsx`                                                 | Puts `RemoveBackgroundTile` in the Image section and counts it in the grid                                                                            |
| `<editor>/components/dialogs/EditorElementDialogs.tsx`                                                   | Mounts `RemoveBackgroundBar` once                                                                                                                     |
| `<editor>/components/canvas/ImageElementView.tsx`                                                        | No white under a cut-out (`imageHasBacking`)                                                                                                          |
| `<editor>/app/remove-background-lazy.test.ts`                                                            | The editor's first-load guard, through `heavyStaticImports`                                                                                           |
| `packages/workbench/src/lib/remove-background/flat-background.ts`                                        | `flatBackgroundAlpha(rgba, w, h)`: the border test, the graphic test and the key's alpha (pure)                                                       |
| `packages/workbench/src/lib/remove-background/cutout-math.ts`                                            | `modelInput`, `maskFromOutput`, `scaleAlpha`, `applyAlpha`, `subjectShare`, `cutoutSize`, `nextCutoutSize` (pure)                                     |
| `packages/workbench/src/lib/remove-background/model-files.ts`                                            | The model from `media-models.json`: one part at `/api/media/models/<file>`, and `MODEL_BYTES`                                                         |
| `packages/workbench/src/lib/remove-background/model-download.ts`                                         | `downloadModel(parts, { onBytes, signal, openCache, fetch })`: Cache Storage first, then streamed fetches checked by hash                             |
| `packages/workbench/src/lib/remove-background/capability.ts`                                             | `modelCapability()`: `ok`, `no-features` or `low-memory` for the model; `canDraw()` for the key                                                       |
| `packages/workbench/src/lib/remove-background/protocol.ts`                                               | The worker's messages                                                                                                                                 |
| `packages/workbench/src/lib/remove-background/cutout-pipeline.ts`                                        | `runCutoutRequest`: one run in order, its browser pieces as deps                                                                                      |
| `packages/workbench/src/lib/remove-background/remove-background.worker.ts`                               | Binds the real decode, ONNX Runtime and PNG encode                                                                                                    |
| `packages/workbench/src/lib/remove-background/run-cutout.ts`                                             | `runCutout(blob, { onProgress, signal })`: the page's side, one worker per run, ended after it                                                        |
| `packages/workbench/src/lib/remove-background/remove-background-store.ts`                                | The one run's state for the bar (external store) and the failure sentences                                                                            |
| `packages/workbench/src/lib/remove-background/progress.ts`                                               | `stageProgress`, `stageWords`: the bar's fraction and words (pure)                                                                                    |
| `packages/workbench/src/lib/remove-background/lazy-guard.ts`                                             | Test-only: `heavyStaticImports(root, dirs)`, each editor's first-load guard                                                                           |
| `packages/workbench/src/hooks/canvas/useRemoveBackground.ts`                                             | `removeBackground(id)`, `restoreOriginal(id)`: read the picture, run, upload, commit, over the editor's binding                                       |
| `packages/workbench/src/components/canvas/RemoveBackgroundBar.tsx`                                       | The bar                                                                                                                                               |
| `packages/workbench/src/components/palette/RemoveBackgroundTile.tsx`                                     | The Remove Background / Restore Original tile, `hasRemoveBackgroundTile`, `imageTileCols`                                                             |
| `packages/element-model/src/image-backing.ts`                                                            | `imageHasBacking(el)`: false for a cut-out, so no white is drawn under it                                                                             |
| `packages/element-model/src/svg-render-image-icon.ts`, `packages/workbench/src/lib/image-canvas-draw.ts` | The SVG export and the PNG/PDF export skip the white under a cut-out                                                                                  |
| `packages/workbench/scripts/remove-background-model/build_model.py`                                      | Rebuilds the model file from the pinned source; prints its manifest entry                                                                             |
| `packages/workbench/media-models.json`                                                                   | The model's file name, size, SHA-256, build script and pip pins, and the editors that load it: the worker and the deploy's Upload models step read it |
| `packages/licences/src/tables.ts` (`REMOVE_BACKGROUND_WORKS`, `REMOVE_BACKGROUND_OVERRIDES`)             | ONNX Runtime, IS-Net and rembg entries, spread by each product's `packages/licences/src/embedded-works.ts` and `overrides.ts`                         |

## Domain and naming

- **Cut-out**: the PNG made from a picture. **Original**: the picture it was made from (`originalImageId`).
- **Key**: the flat-background path. **Model**: the IS-Net path. The run is a **cutout run**.

## Behaviour and state

The store holds `null` or one run: `{ elementId, stage, fraction, received?, total?, message? }`, `stage` one of
`preparing`, `downloading`, `finding`, `saving`, `failed`, `busy`, `changed`.

1. `removeBackground(id)`: refused (no change) when the picture swap is blocked, in an embed, or when the element is
   not an image with a picture or already has `originalImageId`. With a run active it sets `busy` for 4 s on the
   current run's bar message, then the run's own stage returns.
2. Reads the bytes: a `data:` id through `fetch`, a gallery id through the editor's `readPicture` (its
   `apiFetchImageBlob`, `?d=` and the share code as any read).
3. `runCutout` with an `AbortController`; the bar's Cancel aborts it, which terminates the worker. Abort leaves the
   store `null`.
4. On a result: the editor's `uploadCutout(file)` (its `addImageFileForDocument`, or livedesign's `addImageFileForDesign`; `saving`), then `commitPicture` maps the element
   only if it still has the run's `imageId` and no `originalImageId`: `imageId` the cut-out, `originalImageId` the
   old id, `naturalWidth`/`naturalHeight` the cut-out's. Else the store is `changed`.
5. `restoreOriginal(id)`: `commitPicture` sets `imageId = originalImageId` and drops `originalImageId`; the natural
   size stays (the proportions are the original's).
6. `applyImageToElement` and `removeImageFromElement` drop `originalImageId`.
7. Steps 1 (from the busy check) to 4 are `cutOutPicture(job)`, exported for an editor whose pictures are not image
   elements (livesites' site pictures): `job` is `{ key, inline?, read, name, upload, uploadErrorMessage?,
stillShown, place }`, and it answers whether the cut-out was placed. The store's run carries `inline` when the job
   asks; `RemoveBackgroundBar` draws nothing for an inline run, which the place that pressed it shows instead.

## Interfaces and contracts

```ts
// protocol.ts
type CutoutRequest = {
  type: 'start';
  picture: Blob;
  maxEdge: number;
  maxBytes: number;
  parts: ModelPart[];
  estimateMs: number;
  threads: number;
};
type CutoutResponse =
  | { type: 'stage'; stage: 'preparing' | 'finding' }
  | { type: 'download'; received: number; total: number }
  | { type: 'done'; png: Blob; width: number; height: number; how: 'key' | 'model'; ms: number }
  | { type: 'failed'; reason: CutoutFailure };
type CutoutFailure = 'read' | 'download' | 'model' | 'no-subject' | 'no-features' | 'low-memory';
```

## Data and persistence

`originalImageId` is stored with the element and travels as any field (ops, autosave, versions, copies). The
reference index and the media push count it (`imageRefIds`). No schema change: the index stores ids, not fields.

## Errors and edge cases

Each `CutoutFailure` maps to the spec's sentence (`CUTOUT_FAILURE_SENTENCE`); an upload error shows the sentence the
editor's `uploadErrorMessage` gives (its `ImageUploadError`'s message). A model file whose SHA-256 differs is deleted from the cache and fetched once more; a
second mismatch is `download`. A key needs `OffscreenCanvas` in the worker, else `no-features`.

## Security and trust

The picture is read with the reader's own access and never sent anywhere but the gallery upload. The model file comes
from the editor's own origin (its router forwards `/api/media/models/*` to the media service), hash-checked. A Participant's or Viewer's write of `originalImageId` is refused by the
role rules that refuse `imageId` (it is not in `PARTICIPANT_TEXT_FIELDS`).

## Performance and limits

| Constant               | Value   | Why                                                             |
| ---------------------- | ------- | --------------------------------------------------------------- |
| `MODEL_SIZE`           | 1024    | The model's fixed input                                         |
| `CUTOUT_MAX_EDGE`      | 2560    | Slide-sized with room to crop; bounds the worker's memory       |
| `CUTOUT_STEP`          | 0.75    | Shrink factor while the PNG is over `MAX_IMAGE_BYTES`           |
| `KEY_BORDER_SHARE`     | 0.97    | Border pixels within `KEY_NEAR` of the median for a flat ground |
| `KEY_NEAR` / `KEY_FAR` | 18 / 48 | Colour distance (RGB, 0..441) fully out / fully in              |
| `KEY_GRAPHIC_SHARE`    | 0.97    | Share of pixels in the 16 commonest 16-level colours: a graphic |
| `KEY_WORK_EDGE`        | 1024    | The key's working size; its alpha is scaled up                  |
| `MIN_SUBJECT_SHARE`    | 0.005   | Mean alpha under this: no subject                               |
| `MIN_DEVICE_MEMORY_GB` | 4       | `navigator.deviceMemory` below this: `low-memory`               |
| `DEFAULT_ESTIMATE_MS`  | 6000    | The finding stage's first estimate                              |
| `BUSY_NOTICE_MS`       | 4000    | How long "One background at a time" shows                       |

The bar's fraction: preparing 0 to 0.05, downloading 0.05 to 0.75 by bytes (skipped when cached), finding up to 0.95
by elapsed over estimate (capped at 0.95), saving 0.95 to 1.

## Presentation and UX

The bar is the crop bar's shape (`fixed`, bottom 16 px plus the safe area, `rounded-2xl`, slate border, white or slate
900): a status line (`role="status"`, `aria-live="polite"`), a `role="progressbar"` with `aria-valuenow` in percent,
and Cancel (secondary) while running, Close when failed or changed. Escape on the bar cancels or closes. Dark mode
uses the crop bar's pairs. Reduced motion: the bar's fill changes without a transition.

## Accessibility

Cancel and Close are buttons with text; the status line announces each stage once; the progress bar is named "Remove
Background progress".

## Observability

`debugLog('[remove-background] …')` on the path taken (`key` or `model`), each failure with its reason, the elapsed
milliseconds, and a discarded result (`picture changed`).

## Testing

| Rule                                                   | Test                                                                                          |
| ------------------------------------------------------ | --------------------------------------------------------------------------------------------- |
| Key: flat border found, graphic counters removed, ramp | `flat-background.test.ts`                                                                     |
| Model tensors, mask scaling, subject share, PNG sizes  | `cutout-math.test.ts`                                                                         |
| Cache first, hash checks, progress, abort              | `model-download.test.ts`                                                                      |
| Capabilities                                           | `capability.test.ts`                                                                          |
| Worker messages and cancel                             | `run-cutout.test.ts`                                                                          |
| Stage fractions                                        | `progress.test.ts`                                                                            |
| Remove, restore, discard on change, roles              | `useRemoveBackground.test.ts`                                                                 |
| The tile per role and state                            | `RemoveBackgroundTile.test.tsx`, each editor's `EditorContextMenu.remove-background.test.tsx` |
| The bar's states, Cancel, Escape                       | `RemoveBackgroundBar.test.tsx`                                                                |
| Not in any first load                                  | `lazy-guard.test.ts`, each editor's `remove-background-lazy.test.ts`                          |
| References count the original                          | `packages/api-kit/src/image-refs.test.ts`                                                     |
| Field validation and held ids                          | each document model's tests                                                                   |

## Assets and external resources

| Asset                                                                | Source                                                                                                    | Licence                            |
| -------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------- | ---------------------------------- |
| `isnet-general-use-w8-<sha256>.onnx` in the media bucket (`models/`) | `build_model.py` from rembg's `isnet-general-use.onnx` (SHA-256 pinned), put there by `upload-models.mjs` | Apache-2.0 (weights), MIT (export) |
| `ort-wasm-simd-threaded.wasm`                                        | `onnxruntime-web` 1.31.1, emitted by the bundler                                                          | MIT                                |

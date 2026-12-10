# Remove Background: blueprint

Derived from [Remove Background](../remove-background.md). The spec decides; this file only adds engineering
precision. Paths starting `../` are from the monorepo root; the rest are from `livedocuments/`.

## Scope, by file

| File                                                                                                                                                                 | Role                                                                                                                    |
| -------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------- |
| `packages/document/src/element-types.ts`                                                                                                                             | `originalImageId?: string` on `ImageElement`                                                                            |
| `packages/document/src/element-fields.ts`                                                                                                                            | `originalImageId` on the image's field list                                                                             |
| `packages/document/src/validate.ts`                                                                                                                                  | `IMAGE_FIELD_CHECKS` row: a non-empty string                                                                            |
| `packages/document/src/element-images.ts`                                                                                                                            | `elementOriginalImageId`, `elementsHeldImageIds` (placed and original), `withMappedImageId` maps the original too       |
| `../packages/api-kit/src/image-refs.ts`                                                                                                                              | `imageRefIds` and `imageRefIdsFromText` count an image element's `originalImageId`                                      |
| `apps/editor/lib/offline/offline-images.ts`                                                                                                                          | `tabImageIds` reads `elementsHeldImageIds`, so Take Offline embeds the original and the unused-picture offer counts it  |
| `apps/editor/hooks/canvas/useUnusedImageOffer.ts`                                                                                                                    | Offers the held pictures of the deleted elements                                                                        |
| `apps/editor/lib/remove-background/flat-background.ts`                                                                                                               | `flatBackground(rgba, w, h)`: the border test, the graphic test and the key's alpha (pure)                              |
| `apps/editor/lib/remove-background/cutout-math.ts`                                                                                                                   | `modelInput`, `maskFromOutput`, `scaleAlpha`, `applyAlpha`, `subjectShare`, `cutoutSize`, `nextCutoutSize` (pure)       |
| `apps/editor/lib/remove-background/model-files.ts`                                                                                                                   | The model from `media-models.json`: one part at `/api/media/models/<file>`, and `MODEL_BYTES`                           |
| `apps/editor/lib/remove-background/model-download.ts`                                                                                                                | `downloadModel(parts, { onBytes, signal, cache, fetch })`: Cache Storage first, then streamed fetches checked by hash   |
| `apps/editor/lib/remove-background/capability.ts`                                                                                                                    | `deviceCapability()`: `ok`, `no-features` or `low-memory` for the model; `canKey()` for the key                         |
| `apps/editor/lib/remove-background/protocol.ts`                                                                                                                      | The worker's messages                                                                                                   |
| `apps/editor/lib/remove-background/remove-background.worker.ts`                                                                                                      | Decode, key or model, alpha, PNG encode                                                                                 |
| `apps/editor/lib/remove-background/run-cutout.ts`                                                                                                                    | `runCutout(blob, { onProgress, signal })`: the page's side, one worker per run, ended after it                          |
| `apps/editor/lib/remove-background/remove-background-store.ts`                                                                                                       | The one run's state for the bar (external store)                                                                        |
| `apps/editor/lib/remove-background/progress.ts`                                                                                                                      | `stageProgress`: the bar's fraction for a stage (pure)                                                                  |
| `apps/editor/hooks/canvas/useRemoveBackground.ts`                                                                                                                    | `removeBackground(id)`, `restoreOriginal(id)`: read the picture, run, upload, commit                                    |
| `apps/editor/components/canvas/RemoveBackgroundBar.tsx`                                                                                                              | The bar                                                                                                                 |
| `apps/editor/components/palette/ElementContentSections.tsx`                                                                                                          | The Remove Background / Restore Original tile                                                                           |
| `../packages/element-model/src/image-backing.ts`                                                                                                                     | `imageHasBacking(el)`: false for a cut-out, so no white is drawn under it                                               |
| `apps/editor/components/canvas/ImageElementView.tsx`, `../packages/element-model/src/svg-render-image-icon.ts`, `../packages/workbench/src/lib/image-canvas-draw.ts` | The canvas, SVG export and PNG/PDF export skip the white under a cut-out                                                |
| `apps/editor/scripts/remove-background-model/build_model.py`                                                                                                         | Rebuilds the model file from the pinned source; prints its manifest entry                                               |
| `apps/editor/media-models.json`                                                                                                                                      | The model's file name, size, SHA-256, build script and pip pins: the editor and the deploy's Upload models step read it |
| `packages/licences/src/embedded-works.ts`, `../packages/licences/`                                                                                                   | ONNX Runtime, IS-Net and rembg entries and their texts                                                                  |

## Domain and naming

- **Cut-out**: the PNG made from a picture. **Original**: the picture it was made from (`originalImageId`).
- **Key**: the flat-background path. **Model**: the IS-Net path. The run is a **cutout run**.

## Behaviour and state

The store holds `null` or one run: `{ elementId, stage, fraction, received?, total?, message? }`, `stage` one of
`preparing`, `downloading`, `finding`, `saving`, `failed`, `busy`, `changed`.

1. `removeBackground(id)`: refused (no change) when the picture swap is blocked, in an embed, or when the element is
   not an image with a picture or already has `originalImageId`. With a run active it sets `busy` for 4 s on the
   current run's bar message, then the run's own stage returns.
2. Reads the bytes: a `data:` id through `fetch`, a gallery id through `apiFetchImageBlob` (`?d=` and the share code
   as any read).
3. `runCutout` with an `AbortController`; the bar's Cancel aborts it, which terminates the worker. Abort leaves the
   store `null`.
4. On a result: `addImageFileForDocument(ownerId, documentId, file)` (`saving`), then `commitPicture` maps the element
   only if it still has the run's `imageId` and no `originalImageId`: `imageId` the cut-out, `originalImageId` the
   old id, `naturalWidth`/`naturalHeight` the cut-out's. Else the store is `changed`.
5. `restoreOriginal(id)`: `commitPicture` sets `imageId = originalImageId` and drops `originalImageId`; the natural
   size stays (the proportions are the original's).
6. `applyImageToElement` and `removeImageFromElement` drop `originalImageId`.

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

Each `CutoutFailure` maps to the spec's sentence (`CUTOUT_FAILURE_SENTENCE`); an upload error shows its
`ImageUploadError` message. A model file whose SHA-256 differs is deleted from the cache and fetched once more; a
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

| Rule                                                   | Test                                                |
| ------------------------------------------------------ | --------------------------------------------------- |
| Key: flat border found, graphic counters removed, ramp | `flat-background.test.ts`                           |
| Model tensors, mask scaling, subject share, PNG sizes  | `cutout-math.test.ts`                               |
| Cache first, hash checks, progress, abort              | `model-download.test.ts`                            |
| Capabilities                                           | `capability.test.ts`                                |
| Worker messages and cancel                             | `run-cutout.test.ts`                                |
| Stage fractions                                        | `progress.test.ts`                                  |
| Remove, restore, discard on change, roles              | `useRemoveBackground.test.ts`                       |
| The tile per role and state                            | `ElementContentSections.remove-background.test.tsx` |
| The bar's states, Cancel, Escape                       | `RemoveBackgroundBar.test.tsx`                      |
| Not in any first load                                  | `remove-background-lazy.test.ts`                    |
| References count the original                          | `../packages/api-kit/src/image-refs.test.ts`        |
| Field validation and held ids                          | `packages/document` tests                           |

## Assets and external resources

| Asset                                                                | Source                                                                                                    | Licence                            |
| -------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------- | ---------------------------------- |
| `isnet-general-use-w8-<sha256>.onnx` in the media bucket (`models/`) | `build_model.py` from rembg's `isnet-general-use.onnx` (SHA-256 pinned), put there by `upload-models.mjs` | Apache-2.0 (weights), MIT (export) |
| `ort-wasm-simd-threaded.wasm`                                        | `onnxruntime-web` 1.31.1, emitted by the bundler                                                          | MIT                                |

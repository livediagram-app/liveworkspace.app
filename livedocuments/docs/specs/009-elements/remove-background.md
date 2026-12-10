# Remove Background

## What

**Remove Background** on a selected picture makes a cut-out of it: the subject kept, everything around it
transparent. The cut-out is a new transparent PNG in the gallery and replaces the picture on the
[image element](images.md); **Restore Original** puts the picture it was cut from back. It runs in the browser: the
picture never leaves the device to be cut out, so it works for guests and in an [Offline](../006-document/offline-mode.md)
document.

## Why

A product shot or a headshot on a slide or an infographic reads better without the room it was taken in. Before
this, people cut the picture out in another app and uploaded it again ([Picture crop, mask and
greyscale](picture-crop-and-mask.md) shapes a picture, but never removes what is behind the subject).

## In the editor

- **Where.** The Image section of the element's menu holds **Remove Background** between **Crop Image** and **Remove
  Image**, for a picture only (a placeholder has nothing to cut out). An image already cut out shows **Restore
  Original** in its place.
- **Running.** Pressing it closes the menu and shows the **Remove Background bar** at the foot of the screen (above the
  safe area on a phone, where the crop bar sits): what is happening, a progress bar and **Cancel**. The editor stays
  in the person's hands throughout: the work runs in a Web Worker, never on the page.
  - **Preparing the picture** while it is read and decoded.
  - **Downloading the background remover, 12 of 47 MB** the first time a browser needs the model (below), the bar
    filling with the bytes.
  - **Finding the subject** while the model runs. The bar fills toward the end over the time the last run on this
    device took (six seconds the first time), and never reaches it before the run ends.
  - **Saving the cut-out** while it is uploaded to the gallery.
- **Cancel** (or Escape while the bar has focus) stops it at once, the download included, and nothing changes. A
  download cut short starts again the next time.
- **Done.** The picture on the element becomes the cut-out, one edit and one undo step, and the bar goes. The crop,
  the mask, the greyscale, the alt text and an Image search credit stay: the cut-out has the original's proportions,
  so a crop names the same part of it, and a search picture's credit still describes it.
- **One at a time.** While one picture is being cut out, Remove Background on another says so in the bar
  ("One background at a time. Cancel this one to start another.") and starts nothing.
- **The picture changed meanwhile.** When the element no longer shows the picture that was cut out by the time the
  cut-out is ready (another person changed it, the element was deleted, an undo took it back), nothing is placed;
  the cut-out stays in the gallery and the bar says "The picture changed, so it was left as it is."

The cut-out is drawn with no white under it, on the canvas and in every export ([Images](images.md) "The white
under a picture"), so a logo or a person sits straight on a coloured slide.

## Restore Original

**Restore Original** puts the picture the cut-out was made from back on the element, one edit and one undo step.
Undo after Remove Background does the same at once; Restore Original works later too, after a reload or on another
device, because the element remembers the original (`originalImageId`, below). A picture is cut out once: a cut-out
shows Restore Original, not Remove Background. Change Image and Remove Image forget the original, as they forget a
crop.

## The gallery

- **The original stays.** Its gallery row is never changed or deleted by Remove Background.
- **The cut-out is a new picture** in the gallery of whoever pressed it (a team's gallery in a team's document, as any
  upload, [Images](images.md) "Placement grants"), named after the original's alt text (less a file extension it
  ends with, as an alt text that is still the uploaded file's name does) with " (no background)" and `.png`, or
  "Picture (no background).png" when there is none. It counts against the gallery's cap like any upload.
- **Offline.** In an Offline document both are `data:` pictures embedded in the document, as every picture there is.
- **Kept while remembered.** An element's `originalImageId` is a reference like its `imageId` ([Reference
  index](images.md#reference-index)), so the retention sweep never takes an original a cut-out can still restore, a
  copy of the document carries it, and deleting the cut-out's element offers to delete both from storage when
  nothing else uses them ([Deleting an unused picture](images.md#deleting-an-unused-picture)).

## How the cut-out is made

Two ways, chosen per picture:

- **A flat background** (a logo or a graphic on one colour, a product shot on white): when nearly all of the
  picture's border is one colour, that colour is keyed out. The background is everything of that colour joined to
  the border; in a graphic (a few flat colours) the same colour enclosed inside it goes too, such as the inside of an
  O. The edge is soft over a narrow band of colour distance, so anti-aliased edges stay smooth. This needs no
  download and takes well under a second.
- **Anything else** (a person, a product on a table, a photo): a segmentation model finds the subject.

The cut-out is a PNG at the picture's own size, at most 2560 px on its longer side; when that PNG would pass the
gallery's 10 MB per-picture cap, it is made smaller (three quarters each time) until it fits. When the subject is
almost nothing (under half a percent of the picture), the cut-out is not made: "Couldn't find a subject to keep in
this picture."

## The model

- **Which.** IS-Net general use (Dichotomous Image Segmentation, [xuebinqin/DIS](https://github.com/xuebinqin/DIS)),
  whose weights are Apache-2.0: commercial use and redistribution are allowed. The ONNX form is the one
  [rembg](https://github.com/danielgatis/rembg) (MIT) publishes. Models whose weights forbid commercial use (RMBG-1.4,
  RMBG-2.0) are out; BiRefNet (MIT) cuts people out better but is two and a half times the download and several
  times the work, too much for a phone.
- **As shipped.** Every convolution's weights are stored as 8-bit integers with a scale per channel and run in
  32-bit floats, so the download is 47 MB instead of 179 MB with the same cut-outs on the 20 test pictures; the model's
  second, unused output is removed. `apps/editor/scripts/remove-background-model/build_model.py` rebuilds it from the
  pinned source, checking hashes.
- **Kept in the media bucket, not in git** (owner, 2026-12-10: the model is data, not code). The one file,
  `isnet-general-use-w8-<sha256>.onnx`, lives in liveworkspace's media bucket under `models/` and is served by the media
  service's public route ([Models](../../../../liveworkspace/docs/specs/006-media/models.md)). `apps/editor/media-models.json`
  names it, its size and its hash; the deploy puts it in the bucket, when missing, before the editor goes out.
- **Served from the app's own address.** The editor downloads it from `/api/media/models/<file>` on its own origin,
  which the router forwards to the media service, so nothing is fetched from another site and no CORS or Content
  Security Policy entry is needed. ONNX Runtime's WebAssembly is the editor's own static files.
- **Loaded on first use only**, never with the editor: the first Remove Background that needs it downloads it, and the
  browser keeps it in Cache Storage, so later ones (and later visits) start at once. A download whose bytes do not
  match the hash is fetched again, once.
- **Credited** on the licences page ([Third-party licences](../002-project-scope/third-party-licences.md)), with ONNX
  Runtime, the DIS licence and rembg's.

## Devices

- **What it needs.** For the model: WebAssembly with SIMD, module Web Workers with `OffscreenCanvas`, and at least 4 GB
  of memory where the browser says (`navigator.deviceMemory`). A flat background needs only the worker and
  `OffscreenCanvas`.
- **When it can't.** The bar says so calmly, with a Close button, and nothing changes: "This device doesn't have the
  memory to remove this background. Try it on a computer." (low memory) or "This browser can't remove backgrounds.
  Try a recent Chrome, Edge, Firefox or Safari." (missing features). Remove Background stays in the menu, since a flat
  background may still work.
- **Phones.** The model runs on the processor in one thread unless the page is cross-origin isolated; it takes
  seconds on a computer and longer on a phone, and the worker ends after each run, so its memory goes back at once.

## Failures

Every failure leaves the picture as it was and shows its sentence in the bar with Close:

| Failure                                   | Says                                                                         |
| ----------------------------------------- | ---------------------------------------------------------------------------- |
| The picture's bytes can't be read         | "Couldn't read this picture. Try again."                                     |
| The download fails (offline, bad bytes)   | "Couldn't download the background remover. Check your connection and retry." |
| The model or the worker fails             | "Couldn't remove the background. Try again."                                 |
| No subject                                | "Couldn't find a subject to keep in this picture."                           |
| The upload is refused (a full gallery...) | The upload's own sentence ([Images](images.md) "Size cap")                   |

## Share roles

| Role        | May                                                                                        |
| ----------- | ------------------------------------------------------------------------------------------ |
| Editor      | Remove Background and Restore Original (each changes the element's picture)                |
| Participant | See the result; never removes a background or restores an original (a picture is not text) |
| Viewer      | See the result                                                                             |

They follow Change Image: offered wherever the picker opens. So a guest Editor may use it (the work is local; the
cut-out goes to their gallery as any upload of theirs does), a locked image takes it (a lock holds an image's place,
not its picture, [Images](images.md) "Locked images"), and an embed, whose uploads are off, does not offer it. The
server keeps the rule as it keeps any picture change: a Viewer's or a Participant's write of `imageId` or
`originalImageId` is refused.

## The field

`originalImageId?: string` on `ImageElement`: the picture the shown one was cut out of (a gallery id, or a `data:`
URI in an Offline document). The editor sets it only in Remove Background and drops it in Restore Original, Change
Image and Remove Image. The write paths refuse anything but a non-empty string, naming the field. Agents see it with
the element (`read_document`) and carry it through their edits like any other field.

## Performance

- **First load.** Nothing of it is in any route's first load: the menu tile and the bar import only a small store; the
  worker, ONNX Runtime (420 kB of script, 14 MB of WebAssembly) and the model load on the first press that needs them
  (`remove-background-lazy.test.ts`).
- **The page never waits.** Decoding, the key, the model, the mask's upscale and the PNG's encoding all run in the
  worker; the page sends the picture's bytes and gets a PNG back.
- **Memory.** The model reads the picture at 1024 by 1024; the cut-out is made at no more than 2560 px on its longer
  side. The worker is ended after each run.

## Telemetry

`Element · Changed · ImageBackgroundRemoved` when a cut-out is placed, `ImageOriginalRestored` on Restore Original.

## Quality

Measured on 20 freely licensed test pictures (7 people, 7 products, 6 logos; public domain or CC0, many from
Unsplash; before and after on the pull request that built this): the flat-background key gives clean edges on every
logo on a plain ground and on a product shot on white; the model gives clean edges on portraits against foliage, a
dark studio or a fence, and on products on tables. It is weakest on a person in dark clothes against a dark ground
(the clothes fade) and on a whole shop front (a scene has no one subject).

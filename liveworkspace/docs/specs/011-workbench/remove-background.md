# Remove Background

## What

**Remove Background** on a selected picture makes a cut-out of it: the subject kept, everything around it
transparent. The cut-out is a new transparent PNG in the gallery and replaces the picture on the image element;
**Restore Original** puts the picture it was cut from back. It runs in the browser: the picture never leaves the
device to be cut out, so it works for guests and in an Offline item.

It is in every editor whose canvas holds a picture you choose (owner, 2026-12-11: "The option should exist in all
apps"), built once in `@liveworkspace/workbench`:

| App           | Its pictures                                                  | Its images spec                                                          |
| ------------- | ------------------------------------------------------------- | ------------------------------------------------------------------------ |
| livediagram   | A diagram's, a drawing's or a workshop board's image elements | [images.md](../../../../livediagram/docs/specs/009-elements/images.md)   |
| livedocuments | A deck's, an infographic's or a document's image elements     | [images.md](../../../../livedocuments/docs/specs/009-elements/images.md) |
| livedesign    | A design's image elements (logos, wireframes, posts)          | [images.md](../../../../livedesign/docs/specs/009-elements/images.md)    |
| livehuddle    | A space's image elements                                      | [images.md](../../../../livehuddle/docs/specs/009-elements/images.md)    |
| liveknowledge | A knowledgebase page's image elements                         | [images.md](../../../../liveknowledge/docs/specs/009-elements/images.md) |
| livesites     | A site's image elements, and its site pictures (below)        | [images.md](../../../../livesites/docs/specs/009-elements/images.md)     |

liveplanner is not in the list: its image elements carry only a caption card and no picture you pick, so there is
nothing to cut out. Pictures in an article's writing (livedocuments' and liveknowledge's text blocks) and a page's
picture background are not image elements and do not offer it.

## Why

A product shot or a headshot on a slide, an infographic, a wireframe or a diagram reads better without the room it was
taken in. Before this, people cut the picture out in another app and uploaded it again (crop, mask and greyscale shape
a picture, but never remove what is behind the subject).

## In the editor

- **Where.** The Image section of the element's menu holds **Remove Background** after **Crop Image** (in the editors
  that crop: livedocuments, livedesign, liveknowledge) and before **Remove Image**, for a picture only (a placeholder
  has nothing to cut out). An image already cut out shows **Restore Original** in its place. Three tiles sit in a row;
  any other count sits two by two, so no label wraps.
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

The cut-out is drawn with no white under it, on the canvas and in every export (each app's images spec, "The white
under a picture"; `imageHasBacking` in `@liveworkspace/element-model`), so a logo or a person sits straight on a
coloured slide, page or board.

## Pictures that are not image elements

livesites' site pictures are picture addresses in a site's nodes, not image elements: an image's, a logo's, a
header's logo and a background picture or poster (Thomas, 2026-12-29: "I need the ability to remove background on
any images in livesites if I choose, like logos, images I bring in etc"). They take the same run, through
`cutOutPicture` in `useRemoveBackground`, which `removeBackgroundOf` itself runs for an image element: the editor
hands it a key for the store, the picture's read, the cut-out's name and upload, a check that the picture shown is
still the one cut out, and the swap. Such a run may be **inline**: its progress and its ending show where it was
pressed (livesites' picture card), and the bar leaves it out. Everything else (the stages, Cancel, one at a time, the
failures, the gallery, the model) is as above; the button there reads **Restore Background**, since a site's
picture names its original by address, and livesites' images spec says where it keeps it ("A site's pictures").

## Restore Original

**Restore Original** puts the picture the cut-out was made from back on the element, one edit and one undo step.
Undo after Remove Background does the same at once; Restore Original works later too, after a reload or on another
device, because the element remembers the original (`originalImageId`, below). A picture is cut out once: a cut-out
shows Restore Original, not Remove Background. Change Image and Remove Image forget the original, as they forget a
crop.

## The gallery

- **The original stays.** Its gallery row is never changed or deleted by Remove Background.
- **The cut-out is a new picture** in the gallery of whoever pressed it (a team's gallery in a team's item, as any
  upload, each app's images spec "Placement grants"), named after the original's alt text (less a file extension it
  ends with, as an alt text that is still the uploaded file's name does) with " (no background)" and `.png`, or
  "Picture (no background).png" when there is none. It counts against the gallery's cap like any upload.
- **Offline.** In an Offline item both are `data:` pictures embedded in it, as every picture there is.
- **Kept while remembered.** An element's `originalImageId` is a reference like its `imageId` (each app's images spec,
  "Reference index"; `imageRefIds` in `@liveworkspace/api-kit`, which every api's index uses), so the retention sweep
  never takes an original a cut-out can still restore, a copy of the item carries it, and deleting the cut-out's
  element offers to delete both from storage when nothing else uses them ("Deleting an unused picture").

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
  second, unused output is removed. `packages/workbench/scripts/remove-background-model/build_model.py` rebuilds it from
  the pinned source, checking hashes.
- **Kept in the media bucket, not in git** (owner, 2026-12-10: the model is data, not code). The one file,
  `isnet-general-use-w8-<sha256>.onnx`, lives in liveworkspace's media bucket under `models/` and is served by the media
  service's public route ([Models](../006-media/models.md)). One manifest, `packages/workbench/media-models.json`,
  names it, its size and its hash, and lists the editors that download it; the deploy puts it in the bucket, when
  missing, before any of those editors goes out. Every editor downloads the same file.
- **Served from the app's own address.** The editor downloads it from `/api/media/models/<file>` on its own origin,
  which the router forwards to the media service, so nothing is fetched from another site and no CORS or Content
  Security Policy entry is needed. ONNX Runtime's WebAssembly is the editor's own static files.
- **Loaded on first use only**, never with the editor: the first Remove Background that needs it downloads it, and the
  browser keeps it in Cache Storage, so later ones (and later visits) start at once. A download whose bytes do not
  match the hash is fetched again, once.
- **Credited** on each app's licences page (each product's `002-project-scope/third-party-licences.md`), with ONNX
  Runtime, the DIS licence and rembg's: one set of entries in `@liveworkspace/licences` that each product's tables
  spread.
- **One copy per site.** Cache Storage belongs to an address, so a browser that used it in livedocuments downloads it
  once more the first time in livediagram; the edge's year-long cache makes that second download fast.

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
| The upload is refused (a full gallery...) | The upload's own sentence (each app's images spec, "Size cap")               |

## Share roles

| Role        | May                                                                                        |
| ----------- | ------------------------------------------------------------------------------------------ |
| Editor      | Remove Background and Restore Original (each changes the element's picture)                |
| Participant | See the result; never removes a background or restores an original (a picture is not text) |
| Viewer      | See the result                                                                             |

They follow Change Image: offered wherever the picker opens. So a guest Editor may use it (the work is local; the
cut-out goes to their gallery as any upload of theirs does), a locked image takes it (a lock holds an image's place,
not its picture), and an embed, whose uploads are off, does not offer it. The
server keeps the rule as it keeps any picture change: a Viewer's write of `imageId` or `originalImageId` is refused,
and so is a Participant's, except where Participants swap pictures (livediagram, livedesign): there the original goes
with the old picture, and is never changed on its own.

## The field

`originalImageId?: string` on every product's `ImageElement`: the picture the shown one was cut out of (a gallery id, or a `data:`
URI in an Offline document). The editor sets it only in Remove Background and drops it in Restore Original, Change
Image and Remove Image. The write paths refuse anything but a non-empty string, naming the field. Agents see it with
the element (`read_document`) and carry it through their edits like any other field.

## Performance

- **First load.** Nothing of it is in any editor's first load: the menu tile, the hook and the bar import only a small
  store; the worker, ONNX Runtime (420 kB of script, 14 MB of WebAssembly) and the model load on the first press that
  needs them. The package's `lazy-guard.test.ts` and each editor's `app/remove-background-lazy.test.ts` fail on a
  static import of any of them.
- **The page never waits.** Decoding, the key, the model, the mask's upscale and the PNG's encoding all run in the
  worker; the page sends the picture's bytes and gets a PNG back.
- **Memory.** The model reads the picture at 1024 by 1024; the cut-out is made at no more than 2560 px on its longer
  side. The worker is ended after each run.

## What each editor binds

Everything above is `@liveworkspace/workbench`: the worker and its pipeline (`lib/remove-background/`), the run's
store, the bar (`components/canvas/RemoveBackgroundBar`), the menu tile (`components/palette/RemoveBackgroundTile`)
and the run itself (`hooks/canvas/useRemoveBackground`). An editor hands the hook only its own parts:

- **Its elements and its picture commit**: the active tab's elements, and the one undoable picture change it already
  makes for Change Image.
- **Its gallery**: reading a picture's bytes with the reader's access, and putting the cut-out in the gallery (or
  embedding it in an Offline item), with the upload's own refusal sentence.
- **Its telemetry**: the two events below, sent as the app's own.
- **Where it is allowed**: wherever its picker opens.

It mounts the bar once (with its element dialogs) and puts the tile in its Image section. Its document model carries
`originalImageId` (the type, the validator, the field list, the held pictures for offline copies and the delete
offer), and its Change Image and Remove Image drop it.

## Telemetry

`Element · Changed · ImageBackgroundRemoved` when a cut-out is placed, `ImageOriginalRestored` on Restore Original.

## Quality

Measured on 20 freely licensed test pictures (7 people, 7 products, 6 logos; public domain or CC0, many from
Unsplash; before and after on the pull request that built this): the flat-background key gives clean edges on every
logo on a plain ground and on a product shot on white; the model gives clean edges on portraits against foliage, a
dark studio or a fence, and on products on tables. It is weakest on a person in dark clothes against a dark ground
(the clothes fade) and on a whole shop front (a scene has no one subject).

# The file viewer: blueprint

Derived from [file-viewer.md](../file-viewer.md). The spec decides; this file adds engineering precision. Paths are
relative to `packages/file-viewer/src` unless they say otherwise.

## Files

| File                                                       | Role                                                                                                                           |
| ---------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------ |
| `index.ts`                                                 | The `.` entry: `LazyFileViewer` (`lazyPanel`) and the contract's types. Imports nothing else.                                  |
| `types.ts`                                                 | `ViewerFile`, `FileViewerActions`, `FileViewerProps`.                                                                          |
| `FileViewer.tsx`                                           | The modal, which file is shown, its state, the keys, the layers, and where each part stands.                                   |
| `frame.ts`                                                 | What a file's view asks of the viewer around it (`useFrame`): its slots, its state, its layers, its keys.                      |
| `layout.ts`                                                | `useViewerLayout()`: phone, tablet, wide, touch.                                                                               |
| `chrome/*`                                                 | The top bar, the phone's bar, the ⋯ menu, Details, the strip, the cards, the loading face, the find bar, and the tool buttons. |
| `image/ImageView.tsx`                                      | An image, on `@liveworkspace/ui/viewer-parts`' stage.                                                                          |
| `pdf/PdfView.tsx`, `PdfPage.tsx`, `PdfThumbs.tsx`          | A PDF's scroll, one page, the thumbnails.                                                                                      |
| `pdf/use-pdf.ts`                                           | Opens the document, its progress, its failure, and a fresh address.                                                            |
| `pdf/pdfjs.ts`, `pdf.worker.ts`                            | PDF.js loaded and its worker made. The only module that names `pdfjs-dist`, reached by `import()` alone.                       |
| `pdf/page-layout.ts`, `find.ts`, `links.ts`, `use-find.ts` | Pure: where each page stands; matches; which links are links. The find's state.                                                |
| `media/*`                                                  | `use-player.ts` (one `<video>` or `<audio>`), the scrubber, the two views, `wave.ts`.                                          |
| `text/*`                                                   | `scan.ts` (colours), `rows.ts` (rows and blocks), `TextView.tsx`.                                                              |
| `describe/index.ts`                                        | The `./describe` entry: `describeFile`. Imports `pdf/pdfjs.ts` by `import()` alone, and no React.                              |

## Constants

| Name                | Value      | Why                                                                                                  |
| ------------------- | ---------- | ---------------------------------------------------------------------------------------------------- |
| `RANGE_CHUNK_BYTES` | 1 MiB      | PDF.js's `rangeChunkSize`: few requests, each checked. A file of up to two of them comes whole.      |
| `CANVAS_MAX_PIXELS` | 16,777,216 | The largest canvas every browser draws (iOS); a page past it is drawn at fewer pixels and stretched. |
| `REDRAW_MS`         | 150        | A zoom under way stretches what is drawn; it is drawn again once it rests.                           |
| `PDF_ZOOM_STOPS`    | 0.25 to 5  | Zoom In and Out go to the next stop.                                                                 |
| `FIT_SCALE_MAX`     | 1.25, 1.41 | A page opens no larger than this (the second from 1920 px), so its text reads at a page's size.      |
| `TEXT_BYTES`        | 1 MiB      | The text read.                                                                                       |
| `ROW_CHARS`         | 2,000      | A longer line goes on in the next row, with no number: no row is too long to draw.                   |
| `BLOCK_ROWS`        | 50         | Rows are drawn in blocks; only those near the screen are in the page.                                |
| `MATCHES_MAX`       | 10,000     | Matches kept; past it the count says "10,000+".                                                      |
| `SEEK_S`, `BACK_S`  | 5, 10      | The arrows' seek; Back 10.                                                                           |
| `CONTROLS_REST_MS`  | 2,500      | A playing video's controls go after this with nothing moved.                                         |
| `DESCRIBE_MS`       | 20,000     | `describeFile`'s limit; each step inside it stops with it.                                           |

## Layers and keys

- `FileViewer` holds a stack of layers (`useLayer(open, close)`): Escape closes the last one opened, else the viewer.
  In full screen Escape leaves full screen.
- `useViewerKeys` hands each key to the shown view's own handler first (`useFrameKeys`), then to the viewer's (the
  arrows). A key pressed inside `[data-player]` is the player's.
- Control+F and ⌘F open a view's Find; they are the one pair with a modifier the viewer takes, in the capture phase, and
  only while it is the top modal and the view has a Find.

## A view and its frame

- The top bar, the arrows, the phone's bar and Details stay mounted from file to file. A view puts its own tools in the
  bar through two slots (`tools` in the top bar, `lead` in the phone's) with `createPortal`, so its state stays its own.
- State for the file shown: `opening`, `ready`, or a failure (`broken`, `locked`, `offline`, `gone`), kept with the
  file's id so a late word about another file is nothing. A failure draws its card in the view's place; Try Again
  clears it and mounts the view anew.
- `failureOf(error)`: a `FileRefused` of status 0, 408, 429 or 5xx is `offline`; 401, 403, 404 and 410 are `gone`;
  anything else is `broken`.

## The PDF

- `getDocument({ url, rangeChunkSize, disableStream: true, disableAutoFetch: true, enableXfa: false, useSystemFonts:
true, disableWorkerRendering: true, useWasm: true, useWorkerFetch: false, BinaryDataFactory })` with a worker of its
  own, ended with the document. PDF.js 6 has no `eval` path. Its two image decoders (JBIG2, OpenJPEG) are the bundle's
  own assets, fetched only when a page holds such a picture. A browser whose worker won't start reads on the page.
- The pages' places: every page is taken to be the first one's size until it is read. When a size, the zoom or the
  stage's width changes, the point at the top of the screen stays where it was.
- Mounted: the rows within one screen of the one shown. A page that leaves cancels its drawing, sets its canvas to
  0 x 0 and calls `page.cleanup()`.
- Text layer: PDF.js's `TextLayer` over the canvas, transparent, `mix-blend-mode: multiply`. A match is a `<mark>`
  inside its spans.
- A page that fails to draw asks for a fresh address once (not within 30 seconds of the last) and opens the document
  again behind the pages shown.

## Text

- `scanCode(text, language)` reads left to right once and never goes back: comments, strings, numbers, words, keys.
  It writes `[start, end, kind]` triples; anything it does not know is plain. Time grows with length alone.
- Rows are `[start, end, line]`; blocks of `BLOCK_ROWS` are mounted near the screen, each block's height measured when
  it is drawn and estimated until then.
- React writes every character as a text node. Nothing in the package sets HTML.

## Defaults ledger

- FV1: a file that leaves the list closes the viewer; one not in it yet draws nothing (DEFAULTS.md).
- FV2: the phone's Find bar stands at the top of the stage, clear of the keyboard (DEFAULTS.md).
- FV3: a video with no size of its own yet is given 16:9 (DEFAULTS.md).

## Observability

- `console.warn('[file-viewer] …')` with the file's id for a failure, never its name or its address. The host tracks
  its own openings.

## Testing

- Pure: `page-layout`, `find`, `links`, `scan` (every language family, hostile input in linear time), `rows`, `wave`,
  `failureOf`.
- jsdom: each view over a fake client and a fake PDF.js; the menu, Details, view only, the layers' Escape, the keys, an
  address renewed, each card, the strip, the phone's bars; an HTML file shown as its source.
- `lazy-entry.test.ts`: the entry imports the lazy panel and the types alone; `pdfjs-dist` is named by `pdf/pdfjs.ts`
  and its worker alone and reached only through `import()`.
- The motion, touch-target, optical and contrast guards over the package's source.

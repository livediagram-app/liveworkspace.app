# PDF import: blueprint

Derived from [PDF import](../pdf-import.md). The spec decides; this file only adds engineering precision. Defaults are
ledgered in [DEFAULTS.md](DEFAULTS.md) and cited as `Dn`.

Scope, by file (under `apps/editor/lib/pdf-import/` unless marked):

| File                                                            | Role                                                                                                |
| --------------------------------------------------------------- | --------------------------------------------------------------------------------------------------- |
| `limits.ts`                                                     | Every number the import uses, named                                                                 |
| `errors.ts`                                                     | `PdfImportError`, `PdfImportFailure`, `pdfErrorMessage`                                             |
| `layout.ts`                                                     | Pure: `pdfTabKind`, `pdfRenderSize`, `slideSizeForPdf`, `articleSizeForPdf`, `fitInside`            |
| `alt-text.ts`                                                   | Pure: `pageAltText`, a page's extracted text as an alt text                                         |
| `build-tab.ts`                                                  | Pure: `buildPdfTab`, stored pictures into a tab of slide or article pages                           |
| `report.ts`                                                     | Pure: `pdfImportSummary` and `pdfImportReport`, the closing note and the report lines               |
| `pdfjs.ts`                                                      | The DOM half: PDF.js loaded, its workers made, a page drawn to a blob and its text read (`openPdf`) |
| `pdf.worker.ts`, `pdf-renderer.worker.ts`                       | The two module workers, each one PDF.js build module                                                |
| `index.ts`                                                      | `importPdfFile`: the whole import, file to tab, the one entry the editor imports lazily             |
| `lib/import-formats.ts`                                         | `'pdf'` in the formats; `pdfKindFor(tab)`: the tab's own kind, or `'choose'` on an empty tab        |
| `lib/drop-import-hint.ts`                                       | A `.pdf` dropped on the canvas points to Import                                                     |
| `hooks/persistence/useTabImport.ts`                             | `importFileIntoActiveTab('pdf', file, onStage, { pdfKind })`                                        |
| `components/dialogs/FileImportPanel.tsx`                        | The PDF copy, the **Pages become** switch, the `pages` stage                                        |
| `components/dialogs/ImportTabDialog.tsx`                        | The PDF card and icon; the report shown for a summary                                               |
| `../packages/workbench/src/components/dialogs/ImportReport.tsx` | An optional `summary` line under **Import complete**                                                |

Only `pdfjs.ts`, the workers and the panel touch the DOM; `index.ts` reaches PDF.js only through the `open` it is
handed (the real one by default), so every other module runs in Node under Vitest with PDF.js mocked.

## Domain and naming

| Term           | Identifier         | Meaning                                                                                          |
| -------------- | ------------------ | ------------------------------------------------------------------------------------------------ |
| File format    | `FileImportFormat` | `'word' \| 'powerpoint' \| 'pdf'`, the card chosen                                               |
| Kind choice    | `PdfKindChoice`    | `'auto' \| 'slide' \| 'article'`: the switch (**Match the PDF**, **Slides**, **Article**)        |
| Tab's PDF kind | `PdfTabKind`       | `'choose' \| 'slide' \| 'article'` (`pdfKindFor(tab)`): an empty tab chooses, others keep theirs |
| Page kind      | `PdfPageKind`      | `'slide' \| 'article'`, what the import makes                                                    |
| PDF document   | `PdfSource`        | `{ numPages, page(n), destroy() }`, what `openPdf` hands back                                    |
| PDF page       | `PdfSourcePage`    | `{ widthPt, heightPt, text(), render(width, height), release() }`                                |
| Page picture   | `PdfPagePicture`   | `{ widthPt, heightPt, alt, outcome }`, one page drawn and stored                                 |
| Stage          | `FileImportStage`  | adds `{ stage: 'pages', done, total }`                                                           |
| Failure        | `PdfImportFailure` | `too-large`, `not-a-pdf`, `password`, `too-many-pages`, `too-large-for-tab`                      |

## Constants and configuration

| Constant                | Value                             | Provenance                                      | Safe range      |
| ----------------------- | --------------------------------- | ----------------------------------------------- | --------------- |
| `PDF_MAX_FILE_BYTES`    | `50 * 1024 * 1024`                | Spec: as every import (`OFFICE_MAX_FILE_BYTES`) | 10 MB to 100 MB |
| `PDF_MAX_PAGES`         | `MAX_PAGES` (100)                 | Spec: a tab's page cap                          | shared          |
| `PDF_RENDER_SCALE`      | `2`                               | Spec: twice the page's size on screen           | 1 to 3          |
| `PX_PER_PT`             | `96 / 72`                         | CSS px per PDF point                            | fixed           |
| `PDF_MAX_EDGE_PX`       | `IMPORT_IMAGE_MAX_EDGE_PX` (2048) | Spec: the pipeline's longest side               | shared          |
| `PDF_SIGNATURE_WINDOW`  | `1024`                            | D77: where `%PDF-` must start                   | 8 to 4,096      |
| `PDF_STORE_CONCURRENCY` | `IMPORT_IMAGE_CONCURRENCY` (3)    | Spec: three stored at once                      | shared          |
| `PDF_ALT_ELLIPSIS`      | `…`                               | Spec                                            | fixed           |

## Behaviour and state

`importPdfFile(file, deps)`, never throws:

1. `file.size > PDF_MAX_FILE_BYTES` → `too-large`, unread.
2. Read the bytes; stage `reading`. No `%PDF-` in the first `PDF_SIGNATURE_WINDOW` bytes → `not-a-pdf` (PDF.js is not
   loaded for a file that is plainly not a PDF).
3. `deps.open(bytes)` (default: `openPdf` from `pdfjs.ts`, imported dynamically). A `PdfImportError` it throws is
   the failure; anything else is `not-a-pdf`.
4. `numPages > PDF_MAX_PAGES` → `too-many-pages` with the count. `numPages === 0` → `not-a-pdf`.
5. Page 1's size decides the page kind: `pdfTabKind(choice, fixed, first)`: a fixed kind wins; else `slide` or
   `article` as chosen; else `auto`: `widthPt > heightPt` → `slide`, otherwise `article` (square is portrait, D78).
6. The session is made (`deps.createSession()`); stage `pages` `{ done: 0, total }`.
7. For each page in order: `page.text()` is kept, and `pageAltText` of it is the alt; `pdfRenderSize(widthPt, heightPt)` → `page.render(w, h)`
   → a blob; `page.release()`; the blob is handed to `session.store({ kind: 'blob', blob, name: 'page-n.webp' },
{ width: w, height: h })` without awaiting; when three stores are in flight drawing waits for one. Each store's
   settling bumps `done`. Between pages the loop yields a macrotask (`setTimeout(0)`), so input is handled.
   A page that fails to draw or read is `{ ok: false, failure: 'unsupported' }` (D79): the import goes on.
8. A page that would not open has no size: it takes the first opened page's, which also decides the kind (D81).
   `buildPdfTab(pictures, kind, tabName)`; its saved size over `MAX_TAB_BYTES` (cloud only) → `too-large-for-tab`.
9. Always: `source.destroy()` (terminates the workers) in a `finally`.
10. On a slide tab, each page with text gives `{ pageId, notes: pageNotesText(text, pdfNotesRoom(n)) }` (D82).
11. `{ ok: true, tab, slides?, summary: pdfImportSummary(n), failures: pdfImportReport(outcomes) }`. `useTabImport`
    hands `slides` to the Slide Deck (`onSlidesImported`, as a PowerPoint's notes), in the same import.

`buildPdfTab`:

- **Slides**: `size = slideSizeForPdf(first)`; `n` pages `newSlidePage(nextPageId(pages), size)`; `articles: {}`.
- **Article**: a blank tab whose first page is `{ id, orientation, size: articleSizeForPdf(first) }`, made an article
  with `withPageKindChosen(…, 'article', flow)`, its flow replaced by one empty paragraph, then
  `withArticlePageCount(tab, flow, n)`. `orientation` is the first page's (`landscape` when `widthPt > heightPt`).
- Laid out (`layOutPages`), page `i`'s image is `fitInside(page.rect, widthPt, heightPt)` (contain, centred, whole
  px): `{ type: 'image', imageId, naturalWidth, naturalHeight, alt?, aspectLocked: true }`, `imageId: null` when the
  outcome is a failure.
- `name: tabName.trim() || 'Imported'`, `templateChosen: true`, a fresh tab id.

`articleSizeForPdf`: the ratio long/short of the first page against A4's (`1123/794`) and Letter's (`1056/816`); the
nearer wins, A4 on a tie. `slideSizeForPdf`: 16:9 against 4:3 by the same ratio, `slide` on a tie (as
`slideSizeFor` in office import).

`pdfRenderSize(wPt, hPt)`: `s = PX_PER_PT * PDF_RENDER_SCALE`; `w = wPt * s`, `h = hPt * s`; when
`max(w, h) > PDF_MAX_EDGE_PX` both scale by `PDF_MAX_EDGE_PX / max(w, h)`; rounded, at least 1.

`pageAltText(text)`: white-space runs to one space, trimmed; within `IMAGE_ALT_MAX` it is kept; past it, cut at the
last space before `IMAGE_ALT_MAX - 1` characters (or at that length when no space) and `…` added; then
`cleanImageAlt`. Empty → no `alt`.

`pageNotesText(text, max)`: lines kept, white space within a line to one space, empty lines dropped, joined by line
breaks; past `max`, cut at the last white space and `…` added. `pdfNotesRoom(n) = min(PDF_NOTES_PAGE_MAX,
floor(PDF_NOTES_BUDGET / n))` (2,000 and 64,000, D82).

### pdfjs.ts

- Loads the legacy build of PDF.js (D80) by dynamic import, once.
- Per document: `workerPort = new Worker(new URL('./pdf.worker.ts', import.meta.url), { type: 'module' })`; where
  `OffscreenCanvas` exists, `rendererPorts = [new Worker(new URL('./pdf-renderer.worker.ts', …))]`, else `[]` (PDF.js
  then draws on the page). Both are terminated by `destroy()`.
- `getDocument({ data: bytes, useSystemFonts: true, useWasm: true, useWorkerFetch: false, BinaryDataFactory:
PdfBinaryData, stopAtErrors: false, enableXfa: false })`; no password callback.
- `PdfBinaryData` (D83): PDF.js's worker asks the page for a decoder's bytes; `fetch({ kind: 'wasmUrl', filename })`
  answers `jbig2.wasm` and `openjpeg.wasm` from `PDF_WASM_FILES`, each a `new URL('pdfjs-dist/wasm/…',
import.meta.url)` the bundler emits as its own hashed asset; anything else (CMaps, standard fonts, `qcms_bg.wasm`)
  is refused and PDF.js goes on without it.
  A rejection named `PasswordException` → `password`; `InvalidPDFException` → `not-a-pdf`.
- `page(n)`: `getPage(n)`, its viewport at scale 1 (rotation applied) is `widthPt` x `heightPt`. `text()` joins
  `getTextContent()` items' `str`, a space between items and a line break for `hasEOL`. `render(w, h)`: a
  `<canvas>` of `w` x `h`, drawn with the viewport at `w / widthPt`, `background: 'white'`, then
  `canvas.toBlob('image/webp', IMPORT_IMAGE_WEBP_QUALITY)`; the canvas is released (width and height 0) after.

## Interfaces and contracts

```ts
type PdfImportDeps = {
  tabName: string;
  offline: boolean;
  kind: PdfKindChoice;
  fixedKind: PdfPageKind | null;
  createSession: () => Promise<ImportImageSession>;
  onStage?: (stage: FileImportStage) => void;
  open?: (bytes: Uint8Array) => Promise<PdfSource>;
};
type PdfImportResult =
  | { ok: true; tab: Tab; slides?: PdfSlideNotes[]; summary: string; failures: ReportLine[] }
  | { ok: false; failure: PdfImportFailure; count?: number };
```

`ImportOutcome`'s `done` gains `summary?: string`; the dialog shows the report when there is a summary or a failure.
`ImportReport` gains `summary?: string`, a line under its heading.

## Data and persistence

No new field. The tab is an ordinary tab of slide or article pages holding image elements; the pictures are gallery
images (or `data:` URLs offline) like any upload.

## Errors and edge cases

- Every failure in the spec's table, named; the panel shows `pdfErrorMessage(failure, count)`.
- A page that will not draw or read: a placeholder, counted in the report as `unsupported` (D79).
- A PDF of zero pages (malformed): `not-a-pdf`.
- A store's failure: a placeholder and a report line by the pipeline's failure, as Word's.
- The dialog closed mid-import: the import finishes and replaces the tab (D68).

## Security and trust

- PDF.js is given bytes only (`data`), never a URL; `enableXfa: false`; no scripting module is loaded.
- Both workers are served from the editor's own `/_next/` and allowed by the Trusted Types `default` policy
  ([Trusted Types](../../016-platform/trusted-types.md) "Our web workers"); PDF.js is handed ready workers
  (`workerPort`, `rendererPorts`), so it never builds a worker URL itself. PDF.js's font loading uses `FontFace`
  with bytes, no sink.
- No JBIG2, JPEG 2000 or ICC WebAssembly is shipped (`wasmUrl` unset), so no binary asset joins the licences page's
  embedded works.

## Performance and limits

- PDF.js is reached only from `pdfjs.ts`, which only `index.ts` imports dynamically, which only `useTabImport`
  imports dynamically: none of it is in the first load (`pdf-import-lazy.test.ts`).
- Worst case: 100 pages at 2048 px, three in flight: about three WebP blobs of 0.2 to 1.5 MB held at once, plus one
  canvas of 2048 x 2048 x 4 bytes (16 MB) at a time.

## Presentation and UX

- The PDF card: "PDF", "A .pdf from anywhere. Becomes one picture per page.", a red-accented `pdf` file badge.
- `FileImportPanel` for `pdf`: drop line "Drop a PDF here", touch "Choose a PDF", reading "Reading the PDF…",
  footnote "Each page becomes a picture; its words become the picture's description.", accept
  `.pdf,application/pdf`, a page glyph with a folded corner.
- The switch (only when `pdfKind === 'choose'`): a `SegmentedRadio` labelled **Pages become**, options **Match the
  PDF**, **Slides**, **Article**, above the drop area, with its label left and the hint "Landscape pages make
  slides, portrait pages an article." under it; disabled while busy.
- Stage line for `pages`: "Making pictures (3 of 40)…" (`done + 1`, capped at `total`).
- The report: "Import complete", then the summary in the body text colour, then the failure lines.

## Accessibility

- The switch is a `radiogroup` named **Pages become**, its options `radio`s.
- The stage line is inside the existing `aria-live="polite"` region.
- The report is a `status`; **Done** takes focus.
- Every picture carries its page's text as `alt`.

## Observability

`[pdf-import]` logs (`debugLog`): `opened` (`pages`), `refused` (`failure`, `count`), `page-failed` (`page`),
`built` (`bytes`, `pages`, `kind`). Each picture's outcome is logged by the pipeline as `[import-images]`.

## Testing

| Rule                                                          | Test                            |
| ------------------------------------------------------------- | ------------------------------- |
| Kind by tab, choice and first page                            | `layout.test.ts`                |
| Render size 2x, capped at 2048                                | `layout.test.ts`                |
| Nearest slide and paper size; contain fit                     | `layout.test.ts`                |
| Alt text cut at a word with an ellipsis                       | `alt-text.test.ts`              |
| Slide and article tabs, placeholders, page count              | `build-tab.test.ts`             |
| Over 50 MB, not a PDF, password, over 100 pages, too big      | `index.test.ts` (PDF.js mocked) |
| Three stores in flight at most; progress; a failed page       | `index.test.ts`                 |
| Messages                                                      | `errors.test.ts`                |
| Summary and report lines                                      | `report.test.ts`                |
| PDF.js wiring: workers, password and invalid mapping, drawing | `pdfjs.test.ts` (PDF.js mocked) |
| Offered formats and the PDF kind of a tab                     | `import-formats.test.ts`        |
| A dropped `.pdf`                                              | `drop-import-hint.test.ts`      |
| Panel copy, switch, stage                                     | `FileImportPanel.test.tsx`      |
| Card, report with summary                                     | `ImportTabDialog.test.tsx`      |
| Hook routes `pdf`, passes the kind, tracks `PDF`              | `useTabImport.pdf.test.ts`      |
| PDF.js stays out of the first load                            | `pdf-import-lazy.test.ts`       |

## Assets and external resources

- `pdfjs-dist` 6.5.438 (Apache-2.0, Mozilla), its legacy build (`build/pdf.mjs`, `pdf.worker.mjs`,
  `pdf.renderer.mjs`). Listed on the licences page by the generator from the editor's client output, with its
  `LICENSE`. Its optional `@napi-rs/canvas` (a Node canvas) is not installed (`ignoredOptionalDependencies`), as it
  would only serve Node.

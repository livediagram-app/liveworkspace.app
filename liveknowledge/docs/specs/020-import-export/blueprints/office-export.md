# Word export: blueprint

Derived from [Word export](../office-export.md). The spec decides; this file only adds engineering
precision. Defaults are ledgered in [DEFAULTS.md](DEFAULTS.md) and cited as `Dn`.

Scope, by file (under `apps/editor/lib/office-export/` unless marked; the `../packages/office-files` ones are
`@liveworkspace/office-files`, one copy for livedocuments and liveknowledge, liveworkspace/docs/specs/013-export/office-files.md):

| File                                              | Role                                                                                                         |
| ------------------------------------------------- | ------------------------------------------------------------------------------------------------------------ |
| `../packages/office-files/src/ooxml.ts`           | `writeOoxmlPackage`: content types, relationships, core and app properties, then the zip                     |
| `../packages/office-files/src/ooxml-colour.ts`    | `ooxmlColour`: a CSS colour as six hex digits and an alpha, `NO_PAINT`, or null; `fontFaceName`              |
| `../packages/office-files/src/ooxml-fonts.ts`     | `officeFace`: a face's family, pitch and safe `altName`; `fontTableXml` (Word); `pitchFamilyOf` (PowerPoint) |
| `../packages/office-files/src/ooxml-theme.ts`     | The deck's theme part: `themeFontsOf` (minor, major) and `themeXml`; Word carries none                       |
| `docx-build.ts`                                   | `buildDocx`: the tab's articles into blocks, each zone an image                                              |
| `docx-styles.ts`, `docx-body.ts`                  | Styles, numbering, settings and footer; the body's paragraphs, runs, links and images                        |
| `docx-write.ts`                                   | `writeDocx`: the document as a `.docx`                                                                       |
| `page-drawer.ts`                                  | `pageDrawer`: pictures of some of a page's elements, or its background, as PNG bytes                         |
| `../packages/office-files/src/progress.ts`        | `ExportProgress`, `ExportCancelled`, `yieldToBrowser`                                                        |
| `summary.ts`                                      | The card offered (`officeFormatFor`), the panel's copy, `slideOfPage`                                        |
| `index.ts`                                        | `exportOfficeFile`: tab to file, the panel's one entry                                                       |
| `test-tabs.ts`                                    | Fixture tabs: every element kind, every block kind, long decks and articles; a fake drawer                   |
| `components/dialogs/office/OfficeExportPanel.tsx` | The panel, loaded lazily with the writers                                                                    |
| `components/dialogs/office/useOfficeExport.ts`    | The making: progress, Cancel, failure, download, telemetry                                                   |
| `lib/export-tab-canvas.ts`                        | `renderTabToCanvas` takes `only` (element ids) and `crop` (a canvas rect)                                    |

Only `page-drawer.ts` and the panel touch the DOM; every other module runs in Node under Vitest.

## Domain and naming

| Term       | Identifier            | Meaning                                                                                   |
| ---------- | --------------------- | ----------------------------------------------------------------------------------------- |
| Format     | `OfficeFormat`        | `'docx'`, the card chosen                                                                 |
| Drawer     | `PageDrawer`          | `{ region(page, ids, rect), background(page) }` → PNG bytes                               |
| Placement  | `SlidePlacement`      | `{ emuPerPx, ox, oy }`: canvas px to slide EMU, the page fitted and centred               |
| Deck       | `PptxDeck`            | `{ title, cx, cy, slides }`, each slide a background, items in paint order, notes, hidden |
| Item       | `PptxItem`            | `PptxShape` (a text box, a preset or a custom outline) or `PptxPicture`                   |
| Word block | `DocxBlock`           | An `ArticleBlock` without its zone, or `DocxImage` (`png`, size, `wrap`, `align`)         |
| Look       | `DocxLook`            | The article style resolved: faces, sizes in px, six-digit colours, rules, page numbers    |
| Failure    | `OfficeExportFailure` | `draw`, `gone`, `failed`                                                                  |

## Constants and configuration

| Constant           | Value | Where            | Why                                                     |
| ------------------ | ----- | ---------------- | ------------------------------------------------------- |
| `PICTURE_SCALE`    | 2     | `page-drawer.ts` | Pictures at the PNG export's resolution (D71)           |
| `BACKGROUND_SCALE` | 1     | `page-drawer.ts` | A whole-page picture, as a JPEG, stays tens of KB (D71) |
| `DOCX_EMU_PER_PX`  | 9,525 | `docx-body.ts`   | Word's 96 dpi pixel                                     |
| `TWIPS_PER_PX`     | 15    | `docx-styles.ts` | Word's spacing and page units                           |
| `LIST_LEVELS`      | 5     | `docx-styles.ts` | The article's list levels, 0 to 4                       |

## Behaviour and state

### `buildDocx(input, drawer, progress)` → `DocxDocument`

`articleFlowsInOrder(tab)` (the page row's order); a page break between articles. Every non-zone block passes
through; a zone becomes a `DocxImage` of `zoneMemberIds` drawn in `zoneCanvasRect`, or nothing when it was never laid
out. The page is the first article page's size; the look is `docxLook(style, themeAccent)`.

### `writeDocx(doc)`

Styles carry the look (Title, Subtitle, Heading 1 to 3 with outline levels, Quote, Code paragraph and character
styles, List Paragraph, Hyperlink). Lists use two abstract numberings, bullets (•, ◦, ▪ in the accent) and numbers
(1, a, i); each numbered run gets its own `w:num` restarting at 1 (D74). To-dos are list paragraphs led by ☐ or ☒
(D75). Empty headings and empty non-body paragraphs are left out (D73). A wrapped zone is a `wp:anchor` with
`wrapSquare`; an inline one an inline picture in its own aligned paragraph. A footnote run (`fn`) is one
`w:footnoteReference` per reference in the FootnoteReference style, its id the note's place in `word/footnotes.xml`
(ids from 1, after the separator notes -1 and 0), the note one FootnoteText paragraph; the part, its relationship and
the settings' `w:footnotePr` are written only when the article has a footnote.

### `exportOfficeFile(input, progress)` → `OfficeExportResult`

Never throws. No pages → `gone`; `DrawRefused` (a canvas read refused or a null blob) → `draw`; `ExportCancelled` →
`{ cancelled: true }`; anything else → `failed` (logged with `console.warn`).

## Interfaces and contracts

- `ExportTabDialog` takes `deck?: Deck`, passed from `EditorTabDialogs` as `slideDeck?.deck`. Its `Format`
  (`export-formats.ts`) gains `'pptx' | 'docx'`; `PAGES_FORMATS` lists them after `gif`, filtered by `officeFormatFor(pages)`. The dialog loads
  the images for the PowerPoint and Word cards as for the image formats and hands them to the panel
  (`render`), with the first page's preview SVG.
- `renderTabToCanvas(tab, { only, crop })`: with `only`, only those elements are drawn and the page's paper,
  background, motion and pattern are not; with `crop`, the canvas is exactly that rect at the scale.
- `@liveknowledge/document` re-exports `borderOf` and `finishOf` from `svg-render`.

## Data and persistence

Nothing is stored. The file is made in memory and downloaded.

## Errors and edge cases

| Case                                      | Handling                                              |
| ----------------------------------------- | ----------------------------------------------------- |
| A canvas read refused, `toBlob` null      | `draw`                                                |
| The tab's pages gone                      | `gone`                                                |
| Anything else thrown                      | `failed`                                              |
| Cancel, or the dialog closed              | Aborted at the next slide or zone; nothing downloads  |
| An element wholly off its page            | Left out of the slide                                 |
| A zone never laid out                     | Left out of the document                              |
| Notes or text with characters XML forbids | Stripped (`xmlText`)                                  |
| A link that is not http, https or mailto  | Never in an article (the article refuses it on entry) |
| A page of another shape than the deck's   | Fitted inside the deck's slide, centred               |

## Security and trust

Nothing leaves the device. Everything written is escaped by `xmlText`; relationship targets are our own part names
or the article's links (already `isSafeArticleHref`), written `TargetMode="External"`.

## Performance and limits

- **Chunk**: the panel and writers are one lazy chunk, `import('./office/OfficeExportPanel')` from the dialog: 42.1 KB
  minified, 15.8 KB gzip (esbuild, the packages the editor already loads left out). The dialog's own chunk gains
  only `summary.ts` and the two card icons.
- **Build and write**, pictures faked (`office-export.perf.test.ts` holds a 200 ms CPU budget each): a 50-slide deck
  (five elements a slide, one a picture) in about 100 ms, a 292 KB file; a 30-page article (a heading, five
  paragraphs, a list item and a zone a page) in 45 to 60 ms, a 115 KB file; measured on a loaded machine (load 16).
- **Pictures** dominate in the browser: each is one `renderTabToCanvas` call at 2x and one PNG encode, the image
  export's own cost per element. They run one at a time with a yield between slides or zones, so the editor stays
  responsive. In Chrome (headless), the six-slide pitch template (20 pictures, a gradient background) took 0.44 to
  0.70 s from Download to the file, 930 KB: about 0.1 s a slide.
- **Backgrounds are JPEG** (quality 0.9): the template's gradient was a 1.43 MB PNG and is a 15 KB JPEG. A picture the
  deck repeats (the same background on every slide) is one media part (`MediaStore`: FNV-1a over the bytes, then a
  full comparison), so a 50-slide deck on one background stores it once.

## Presentation and UX

- The card: **Word** (a page chip in blue, `DOCX`). PowerPoint export is deleted (Work Tracker 1596).
- The panel: `BackBar` ("All Formats" › PowerPoint / Word); the preview box (h-48, the image formats' own); a
  slate-50 box with the summary line (semibold) and the "What stays editable" list, each line led by a brand
  `CheckIcon`; the error box; the footer row: the progress bar and **Cancel** while making, then the primary
  **Download PowerPoint** / **Download Word**, disabled until the preview's images are loaded.

## Accessibility

- The list is a `<ul aria-label="What stays editable">`; the progress bar is `role="progressbar"` with
  `aria-valuenow`, labelled "Making the deck…" / "Making the document…"; the error is `role="alert"`.
- The back bar is disabled while making, so focus stays on Cancel and Download.

## Observability

`debugLog('[office-export]', 'made', { format, pages, bytes, ms })` and `'cancelled'`; a failure is
`console.warn('[office-export] failed', failure, error)`.

## Testing

| Rule                                                  | Test                              |
| ----------------------------------------------------- | --------------------------------- |
| Every block kind, read back by the Word import        | `docx.test.ts`                    |
| Numbering runs, wraps, articles in order, look        | `docx.test.ts`                    |
| Entry, drawer, errors, cancel                         | `index.test.ts`                   |
| `only` and `crop`                                     | `export-tab-page-motion.test.ts`  |
| 50-slide and 30-page budgets                          | `office-export.perf.test.ts`      |
| Cards by kind, panel copy, progress, download, Cancel | `ExportTabDialog.office.test.tsx` |

The fixture files were also opened with python-pptx and python-docx and rendered by Quick Look while building.

## Assets and external resources

No dependency is added: the zip is `@liveworkspace/workbench/lib/zip-writer`'s, the XML our own strings.

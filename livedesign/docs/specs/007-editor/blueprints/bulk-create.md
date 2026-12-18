# Bulk Create: blueprint

Derived from [bulk-create.md](../bulk-create.md). Paths are relative to `livedesign/` unless they start `../`.

## Domain and naming

| Spec term | Identifier                                                                                        |
| --------- | ------------------------------------------------------------------------------------------------- |
| data      | `BulkData = { name, columns: string[], rows: string[][], source: 'sheet' \| 'csv', extentRows? }` |
| field     | an entry of `Page.bulkFields: Record<ElementId, string>`; `BulkTarget` an element that may be one |
| template  | the page whose id is `templateId`                                                                 |
| run       | `useBulkRun`'s `create()`                                                                         |
| made page | `BulkMadePage = { id, row, name, elements }`                                                      |
| overflow  | `BulkFinding = { kind: 'overflow' \| 'picture', row, pageId, column }`                            |

## Where it lives

| Piece                                                   | Path                                                                                                                                                            |
| ------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| CSV reader (moved, shared)                              | `../packages/model-core/src/csv.ts` (`parseCsv`, `CsvRecord`); explorer's people import reads it                                                                |
| Data: columns, rows, limits                             | `packages/design/src/bulk-data.ts`                                                                                                                              |
| Fields and targets, a row into elements, the pages edit | `packages/design/src/bulk-create.ts`                                                                                                                            |
| `Page.bulkFields` read                                  | `packages/design/src/page.ts` (`parseBulkFields`); dropped on a copy in `page-content.ts`                                                                       |
| `MAX_PAGES` 600                                         | `packages/design/src/page-sizes.ts`                                                                                                                             |
| Page edits: set a field, add the pages                  | `apps/live/hooks/editor/bulk-create-edits.ts`, composed by `page-edits.ts` as `edit.bulk`                                                                       |
| The Tools row                                           | `apps/live/components/bulk-create/bulk-create-tools-item.tsx`, mounted by `CanvasChrome`                                                                        |
| The view                                                | `apps/live/components/bulk-create/BulkCreateToolView.tsx` and its parts in that folder                                                                          |
| Sheet reading                                           | `BulkSheetPicker.tsx` (`indexClient.listItems`, `listSheets`, `readPlanRecords`)                                                                                |
| The run                                                 | `useBulkRun.ts`; pictures `bulk-pictures.ts`; fit and overflow `bulk-fit.ts`                                                                                    |
| Preview                                                 | `useBulkPreview.ts` over `lib/drag-preview.ts` (`setLocalPreview`, `clearLocalPreview`)                                                                         |
| Chips                                                   | `BulkFieldChips.tsx` in `CanvasElementsLayer`, reading `bulk-create-open.ts`                                                                                    |
| Export                                                  | `bulk-export.ts` over `lib/export-pages.ts` `exportPages`                                                                                                       |
| Icon                                                    | `../packages/ui/src/icons/actions.tsx` `BulkCreateIcon` (lucide `stamp`)                                                                                        |
| Relay too large                                         | `apps/live/app/design/[id]/tab-save-flow.ts`, `room-op-receive.ts`; `../packages/api-schema/src/tab-delta.ts`; `../packages/workbench/src/lib/api/tab-saved.ts` |

## Behaviour and state

- **The row** (`useBulkCreateToolsItem`): present when `can.level === 'edit'`, not `isReadOnly`, not
  `isStructureReadOnly`, the tab neither locked nor connected, `pagesMode.edit` present, and the tab's kind is not
  `photo` or `model`. `group: 'automate'`, `id: 'bulk-create'`, `keepOpen: true`, no `pinnedByDefault`.
- **Open state** (`bulk-create-open.ts`): a module store `{ tabId, templateId, columns } | null`, set by the view
  while mounted, read by the chips; cleared on unmount.
- **Data** (`BulkData`): `bulkDataFromTable(name, source, header, body)` trims header cells, names a blank one
  `Column <letter>`, numbers repeats (`Name 2`), cuts to `BULK_COLUMNS_MAX` columns and each value to `BULK_VALUE_MAX`,
  pads short rows with `''` and drops rows with no non-blank cell. `bulkDataFromCsv(name, text)` reads `parseCsv`:
  the first record is the header. A Sheet's read is `bulkDataFromTable(name, 'sheet', read.fields, records.values)`.
  `bulkDataRefusal(data)`: `'empty'` (no header), `'no_rows'`, `'too_many'` (`rows.length` or `extentRows` past
  `BULK_ROWS_MAX`), else null.
- **Sheet extent**: `extentRowsOf(a1)` reads the last row number of an `A1:D61` extent (a left to right scan, no
  pattern) less one header row; `null` for anything else. Past the cap the Sheet is refused unread.
- **Targets** (`bulkTargets(tab, templateId)`): the elements on the template (`elementIdsOnPage`) that are `text`, a
  `shape` or `sticky` drawing a standard label with words, or an `image`, sorted by `y` then `x`; each
  `{ id, kind: 'text' | 'picture', label }`.
- **Fields** (`bulkFieldsOf(tab, templateId)`): the page's `bulkFields` whose element is a target.
- **Set a field** (`bulkFieldSet(tab, pageId, elementId, column | null)`): `PageEdit`; refuses `unknown_page`,
  `locked`; drops the entry for `null`, removes `bulkFields` when empty, refuses past `BULK_FIELDS_MAX`
  (`'field_limit'`). One `commitTab`, tracked nowhere (a connection is a setting).
- **A row into elements** (`bulkRowElements(source, fields, columns, row, pictures)`): `source` the template's copy
  set (`pageCopySet`) duplicated with fresh ids (`duplicateElements`, dx 0); each field whose column is in `columns`
  takes `row[columns.indexOf(column)]`: a text target `label` = value, `richText` dropped; a picture target the
  stored picture `{ imageId, naturalWidth, naturalHeight }` from `pictures.get(value)`, `crop` dropped, else unchanged.
  Answers `{ elements, idMap }`.
- **Fit** (`bulk-fit.ts`, the app's: it measures with the DOM): `fitRowText(el, template, measure)` hugs a hugging
  text with `hugTextSize` keeping its alignment edge (`textAlignX` left keeps `x`, right keeps `x + width`, centre
  keeps the centre); `overflows(el, template, page)`: `textSize === 'scale'` → false; hugging → the hugged height
  exceeds the template's by more than 1 px, or the box runs past the page rect; fixed → `lintTab({ elements: [el] })`
  has a finding.
- **The pages edit** (`withBulkPages(tab, templateId, made)`): `PageEdit`; refuses `unknown_page`, `kind_not_offered`
  (photo or model), `page_limit` (`pages + made > MAX_PAGES`). New pages: the template less `id`, `locked`, `name`,
  `bulkFields`, `rowAt`, plus `name` (cut to `PAGE_NAME_MAX`, absent when blank), inserted after the template's unit;
  `withPages` moves the later pages and their content; each made page's elements move by its rect's centre less the
  template's and are appended in order. One `commitTab`, `onGoTo(first)`.
- **The run** (`useBulkRun`): `idle → pictures → building → done | failed | cancelled`. Pictures: distinct trimmed
  values of picture fields' columns, `isBulkPictureUrl` (an `http:` or `https:` URL, at most 2,048 characters) else a
  miss; downloaded with `downloadImage` (the image search's download: CORS, no credentials, no referrer, an `image/`
  type, at most the pipeline's 50 MB) and stored through `createBrowserImportImageSession` (one a run). Building:
  `BULK_BUILD_CHUNK` rows a frame (`requestAnimationFrame`, a timeout of 16 ms in tests). Then the size checks
  (`MAX_ELEMENTS_PER_TAB`, `tabDataBytes` against `MAX_TAB_BYTES`), then `edit.bulk.addPages`. Cancel sets a flag
  read between steps.
- **Preview** (`useBulkPreview`): on, `setLocalPreview(tabId, previewElements, tab.elements)` where the template's
  field elements carry row `n`'s values (ids unchanged, so nothing is added); pictures previewed from a data URL when
  `downloadImage` gives one (cached per URL for the session). Off, on unmount and on any input change:
  `clearLocalPreview()`.
- **Export** (`bulkExport(format, made)`): `exportPages({ tab, pages: laid out made pages, page: first, scope: 'all',
format, opts: { images: loadTabImages(tab, imageContext) } })`, `downloadBlob` as `<design> - <tab> - Bulk Create`.

## Interfaces and contracts

- `TabSavedOp.refetch?: true`; `tabSavedIsWellFormed` refuses any other `refetch`. `ZERO_DIGEST` is 64 `0`s.
- `announceTabSave(tabId, rev, room, digestOf, refetch = false)`.
- `prepareTabSave` answers `refetch: boolean`; `saveTabAndRelay` passes it on.
- `RoomConnectionOptions.resyncFromServer` takes `{ tabIds }`, as the room's narrowed changeset refetch does.

## Errors and edge cases

| Case                                  | Handling                                                                                      |
| ------------------------------------- | --------------------------------------------------------------------------------------------- |
| A field's element deleted             | `bulkFieldsOf` leaves it out; it is dropped on the next set                                   |
| A field's column not in the data      | amber row and chip; `bulkRowElements` leaves the element as it is                             |
| The template deleted while open       | the view falls back to the page someone is on                                                 |
| The tab changes kind or locks mid run | `addPages` refused by `withBulkPages` / `commitTab`; the view says "Couldn't make the pages." |
| Size past the tab's caps              | refused before committing, with the spec's sentence                                           |
| A picture URL repeated across rows    | downloaded and stored once                                                                    |
| Offline design                        | the pipeline embeds; its 8 MB budget makes later pictures misses                              |

## Security and trust

- A Sheet is read only through the index with the person's own token (`indexClient`); nothing is watched or stored
  beyond the made pages' values, which the Editor chose to put in the design.
- Picture URLs are fetched by the person's browser, `credentials: 'omit'`, `referrerPolicy: 'no-referrer'`; the bytes
  go through the pipeline's decode and re-encode (metadata stripped), never placed as a URL.
- CSV is parsed left to right (no backtracking pattern); a file past `BULK_CSV_MAX_BYTES` is refused unread.

## Performance and limits

- The build is linear in rows times template elements; 500 rows of 20 elements is 10,000 copies, built 25 rows a
  frame. Overflow uses `lintTab` on one element at a time (constant work each). The commit is one `commitTabs`.
- The tab's broadcast past the room's frame cap goes as `tab-saved { refetch }` (spec "Collaboration").
- `bulk-create.perf.test.ts`: `withBulkPages` with 500 made pages of 20 elements within `cpuBudgetMs(150)`.

## Presentation and UX

Copy as the spec gives it. The view is a column of three sections (`<section aria-labelledby>`), headings 11 px
uppercase slate as Link to Data's, rows `ROW`/`ROW_ON` as Link to Data's, the foot a `ToolFooter` with the primary
`ToolFooterButton` (Create, busy while running) and the reason line above it in 12 px slate (amber for a refusal).
Chips: 11 px semibold white on `brand-700` (`brand-600` in dark), 2 px by 6 px, rounded, held by `scale(1/zoom)` at
the element's top-left, amber-600 for a missing column.

## Accessibility

Native controls only; `aria-live="polite"` region for the spec's sentences; the stepper's buttons named "Previous
row" and "Next row" and disabled at the ends; the segmented toggle a radio group; chips `aria-hidden`.

## Observability

`[bulk] data read` (source, rows, columns), `[bulk] refused` (why), `[bulk] field set`, `[bulk] picture` (outcome per
URL, never the URL), `[bulk] run` (rows, pages, overflow, misses, ms), `[autosave] relay too large` (tabId, chars).

## Testing

| Rule                                                        | Test                                                               |
| ----------------------------------------------------------- | ------------------------------------------------------------------ |
| CSV reading                                                 | `../packages/model-core/src/csv.test.ts`                           |
| Columns, rows, refusals, extent                             | `packages/design/src/bulk-data.test.ts`                            |
| Targets, fields, a row into elements, the pages edit        | `packages/design/src/bulk-create.test.ts`                          |
| 500 pages fast                                              | `packages/design/src/bulk-create.perf.test.ts`                     |
| `bulkFields` read and dropped on copy                       | `packages/design/src/page.test.ts`, `page-content.test.ts`         |
| Fit and overflow                                            | `apps/live/components/bulk-create/bulk-fit.test.ts`                |
| Pictures                                                    | `apps/live/components/bulk-create/bulk-pictures.test.ts`           |
| The row's roles                                             | `apps/live/components/bulk-create/bulk-create-tools-item.test.tsx` |
| The view: CSV, sheet, fields, preview, create, result, keys | `apps/live/components/bulk-create/BulkCreateToolView.test.tsx`     |
| The run                                                     | `apps/live/components/bulk-create/useBulkRun.test.tsx`             |
| Relay too large                                             | `apps/live/app/design/[id]/room-op-tab-saved.test.ts`              |

## Constants and configuration

| Constant               | Value | Provenance                                   | Safe range  |
| ---------------------- | ----- | -------------------------------------------- | ----------- |
| `BULK_ROWS_MAX`        | 500   | the card                                     | 1 to 600    |
| `BULK_COLUMNS_MAX`     | 26    | plan records' fields                         | 1 to 26     |
| `BULK_VALUE_MAX`       | 1000  | spec                                         | 200 up      |
| `BULK_CSV_MAX_BYTES`   | 1 MB  | spec                                         | up to 5 MB  |
| `BULK_PREVIEW_ROWS`    | 3     | the card                                     | 1 to 10     |
| `BULK_FIELDS_MAX`      | 50    | spec                                         | 1 to 200    |
| `BULK_BUILD_CHUNK`     | 25    | one frame's work                             | 5 to 100    |
| `BULK_URL_MAX`         | 2048  | common URL bound                             | -           |
| `MAX_PAGES`            | 600   | pages-mode.md                                | 101 to 1000 |
| `ROOM_RELAY_MAX_CHARS` | 255 K | the room's 256 K frame cap less the envelope | -           |

## Defaults ledger

See DEFAULTS.md rows "Bulk Create".

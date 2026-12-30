> **Not in livesites's editor.** A site's pages are not made from a list. The rules stay for `packages/design`, which still holds them. See [Not in livesites](../002-project-scope/not-in-livesites.md).

# Bulk Create

Status: built, on review (Work Tracker 1936)

**Bulk Create** makes one page per row of a list from one template page: 60 name badges, 200 certificates, a card per
product. Without it each is a copy of the page edited by hand. It is a tool in the footer's Tools, under **Automate**
([footer-tools-menu.md](../../../../liveworkspace/docs/specs/004-index/footer-tools-menu.md)).

Thomas, 2026-12-18, going through the tools that would bring livesites the most, logged it for his review once built,
to decide whether to keep it. Until he has, its PR keeps `not-ready` with that step on its Owner checklist.

## Domain language

| Term             | Means                                                                                                                                                             |
| ---------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **data**         | The list the pages are made from: its **columns** (the first row's cells) and its **rows** (every row under it), all as text                                      |
| **source**       | Where the data comes from: a liveplanner **Sheet**, or **CSV** text pasted or uploaded                                                                            |
| **template**     | The page the made pages copy: its size, kind, background and every element on it. It is never changed by a run                                                    |
| **field**        | An element on the template connected to a column (`Page.bulkFields`): a **text field** (a text, a shape's or a sticky's words) or a **picture field** (a picture) |
| **run**          | One press of Create: one page per row, made once                                                                                                                  |
| **made page**    | A page a run made: a copy of the template carrying one row's values, a plain page from then on                                                                    |
| **overflow**     | A made page's text field whose words no longer fit its box by the box's own fit rules ("Fitting the words")                                                       |
| **picture miss** | A made page's picture field whose URL did not load: it keeps the template's picture                                                                               |

## Limits

| Limit                | Value   | Why                                                                         |
| -------------------- | ------- | --------------------------------------------------------------------------- |
| `BULK_ROWS_MAX`      | 500     | Thomas's cap a run (the card's decision); plan records answer 500 too       |
| `BULK_COLUMNS_MAX`   | 26      | Plan records' fields cap; A to Z                                            |
| `BULK_VALUE_MAX`     | 1,000   | Characters of one value kept: a certificate's citation, not a document      |
| `BULK_CSV_MAX_BYTES` | 1 MB    | 500 rows of 26 columns fit in far less                                      |
| `BULK_PREVIEW_ROWS`  | 3       | The card: preview the first three rows                                      |
| `BULK_FIELDS_MAX`    | 50      | Fields a template keeps; more than any page lays out                        |
| `BULK_BUILD_CHUNK`   | 25 rows | Rows built between frames, so 500 rows never hold the main thread long      |
| `MAX_PAGES`          | 600     | A tab's pages ([pages-mode.md](pages-mode.md)): a run of 500 and a template |

## Non-goals

- Live links between made pages and the data or each other: a run makes copies, once.
- AI filling or choosing the values.
- Columns that drive anything but words and pictures (colours, visibility).
- Pictures from anything but a public `http(s)` address the browser may read.

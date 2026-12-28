# Bulk Create

Status: built, on review (Work Tracker 1936)

**Bulk Create** makes one page per row of a list from one template page: 60 name badges, 200 certificates, a card per
product. Without it each is a copy of the page edited by hand. It is a tool in the footer's Tools, under **Automate**
([footer-tools-menu.md](../../../../liveworkspace/docs/specs/004-index/footer-tools-menu.md)).

Thomas, 2026-12-18, going through the tools that would bring livedesign the most, logged it for his review once built,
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

## Who may use it

- **Editors only.** Tools offers Bulk Create to someone who may change the design's structure (an Editor, the
  owner), never to a Participant, a Viewer or a link visitor who may only view, on a tab that is not locked and not
  connected ([Share roles](../013-workspace/share-roles.md)). There is no AI in it.
- **Page kinds.** A tab of logo, wireframe or blank pages offers it. A photo tab (each page is its picture) and a model
  tab (one model) do not.
- Signed out works too: CSV needs nothing, and a Sheet is read with the person's own access, as any guest's.

## In Tools

- **Automate**, after the app's other Automate tools. Its glyph is a stamp; its name **Bulk Create**, its line "A
  page per row, from one template page." It is not pinned by default, and may be pinned like any tool.
- It opens **inside Tools** and stays open while the canvas is used (`keepOpen`): pressing an element on the template
  page is how a field is connected, so a press outside Tools never closes it. Its close and Escape do.

## The view

One view in three parts, top to bottom, with Create pinned at its foot (footer-tools-menu.md "The main button stays
at the foot"). Until there is data or a field, the tool's explainer heads it: "A page per row", what it is for, and
its three steps.

### 1. Data

- **Sheet or CSV**, a segmented toggle; Sheet first.
- **Sheet**: the person's plans, most recent first, with a search (as Link to Data's), then the picked plan's Sheets.
  Picking a Sheet reads its rows with the person's own access through plan records
  ([plan-records.md](../../../../liveworkspace/docs/specs/004-index/plan-records.md), sheet sources' sibling on the
  same rules: a share code, a public link or an app acting for a person is refused). Its first row is the columns.
  Nothing is watched: the made pages are copies, so a later change to the Sheet changes none of them.
- **CSV**: a box to paste into ("Paste CSV, first row the column names") and **Upload CSV…** (a `.csv` or `.txt`
  file, at most 1 MB). It is read as RFC 4180, the shared reader (`@liveworkspace/model-core/csv`): commas, or the
  semicolons or tabs the first line holds more of, quoted fields, any line ends, a byte order mark dropped, blank
  rows skipped. An uploaded file is read in the encoding it was saved in (UTF-8, UTF-16 with its byte order mark, else
  Windows-1252), so its accents and currency signs are kept. Its first row is the columns.
- **The columns** are the first row's cells, trimmed: a blank one reads "Column B" (its letter), and a repeat gets
  " 2", " 3" after it, so each is one name. At most 26 columns are read; a value is cut at 1,000 characters.
- **Loaded**, the part folds to a summary: the source's name ("Badges · Sheet 1", or "Pasted CSV" / the file's name),
  "62 rows · 4 columns", the columns as chips, and **Change**, which opens the part again.
- **Refused, in plain words, with Create disabled:**
  - more than 500 rows (`BULK_ROWS_MAX`): "This list has 620 rows. Bulk Create makes at most 500 pages at a time: use
    500 rows or fewer." A Sheet's row count is read from its filled extent before its rows are, so a Sheet past the cap
    is refused without reading it;
  - no rows under the columns: "There are no rows under the column names.";
  - nothing to read (an empty box, an empty file): "Paste or upload a CSV with a row of column names first.";
  - a Sheet that could not be read: "Couldn't read this Sheet. Check you can open the plan, then try again."

### 2. Fields

- **The template** is the page someone is on as the tool opens (else the first page), named at the top ("Template:
  Page 1", or its name), with a **Template** menu of the tab's pages to pick another. A page that already holds
  fields is offered first, with its count.
- **The list** holds every element on the template that can take a column, in reading order (top to bottom, then
  left to right): a text, a shape or sticky with words, and a picture. Each row names it by its words ("Jane Doe"), or
  "Picture" for a picture, with its kind's glyph, and a **column menu**: "Not connected", then each column.
- **Pressing an element** on the template with the tool open selects it as ever, and its row in the list lights and
  scrolls into view, showing the columns as chips to press under it ("Connect to a column"). A press on a chip
  connects it; on its own column again disconnects it.
- **Saved on the template.** Each connection is one edit of the template page (`Page.bulkFields`, element id to
  column name), so it is undone like any edit, synced to everyone, and the next run (and anyone else's) reuses it.
  The template's elements are never changed. A connection to an element no longer on the page is dropped when read.
- **A connected element** shows a chip on the canvas, at its top-left corner, while the tool is open: the column's name
  in braces (`{Name}`), held at one size whatever the zoom, in the brand. A field whose column the data does not have
  shows its chip and its row in amber with "Not in this data": it is left as the template has it.
- **Empty states.** A template with nothing to connect: "Nothing on this page can take a column. Add a text or a
  picture to it." No fields yet: "Press a text or a picture on the page to connect it to a column."

### 3. Preview and Create

- **Preview**, a toggle under the list: while on, the template draws row 1's values in place, and **‹ Row 1 of 3 ›**
  steps through the first three rows (`BULK_PREVIEW_ROWS`). Nothing is saved or sent: it is this screen's own drawing
  of the template (the drag preview's local overlay), gone when Preview is turned off, the template or data changes, the
  tool closes, or Create is pressed. A picture field previews its row's picture when the browser can load it, else the
  template's.
- **Create N Pages** ("Create 1 Page") is the foot's main button. It is disabled, with the reason above it, until there
  is data within the cap and at least one field whose column the data has. It is also refused, with its reason:
  - the tab has no room: "This tab has room for 38 more pages." (a tab holds at most `MAX_PAGES`, 600);
  - the pages would make the tab too large to save (more than 10,000 elements, or past the tab's saved size): "These
    pages would make the tab too large to save. Use fewer rows, or fewer elements on the template."

### A run

1. **Pictures first.** Each distinct URL in the picture fields' columns is downloaded in the browser and stored
   through the import image pipeline ([Import image pipeline](../020-import-export/import-image-pipeline.md)), one
   session for the run: resized, deduped, uploaded to the person's gallery (embedded in an Offline design). A value
   that is not an `http` or `https` address, a download the site refuses (CORS) or that fails, a file that is not a
   picture, and every pipeline failure is a **picture miss**. The foot reads "Loading pictures 12 of 40…" with
   **Cancel**, which stops the run with nothing made.
2. **The pages, as one edit.** One page per row, in row order, right after the template, each a copy of the template
   (its kind, size, orientation, background and device; never its lock, name or fields) holding a copy of every element
   on it, with the row's values in its fields. Each is named from the row's first column (cut to 60 characters;
   blank leaves it unnamed, "Page 9"). The pages after the template move along, their content with them. It is one tab
   edit: one undo step takes the whole run away, and collaborators get the pages as any new pages (below). The
   pages are built a few rows at a time between frames, the foot reading "Making pages 120 of 200…", so the editor
   stays live; the edit lands once, when all are built.
3. **The view goes to the first made page.** Preview is off.

### Values into fields

- **Text field**: its words become the row's value as plain text (the element's whole-element formatting kept, any
  per-range formatting dropped). A blank value leaves the box empty.
- **Fitting the words.** A box that hugs its words (Fit or Wrap) is sized to them as the editor sizes one written in,
  keeping the edge its alignment holds (a centred box stays centred). A fixed box keeps its size; a box set to Scale
  fits its words by its size.
- **Overflow** (listed after the run): a fixed box whose words need more lines than it holds, or break a word across
  lines (the page lint's rule, [page-lint.md](../024-agents/page-lint.md)); a hugging box that grows taller than the
  template's box, or past the page's edge. A box set to Scale never overflows.
- **Picture field**: the stored picture, its box, crop shape and look kept (the template's crop is dropped, as it was
  cut for the template's picture, and so is its alt text, which described it). A picture miss keeps the template's picture.

### After a run

The view shows what the run made, in place of the fields:

- "Made 62 pages after Page 1." and **Done**, which goes back to the fields with the data kept.
- **Text that doesn't fit (3)**: one row each, naming the element too ("Row 14 · Name (Jane Doe)"), opening its page.
- **Pictures that didn't load (2)**: one row each ("Row 5 · Photo (Picture)"), opening its page.
- **Export these pages**: **Download PDF** (one PDF, a page each) and **Download PNGs** (a `.zip` of one PNG a page),
  through the Export dialog's own export of pages ([pages-mode.md](pages-mode.md) "Export"), named
  `<design> - <tab> - Bulk Create`, the zip's files `NN <page label>.png`.
- Running again makes a new set; a made page is a plain page, live-linked to nothing.

## On a phone

Tools is a drawer over the canvas, so it hides the template. Under the fields, **Show on Template** steps the view
aside (Tools stays open, its view kept, as footer-tools-menu.md "Stepping aside"), frames the template page on the
canvas (the view may be on another page, such as the first made page after a run), and a bar at the screen's foot holds:

- while Preview is on, its row stepper ("Row 2 of 3"), so each row is seen on the template;
- else the element pressed on the template, with its columns as `{Column}` chips to connect it ("Press a text or a
  picture on the template to connect it." until one is);
- **Back to Bulk Create**, which Escape also does.

While it peeks, the pressed element keeps its selection outline but not its toolbar or its "Selected Text" label,
which would cover the chips on the template. The peek ends when the view closes, when a run starts, and on a wide window. The tool is never taller than the
drawer's room under its band, so Create stays on screen.

## Collaboration

A run is one edit of the tab, sent as any edit is. A run too large for one room frame (`ROOM_FRAME_MAX_CHARS`) is not
sent as a frame the room would drop: the tab's next save announces itself with `refetch`, and every open session
reads the tab again in place ([Delta saves](../006-design/delta-saves.md) "A save too large to relay"), so
collaborators get the pages within one save.

## Keyboard and screen readers

- Every control is a native button, menu (`select`) or text box, in reading order: the source toggle, the plan
  search and lists, the CSV box and Upload, Change, the Template menu, each field's column menu, Preview and its
  stepper, Create.
- A field is connected from its column menu without touching the canvas; the canvas press is a shortcut to the row.
- A polite live region says what changed: "Read 62 rows", "Name connected to Jane Doe", "Previewing row 2 of 3",
  "Made 62 pages"; the foot's progress ("Loading pictures 12 of 40…") is a status, and a refusal its own alert.
- The chips on the canvas are drawn for the eye only (`aria-hidden`); the list says the same.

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

## Telemetry

`Tab · Changed · BulkCreateSheet` or `BulkCreateCsv` once a run lands. Nothing about the data is sent.

## Non-goals

- Live links between made pages and the data or each other: a run makes copies, once.
- AI filling or choosing the values.
- Columns that drive anything but words and pictures (colours, visibility).
- Pictures from anything but a public `http(s)` address the browser may read.

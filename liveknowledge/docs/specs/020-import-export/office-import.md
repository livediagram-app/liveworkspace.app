# Word import

Import a Word document (`.docx`) onto the current page as an **article**, replacing its contents in one undo step.
Teams already keep their writing in Word and Google Docs; without a way in, every trial starts from a blank page.
PowerPoint import came with the fork's slides and is not in liveknowledge
([Not in liveknowledge](../002-project-scope/not-in-liveknowledge.md)).

Google Docs comes in through its own download: **File › Download › Microsoft Word (.docx)**. There is no Google
sign-in and no Drive picker: the file is read in the browser like any other.

## How it's triggered

The Import dialog ([Markdown import](markdown-import.md) "How it's triggered") offers two more format cards beside
JSON and Markdown, on an article page or an empty one ([Markdown import](markdown-import.md) "Where it is
offered"). The card is **Word** ("A .docx from Word or Google Docs. Becomes an article."). It is not text, so it
does not open the paste panel: it opens a **file panel** (`FileImportPanel`) with the same `BackBar`, the warning above it, and:

- A **drop area** across the dialog (a dashed, rounded box) naming the format ("Drop a Word document here") with **Choose a File** under it. Dropping a file on it, or choosing one, starts
  the import. A file dragged over it lights it in the brand colour. On a touch screen, with nothing to drag
  from, it reads "Choose a Word document" over "It is read on this device."
- A quiet footnote with the Google route ("From Google Docs: File › Download › Microsoft Word") and the help
  link.
- While importing, the drop area shows a spinner and the stage in words: **Reading the document…**, then
  **Saving images (3 of 12)…** while images are stored, then it closes or shows the report. Every control is
  disabled meanwhile.
- An error renders under the drop area, in the dialog's error style, and the panel stays ready for another file.
  Cancelling the file picker leaves the panel as it was.

A `.pptx` dropped on the Word panel is refused as `wrong-format`.

A `.docx` dropped on the canvas is refused like a Markdown file is: pointing to Import in the tab
menu on a tab that takes it, otherwise naming the tabs that do.

## Word becomes an article

The tab's content is replaced by one article ([Article pages](../007-editor/article-pages.md)) holding the
document's body, in the order it is written. The article flows onto as many pages as the writing needs.

| In the document                                                                                           | In the article                                                                                                                      |
| --------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------- |
| Title, Subtitle styles                                                                                    | Title, Subtitle paragraphs                                                                                                          |
| Heading 1, Heading 2, Heading 3 to 9 (by style name or outline level)                                     | Heading 1, Heading 2, Heading 3                                                                                                     |
| Quote, Intense Quote styles                                                                               | Quote paragraphs                                                                                                                    |
| A list paragraph (bulleted or numbered by its numbering definition, or the list style it links to), level | A bulleted or numbered list item at that level (deepest 5 levels)                                                                   |
| A paragraph starting with ☐, or ☒ or ☑ ticked (the Word export's to-dos)                                  | A to-do item, ticked or not, the box left out                                                                                       |
| A paragraph in a code style, or every run of it in a monospace font                                       | A code block; consecutive ones join into one                                                                                        |
| Bold, italic, underline, strikethrough, superscript, subscript, a code font                               | The same marks                                                                                                                      |
| A hyperlink to an http, https or mailto address (relationship or field)                                   | A link (anything else keeps its text, unlinked)                                                                                     |
| A page break (a break run, or "page break before" on a paragraph)                                         | A page break                                                                                                                        |
| A line break                                                                                              | A line break in the block; a tab is a space                                                                                         |
| A footnote                                                                                                | A footnote at its reference, its text plain (paragraphs joined by a space, tracked changes and hidden text as in the body)          |
| A picture, inline or floating                                                                             | An in-line object zone holding an image, its shape kept, at most the text's width and the page's text height                        |
| Paragraph alignment (centre, right, justify)                                                              | The same alignment                                                                                                                  |
| A table                                                                                                   | A table block: its rows and cells, a repeated header row as the header row, merged cells read as one; a table inside a cell as text |
| Empty paragraphs (spacing)                                                                                | Left out                                                                                                                            |
| Tracked insertions; tracked deletions                                                                     | Kept as written; left out                                                                                                           |
| Hidden text (Word's Hidden font effect, which it neither shows nor prints)                                | Left out                                                                                                                            |
| A table of contents (a TOC field)                                                                         | A contents block listing Heading 1 to the deepest level it lists (at most 3); its title, entries and Word's page numbers left out   |
| Content controls, smart tags, fields                                                                      | Their content or result                                                                                                             |

A merged cell keeps its text in the first column it covers and leaves the other columns it covers empty (a cell
merged down leaves the cells below it empty), so every cell after it stays in its own column; columns a row skips
at its start are empty cells too. Rows and cells inside content controls are read as any others.

What is **not** brought across, and named in the report when the document had it: endnotes,
comments, headers and footers, text boxes and shapes, charts, diagrams (SmartArt), equations, embedded objects
and linked pictures. Colours, fonts, highlighting and the document's page setup are not brought across and not
reported: the article takes the tab's theme and its own style.

## One undo step

The replace is a single `commitTabs` step, as every import is: **Undo** brings the previous content back, and
the warning above the panel says so. The deck's speaker notes and hidden slides ride the slide pages' own slides
(`page:<tab>:<page>`): an undo takes those slides out with the pages, and a redo brings them back, notes and all,
as any deleted page's slides come back ([Pages](../007-editor/pages-mode.md) "Slides"). Each import mints new
page ids, so notes from an earlier import never land on a new page.

The importer is the imported articles' writer ([Article pages](../007-editor/article-pages.md) "Collaboration"):
their editor lays the article out as it would its own typing, adding the pages the writing needs and placing the
pictures, for the writer's window from the article's first layout. The same holds for a Markdown or JSON import.

## Images

Every picture goes through the [import image pipeline](import-image-pipeline.md): resized and re-encoded in the
browser, uploaded to the importer's gallery (or embedded in an Offline Mode document), one import session per
file. A picture the pipeline cannot store stays an **empty image placeholder** of the same size, and the report
names why (gallery full, too large, no image storage, …). The pictures are read only from inside the file: a
linked picture (an address outside the file) is never fetched.

At most **100 images** are stored per import (a fifth of the hosted gallery's 500); pictures past that stay
placeholders and are reported.

## The report

Once the tab has been replaced, an import that left anything out shows the Import dialog's report
(`ImportReport`) instead of closing: one line per kind of thing, with the count, for example "**Tables** · 2
tables were cut to fit: a table holds at most 500 rows and 20 columns." or "**Images** · 3 images couldn't be saved:
your image gallery is full." An import that brought everything across closes the dialog.

## Untrusted files

The file is someone else's work, read in the browser, and never trusted:

- **Sizes are bounded before work is done**: the file at most **50 MB**; at most **4,000** entries in it; any one
  part unpacked at most **32 MB** (a picture: the image pipeline's 50 MB); everything unpacked in one import at
  most **256 MB**, counted as it unpacks, so a file that claims small sizes and unpacks huge stops at the cap.
- **XML is read by a small reader of our own** that refuses any document type declaration, so no entity is ever
  expanded and nothing external is ever loaded; a part nested deeper than **256** levels or holding more than
  **1,000,000** elements is refused.
- **Nothing in the file runs or is fetched**: macros, embedded objects, ActiveX and external relationships are
  never read; a link keeps only an http, https or mailto address, as typed links do; linked pictures are
  reported, never loaded.
- **What it makes is bounded as a tab is**: at most **5,000** article blocks, at most **100** slides (a tab's page
  cap), at most **300** elements on a slide, and a finished tab no larger than a tab may be saved.
- **Older formats** (`.doc`, `.ppt`) and **password-protected** files are not zip packages, and are refused with
  a named error that says how to get a `.docx` or `.pptx`.

## Errors

Each failure is named and shown in the panel; nothing on the tab changes.

| Failure             | Message                                                                                                   |
| ------------------- | --------------------------------------------------------------------------------------------------------- |
| `too-large`         | This file is over 50 MB, more than an import takes.                                                       |
| `legacy`            | This file is password protected or in the older .doc format. Save it as a .docx without a password first. |
| `not-a-package`     | This isn't a Word document (.docx), or it is damaged.                                                     |
| `wrong-format`      | This is a PowerPoint file. Import takes Word documents (.docx).                                           |
| `unpacks-too-large` | This file unpacks to more than an import takes.                                                           |
| `too-many-slides`   | This is a PowerPoint file. Import takes Word documents (.docx).                                           |
| `too-many-blocks`   | This document makes 6,200 blocks; an article holds at most 5,000.                                         |
| `too-large-for-tab` | This is more than one tab holds. Split it into smaller files and import each into its own tab.            |

## Real files

The import is tested against files the apps themselves wrote, kept unchanged in
`apps/editor/lib/office-import/real-files/` beside their licences and a README naming each one's source: Word
paragraphs, styles, tables and runs in other faces, and a PowerPoint slide with placeholders and one of named
typefaces. Builders in `../packages/office-files/src/test-fixtures.ts` still cover what no small real file shows (tracked changes, footnotes,
hidden slides). A Google Docs and a Google Slides export are added the same way once the owner supplies them.

## Performance

The reader (zip, XML, both formats) is its own chunk, loaded on the first Word or PowerPoint import only, so the
editor's first load does not grow; unzipping uses the browser's own `DecompressionStream`, so no compression
library is shipped. A part is unpacked only when it is read. Images are stored three at a time (the pipeline's
own limit) while the stage line counts them.

## Share roles

Import is an Editor's: the tab menu that holds it is not offered to a Participant or a Viewer, and a locked tab
greys it out ([Markdown import](markdown-import.md)).

## Telemetry

`Tab · Imported · Word`, once the tab has been replaced. Never the file's name
or content.

## Implementation

`apps/editor/lib/office-import/` holds the reader; `apps/editor/components/dialogs/FileImportPanel.tsx` the file
panel; `useTabImport` runs it. See the [blueprint](blueprints/office-import.md).

## Non-goals

- The older binary formats (`.doc`, `.ppt`), OpenDocument (`.odt`, `.odp`), PDF and Excel.
- Importing from Google Drive directly (a sign-in and a picker for what a download already does).
- Keeping a document's or deck's colours, fonts, backgrounds, animations and transitions.
- Charts as charts, and a deck's tables as tables.
- Exporting to Word here: that is [Word export](office-export.md).

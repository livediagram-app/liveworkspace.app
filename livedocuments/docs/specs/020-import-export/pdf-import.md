# PDF import

Import a PDF (`.pdf`) onto the current tab as **one picture per page**, replacing the tab's contents in one undo
step. PDFs are what people are usually sent (an old deck, a report, a client's brief); without a way in they cannot
present or comment on one here. Each page is drawn in the browser and placed as a full-bleed picture: the page reads
exactly as it did, though its words are not editable text. Rebuilding a PDF's text as editable writing is a later,
separate piece of work.

## How it's triggered

The Import dialog ([Markdown import](markdown-import.md) "How it's triggered") offers a **PDF** card after Word and
PowerPoint: **PDF** ("A .pdf from anywhere. Becomes one picture per page."). It is offered wherever Word or
PowerPoint is ([Markdown import](markdown-import.md) "Where it is offered"): on an **empty tab**, a **slide deck tab**
and an **article tab**.

The card opens the same **file panel** as Word and PowerPoint ([Word and PowerPoint import](office-import.md) "How
it's triggered"): the `BackBar`, the replace warning above it on the dialog's first screen, the drop area ("Drop a
PDF here", on a touch screen "Choose a PDF" over "It is read on this device."), **Choose a File**, the stage line
while it runs, and an error under the drop area that leaves the panel ready for another file. Its footnote reads
"Each page becomes a picture; its words become the picture's description." beside the help link.

A `.pdf` dropped on the canvas is refused as a `.docx` is: "To bring in a PDF, use Import in the tab menu.", or on a
tab that does not take it, "A PDF imports into an article, a slide deck or an empty tab."

### Slides or an article

What the pages become follows the tab:

- On a **slide deck tab**, slide pages; on an **article tab**, article pages. The tab keeps its kind, as every import
  offered there does.
- On an **empty tab**, the PDF decides: a **landscape** first page makes **slide pages**, a **portrait** (or square)
  first page makes **article pages**, so a mixed PDF follows its first page. A switch above the drop area chooses
  otherwise: **Pages become** with **Match the PDF** (the default), **Slides** and **Article**. Under it, quietly:
  "Landscape pages make slides, portrait pages an article." The switch is disabled while an import runs.

## Each page becomes a picture

- **One page, one picture.** Page _n_ of the PDF becomes page _n_ of the tab, in order, each holding one image
  element.
- **Full-bleed.** The picture fills its page edge to edge. When a PDF page's shape differs from the tab page's (a
  portrait page in a slide deck, an odd size), the picture is as large as fits, centred, its shape kept: never
  stretched, never cropped.
- **Page size.** Slide pages take the slide size nearest the first PDF page's shape (16:9 **Slide** or 4:3
  **Classic slide**). Article pages take the first PDF page's orientation and the paper size nearest its shape (A4
  or US Letter, A4 when equally near); every page of an article shares one size
  ([Article pages](../007-editor/article-pages.md)).
- **Scans and JPEG 2000 pictures draw.** PDF.js's decoders for JBIG2 (black-and-white scans) and JPEG 2000 pictures
  come with the import, fetched only when a page holds such a picture. Colour profiles (ICC) use PDF.js's own
  conversion, close to the profile's colours.
- **Drawn in the browser** at **twice** the page's size on screen (a PDF point is 96/72 px), for sharpness, but never
  larger than **2048 px** on its longest side, the [import image pipeline](import-image-pipeline.md)'s own longest
  side, so a page's picture is never drawn larger than the pipeline would keep and stays well under its 10 MB per
  file cap. Each page is drawn on a white sheet, as a PDF page is printed.
- **Stored like any upload.** Each picture goes through the [import image pipeline](import-image-pipeline.md) as a
  WebP (where the browser's canvas cannot write WebP, the pipeline's own encoder), one import session per file:
  uploaded to the importer's gallery, or embedded in an Offline Mode document under its 8 MB budget. A picture the
  pipeline cannot store stays an **empty image placeholder** filling its page, and the report names why.
- **Its words become its description.** The page's text, as the PDF reader extracts it, becomes the picture's alt
  text ([Image element + per-owner gallery](../009-elements/images.md)), so a screen reader and Ask AI read it
  ([Ask AI](../013-workspace/ask-ai.md) "What is read"). It is cleaned as any alt text is (one line, at most 250
  characters), a word or its punctuation never split where the font changes; a longer page's text is cut at the last
  whole word that fits and ends in "…". A page with no text (a
  scan) has no description.
- **A slide keeps the whole text in its notes.** On a slide page, the page's text, its lines kept, also becomes the
  slide's speaker notes ([Speaker note cards](../012-collaboration/speaker-note-cards.md), one card, as a
  PowerPoint's notes come in), so the presenter has every word the picture holds. A page's notes take at most
  **2,000** characters, and one import at most **64,000** across its pages, shared evenly past 32 pages (640 a page
  at 100), so the deck still saves within its size; a longer page is cut at a whole word with "…". An article page has
  no notes of its own, so an article keeps the description only.
- **The article's writing** is one empty paragraph: the pictures are loose elements on their pages, in front of it,
  so every page stays (an article page with something on it is never removed).

## One undo step

The replace is a single `commitTabs` step, as every import is ([Word and PowerPoint import](office-import.md) "One
undo step"): **Undo** brings the previous content back. Each import mints new page ids.

## The closing note

Once the tab has been replaced the dialog does not close at once: it shows the Import dialog's report
(`ImportReport`) headed **Import complete** with one line, **"12 pages imported as pictures."** ("1 page imported as
a picture."), any picture the pipeline could not store listed under it ("**Pages** · 2 pages couldn't be saved: your
image gallery is full. They're empty placeholders you can fill."), and **Done**.

## Untrusted files

The file is someone else's, read in the browser by [PDF.js](https://mozilla.github.io/pdf.js/) and never trusted:

- **At most 50 MB**, refused unread, as every import is.
- **At most 100 pages**, a tab's page cap: a longer PDF is refused before any page is drawn.
- **Password-protected PDFs are refused**: no password is ever asked for.
- **Nothing in the file runs or is fetched**: PDF.js draws the pages only; the file's scripts, forms, links and
  attachments are never run or followed, and nothing outside the file is loaded.
- **What it makes is bounded as a tab is**: a finished tab no larger than a tab may be saved.

## Errors

Each failure is named and shown in the panel; nothing on the tab changes.

| Failure             | Message                                                                                        |
| ------------------- | ---------------------------------------------------------------------------------------------- |
| `too-large`         | This file is over 50 MB, more than an import takes.                                            |
| `not-a-pdf`         | This isn't a PDF, or it is damaged.                                                            |
| `password`          | This PDF is password protected. Save a copy without a password, then import that.              |
| `too-many-pages`    | This PDF has 140 pages; a tab holds at most 100. Split it into smaller files.                  |
| `too-large-for-tab` | This is more than one tab holds. Split it into smaller files and import each into its own tab. |

## Performance

- **Loaded only when a PDF import starts.** PDF.js (its main module and its two workers) is its own chunks, loaded
  on the first PDF import only, so the editor's first load does not grow.
- **Off the main thread where it can be.** PDF.js reads the file in its own worker. Where the browser can draw in a
  worker (an `OffscreenCanvas` and font loading there), pages are drawn in PDF.js's renderer worker too; elsewhere
  they are drawn on the page, one at a time, yielding to the editor between pages, so it never freezes.
- **One page at a time, three stored at once.** A page is drawn, encoded and handed to the pipeline, which stores at
  most three at once; drawing waits while three are in flight, so at most a few pages' pictures are held at once.
- **Progress** reads **Reading the PDF…**, then **Making pictures (3 of 40)…**, counting pages stored.

## Share roles

Import is an Editor's, as every import is ([Word and PowerPoint import](office-import.md) "Share roles").

## Telemetry

`Tab · Imported · PDF`, once the tab has been replaced. Never the file's name or content.

## Implementation

`apps/editor/lib/pdf-import/` holds the import; the file panel and the dialog are Word and PowerPoint's. See the
[blueprint](blueprints/pdf-import.md).

## Non-goals

- Rebuilding a PDF's text, tables and pictures as editable content (a later, separate piece of work).
- Asking for a PDF's password.
- PDF forms, annotations, links and attachments.
- Choosing which pages to import (import the whole file; delete pages after).
- Exact ICC colour profiles (PDF.js's profile module is not shipped; its own conversion is close).

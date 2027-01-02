# The file viewer

One full-screen viewer for the Explorer's files (`@liveworkspace/file-viewer`), shared by liveworkspace.app and every
app's Explorer. It opens over everything, shows the file where the browser can, and offers a download where it can't.
What a file is, where it is kept and who may read it is [files.md](./files.md); an image's stage, zoom and gestures are
the [image viewer](./image-viewer.md)'s own.

## What it shows

- **The ground** is slate 950 in light and dark appearance alike: a file is judged against a neutral dark surround.
  The ⋯ menu alone follows the page's appearance, as every menu does.
- **The top bar** (56 px, a hairline under it): the file's sign, its **name** (one line, cut with an ellipsis) and its
  place among the files it was opened from ("2 of 7"; nothing for one file); **View Only** in a pill for a file the
  person may not change; then the viewer's own tools, a hairline, **Share** and **Download**, and the dark Help, ⋯ and
  close pill. An image's download is called **Export**. From 1024 px Share, Download and a PDF's Find carry their word;
  below it they are icons with a tooltip.
- **Previous File** and **Next File**: the image viewer's round buttons at the stage's edges. The list does not wrap.
- **The ⋯ menu**: Rename, Change Folder, Copy Link, Open in New Tab, Details, then, apart, Delete File. What the host
  hands no action for is not drawn.
- **Details**: Type, Size, Dimensions (an image, a video) or Length (pages, lines or time), Added By, Added, Folder, and
  Who Can Open It. A panel at the right side; from 1920 px it is always open, and the menu leaves it out. On a phone it
  is a sheet from the bottom.

### By width

| Width          | Layout                                                                                             |
| -------------- | -------------------------------------------------------------------------------------------------- |
| under 640 px   | The phone's: a 64 px top bar with the name over the place, and a bottom bar of four named buttons. |
| 640 to 1023 px | Icon tools. A PDF's page thumbnails are behind a **Pages** button, and it has no zoom buttons.     |
| from 1024 px   | Named tools. A PDF's thumbnails stand in a rail at the left.                                       |
| from 1920 px   | Details is always open. A PDF shows two pages side by side, its thumbnails in two columns.         |

The phone's bottom bar holds, for an image, Share, Export, Details and Delete, with a **strip** of the files above it
(the one shown ringed); for a PDF, Pages, Find, Share and Download, and an "n of m" pill over the page; for a video or a
sound, Share, Download, Details and Delete; for text, Find, Copy All, Share and Download; for a file shown as a card,
Share, Details, Move and Delete, since the card has the download. While a PDF or text opens, and when the person may
only view, it holds what of Share, Download, Details and Delete applies.

## View only

A file whose access is `view` says **View Only** (on a phone, "View only" before its place), and never draws Share,
Rename, Change Folder, Move or Delete, whatever the host hands in. Its download stays: what someone may see they may
save.

## How each file opens

- **An image**: the image viewer's stage. Fit is 100%. The neighbours that are images load ahead.
- **A PDF**: its pages down the screen, drawn as they come near and let go as they leave, so a file of 500 pages is as
  quick as one of 5. Previous and next page, a page number to type, zoom (100% is the page at a point to a pixel; it
  opens fitted to the stage), the thumbnails, text that selects, **Find**, and links. On a phone a pinch or a
  double-tap zooms.
- **A video**: the browser's own player with the viewer's controls: play, the position, speed, sound, full screen. The
  controls go while it plays and nothing moves, and come back at a move or a key.
- **A sound**: a card with its name, Play, Back 10, the position and the speed. Its waveform is drawn from the name: it
  is decoration, and the file is never read for it.
- **Text and code**: the first 1 MB as text, each line numbered, code coloured. **Find**, **Wrap Lines** (on at first)
  and **Copy All**. A cut file says so at its end, beside a download of the whole.
- **Anything else**: a card with its sign, its name, its type and size, "This type has no preview, so download it to
  open it." and Download.

### When it can't be shown

| When                                              | The card                                                                         |
| ------------------------------------------------- | -------------------------------------------------------------------------------- |
| The browser can't show it, or the file is damaged | "This Image Can't Be Shown" (PDF, Video, Audio, File), and a download.           |
| A PDF with a password                             | "This PDF Has a Password", and a download. The password is never asked for here. |
| Nothing answered (no connection, a service down)  | "This File Didn't Open", and Try Again.                                          |
| It was deleted, or is no longer shared            | "This File Isn't Here Anymore". No download.                                     |

While a file opens: a spinner and "Opening Building Contract.pdf", with a bar for a PDF. A download that doesn't start
says so at the foot of the stage.

## Find

Find in a PDF and in text is one bar: the words, "1 of 3", Previous Match, Next Match, Close Find. It ignores case and
treats any run of spaces and line ends as one space. Every match is marked, the current one stronger; Enter is next and
Shift+Enter previous, wrapping at the ends. A PDF is read for it page by page from the first, the count growing, and the
current match is the first at or after the page shown. Control+F (⌘F) opens it.

## Keys

| Key                     | Does                                                                        |
| ----------------------- | --------------------------------------------------------------------------- |
| ← →                     | Previous and next file; in a focused player, back and on 5 seconds          |
| Home, End               | First and last file; in a PDF and in text, the start and the end            |
| Page Up, Page Down, ↑ ↓ | Scroll a PDF or text                                                        |
| +, -, 0                 | Zoom in, out and back to fit (an image, a PDF)                              |
| Space                   | Play or pause (a video, a sound)                                            |
| Escape                  | Closes the top layer alone: the menu, Find, Pages, Details, then the viewer |

No key acts while the person types, or while a dialog of the host (Share, Rename) is open over the viewer.

## Safety

A file is someone else's, so nothing in it runs:

- The bytes are read at the file's signed address, checked on every read. Nothing is ever drawn in an iframe, an embed
  or an object.
- A PDF is drawn to a canvas by PDF.js in its own worker, with no scripting, no XFA and no `eval`; its annotations are
  drawn, never run. Its links open in a new tab with no opener, and only `http`, `https` and `mailto` ones are links.
  A link to a page of the same file goes there.
- Text is text: an HTML file is its source, never a page.

## An address that runs out

A file's address lasts some hours. When it stops working the viewer asks for another and carries on: a video at the same
second, a PDF at the same page, an image at once. A file that fails twice in a row can't be shown.

## Cost

- **Nothing on first load.** The package's entry is a lazy panel; the viewer is its own chunk, and PDF.js another,
  fetched only when a PDF opens, with its worker served by the app itself.
- A PDF is read in pieces of 1 MB as its pages are wanted, never the whole of it ahead.

## Describing a file

`@liveworkspace/file-viewer/describe` measures a file in the browser that uploads it and draws its thumbnail: an image's
size, a PDF's first page and page count, a video's frame a second in with its size and length, a sound's length. The
thumbnail's longest side is 960 px at most, WebP (JPEG where the browser writes none), under 512 KB. A file it can't
read has no facts and no thumbnail; it never fails and never waits past its time limit.

## Accessibility

- A modal dialog named by the file, its focus and its Escape as the image viewer's. Each move announces the file and its
  place; a match found, a copy made and a download that failed are announced too.
- Every control is a labelled button at least 44 px on a touch screen. The position is a slider that says its time.
- Reduced motion: no fades, no smooth scrolling.

## The contract

| Prop         | Meaning                                                                                              |
| ------------ | ---------------------------------------------------------------------------------------------------- |
| `files`      | The files in order, each with its facts, `access` and what Details says (`ViewerFile`).              |
| `openId`     | The one shown. The host holds it, and its address.                                                   |
| `client`     | The [files client](./files.md#the-api): addresses, text and downloads.                               |
| `onMove`     | The file to show next; the host changes `openId`.                                                    |
| `onClose`    | Close it. Called too when the file shown leaves the list.                                            |
| `help`       | The host's help link in its `header` look.                                                           |
| `actions`    | Share, Rename, Move, Copy Link, Open in New Tab, Delete: one left out is not drawn.                  |
| `backCloses` | Optional: the browser's Back closes it on a touch screen. For a host that gives the file no address. |

A host whose dialog opens over the viewer (Share, Rename) mounts it as it would anywhere: the viewer yields its keys and
its focus to the dialog on top.

# Linked files

A **linked file** is a file from the Explorer ([files](../006-media/files.md)) shown on a diagram, a document's page or
a design (Work Tracker 1709): a site photo beside a drainage plan, a signed contract under the sentence about it. The
element keeps **which** file it shows, never a copy of it, so the file stays one thing: renamed, it reads its new name
everywhere; put in the Trash, it is gone everywhere; restored, it is back.

The platform holds the part each editor would otherwise build again: whose access decides what is drawn, how a file is
asked for, what it looks like, and how one is chosen. Where the element sits in each product is that product's spec
([livediagram](../../../../livediagram/docs/specs/009-elements/images.md#linked-files),
[livedocuments](../../../../livedocuments/docs/specs/009-elements/images.md#linked-files),
[livedesign](../../../../livedesign/docs/specs/009-elements/images.md#linked-files)).

It is not a [live embed](live-embeds.md): that shows an item of one of our apps, live, in that app's own frame. A file
belongs to no app, so the editor draws it itself.

## Each reader's own access

**A linked file is opened with the reader's own access to the file, never a pass.** The same answer as live embeds, for
the same reason: dropping a contract into a diagram must not hand it to everyone the diagram is shared with. Whoever
wants the readers of a document to see its files shares the files, from the Explorer, where who can see them is plain.

- Opening the host gives nothing on the file: not its bytes, not its thumbnail, not its name as it is now. The
  browser asks for each with the reader's own token (an account's or a guest's), and never sends the host's share code.
- A reader who can't open the file is shown the **gone** look, in the same words as a file that was deleted. They are
  never told which it is, so nothing is learnt of a file they have no business with.
- What the element stores (below) reaches everyone who can read the host: the file's name, its kind and its size in
  pixels, pages or bytes, as they were when it was placed. Whoever places a file writes that much of it into the host.
- A file in the Trash or its Archive is gone for everyone, its owner too, until it is brought back.
- Nothing widens without a click: placing a file shares nothing and makes no link.

## What the element keeps

`linkedFile` on an image element: `{ id, name, group }`, and what the file said of itself where it did: `width` and
`height`, `pages`, `durationMs`, `size`. All but the id are what the file was **last seen as** when it was placed or
replaced, for drawing before it is read and without it. There is no address of any kind in it.

- It is on the **image** element in all three products, whatever the kind of file, so replacing a photo with a PDF is one
  change to one element. Its `imageId` stays null: a linked file is not one of the person's gallery pictures, takes no
  File Storage of its own, and is not reported as one (`image_refs`).
- **The name shown is the live one** for a reader who can open the file, and so is the one a screen reader says. The stored name is written only when a file is
  placed or replaced, never as it changes, so a rename makes no edit, no undo step and no save in any host.
- A file element is an element: it moves, resizes, copies, duplicates, pastes, locks, syncs and undoes as any image
  does. A copy is another link to the same file. A client from before linked files draws the empty image in its place and
  keeps the field.
- Validation keeps it narrow: the id is an item id's shape (letters, digits, `-` and `_`, at most 64), the name at most
  200 characters, the group one of the file groups, each number whole and in range, and nothing else. An element with any
  other `linkedFile` is refused, as one with a bad live embed is.
- **Choosing a gallery picture** for one (or the other way round) replaces the picture: the link goes, and with it
  everything that described the old picture (its crop, its credit, its cut-out's original).

## What is drawn

| The reader                            | A photo                                                 | Any other file                                                               |
| ------------------------------------- | ------------------------------------------------------- | ---------------------------------------------------------------------------- |
| Can open it                           | The picture, as any picture is drawn: no frame, no name | A frame: the **name row**, over its thumbnail, or its sign where it has none |
| Not answered yet, or can't be reached | The calm loading block every picture has                | The frame and the name row as last seen, the same block under it             |
| Can't open it, or it is gone          | "This file is no longer there." (below)                 | The frame and the name row as last seen, over the same                       |

- **The name row** is 28 px: the file's sign, its name, and at the end one fact: a PDF's pages ("14 pages"), a video's or
  sound's length, else its size in the units the Explorer uses.
- **Under it**, a PDF's first page stands on a quiet ground, its foot cut by the frame; a video's and any other
  thumbnail fill the frame. A file with no thumbnail shows its sign and its extension.
- **Gone**: the sign, "This file is no longer there.", "It was deleted or moved to the Trash.", and for whoever may set
  the picture **Choose Another File**. On a canvas (a diagram, a design) a gone photo gains the name row, which says what
  was there; in a document it stays a plain block the size of the picture, since the writing around it says so. In a box
  too small for the words they drop away from the last to the first, and the sign stays.
- A photo is drawn from its thumbnail until more is needed on screen, then from the file itself, so a board of large
  photos opens quickly and a close look is sharp.

**Coming back.** Gone and can't be reached are told apart. An answer that leaves the file out is gone. No answer (offline, a
service failing, too many asks) is not: the loading look stays and the ask is made again after 2 seconds, then twice as
long each time up to a minute, for as long as the file is on the page. Files on the page are looked at again when the
reader comes back to it, and every two minutes while it is in view, all of them in one request, so a file put in the
Trash goes and a restored one returns by itself. An address that stops working is asked for once more, then the
file is looked at again.

## Selected

A selected linked file's toolbar says what can be done with the file: **Open File**, **Replace**, then **Delete** after a
rule, and **More** for everything else an element has.

- **Open File** (and a double-click on it) opens the file's viewer over the editor, with Download as the viewer offers it,
  **Copy Link** and **Open in New Tab**, both the file's own address on liveworkspace.app. Anyone who can open the file has it, whatever
  their role in the host. Closing the viewer comes back to the element.
- **Replace** opens the chooser. The element keeps its place, its width and its look; its height follows a photo's own
  shape. One undo step.
- A double-click on a gone one opens the chooser for whoever may set it.

## Placing one

- **Dragged from the Explorer** (an app's Explorer panel): the file's drag ([one-explorer.md](one-explorer.md)) over the
  canvas shows a dashed outline the size the file will land, centred on the pointer, and dropping it places it there. Over a
  panel it shows no outline and drops nothing. One drop is one undo step, and the element is selected.
- **File**, a palette tile beside Embed File (found by "file", "pdf" and "photo"): opens the chooser, and the file chosen is
  placed at the middle of the view, or at the caret of an article. This is the way for touch and the keyboard.
- **The chooser**, titled **Choose a File**, or **Replace File**: **Recent**, the files they opened and then the newest of the
  rest, so one just uploaded is there, and **Find a File**,
  which searches every file they can open by name. Files only: an app's items are Embed File's.
- A file dropped straight from the computer does what it did: a picture goes to the gallery, a board's file is read.

**The size it lands at.** On a canvas: a photo or video at its own shape, at most 320 px wide and 400 px tall, never
enlarged; a PDF 300 by 380; anything else 300 by 220. In an article: a photo the width of the writing; any other file 420
by 300, or the width of the writing where that is less. On a slide or any other sized page a photo and a frame are scaled to
the page so they read as they do on a canvas.

Whoever may set a picture in the host may place, replace and choose: an Editor, and a Participant where that product
lets one add pictures. A lock holds an element's place, not its
picture, so a locked one is replaced in the box it has. An embed of the host places none.

## Exports and everywhere else

- **An export** (PNG, SVG, PDF) made by someone who can open the file draws a photo from its bytes and any other file's
  thumbnail in its frame. For anyone else, or with the file out of reach, a quiet box with the sign and the name stands in
  its place. An export never fails or waits long for a file (10 seconds).
- **Anything a server draws** (an Explorer preview, a share card, an agent's picture of a page) draws the quiet box for
  everyone: a stored drawing is shown to people whose access it cannot know. What the reader's own browser draws small (a
  document's page list, a prototype's screen) draws the thumbnail for whoever can have it.
- **Published pages, share links and embeds** of the host follow the one rule: the visitor's own access, so the quiet box
  or the gone look for anyone else, never the bytes.
- **A Community post and a copy taken from one** keep the sign, the name and the facts and lose the id, as a live embed
  loses its link: nobody is told of an item that isn't theirs.
- **Agents** read `linkedFile` as it is stored, and a listing of a page names the file. They don't make or follow one:
  choosing a file is the editor's, where the person's own access is at hand.
- A Markdown export writes a photo's description as it does any picture with no bytes to give.

## Telemetry

Each host counts, under its own app: `Element·Added·LinkedFile` (one placed), `Element·Changed·LinkedFile` (one
replaced) and `Element·Used·LinkedFile` (the viewer opened). Never a name, an id or a kind.

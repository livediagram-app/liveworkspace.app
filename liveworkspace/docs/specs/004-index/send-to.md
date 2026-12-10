# Send To

**Send To** is the one place a selection on a canvas goes somewhere else (Work Tracker 1664; owner, 2026-12-10: "In
the element toolbar we have Send to Plan and Knowledgebase, move those into the context menu under a "Send To"
category that opens a modal where I can pick either option. Also include an option for Send to Slide Deck or Send to
Infographic and then use AI to build a slide deck or info graphic based on the selection"). The selection toolbars
used to carry a button for each destination, which crowded them and grew with every new one. Now the element menu
holds one entry, and its dialog offers every destination: [Send to Plan](send-to-plan.md),
[Send to Knowledge Base](send-to-knowledge.md), and two new ones, **Send to Slide Deck** and **Send to
Infographic**, which have AI draft a new livedocuments document from what is selected. Its blueprint is
[blueprints/send-to.md](./blueprints/send-to.md).

## Where it is

In every canvas editor that offered Send to Plan on an element (livediagram, livedesign, livedocuments,
liveknowledge):

- **The element menu**, one element: a **Send To** row in its collaboration group, right after Resources, opening
  the dialog. Send to Plan and Knowledge Base are no longer Resources of the element.
- **The selection menu**, several elements (the multi-selection toolbar's More): a **Send To** row, its last, in a
  group of its own.
- **A read-only session** (a Participant or a Viewer), which has no element menu: one **Send To** button on the
  selection's toolbar, the single element's and the multi-selection's alike, where Send to Plan and Send to Knowledge
  Base each had one. It opens the same dialog, so a Viewer still reaches Send to Plan.
- **Nothing else on the toolbars.** The selection and multi-selection toolbars carry no Send to Plan or Send to
  Knowledge Base button in any editor, for an Editor or anyone else.

Send to Plan's other entries are untouched: a thread's header, a text toolbar's picked words, an article's page
toolbar and its selection menu, livehuddle's stickies and Send All, an Ask AI answer. They send words, not a
selection of elements.

The entry shows wherever an item is open in the editor, signed in or not, Offline or not, so the dialog can say why a
destination is out of reach. An embed, a workbench frame and a Community copy show none: none has menus to hold it.

## The dialog

A dialog centred on screen, a bottom sheet on a phone, under the [dialog hero header](./dialog-hero-header.md):
"Send To", its line "Take what's selected to another app. It stays as it is here.", and the Send To art.

Four large tiles, two by two (one column on a phone), each its destination's glyph, its name and one line:

| Tile           | Glyph               | Line                                   | Then                                       |
| -------------- | ------------------- | -------------------------------------- | ------------------------------------------ |
| Plan           | liveplanner's logo  | Make cards from these in liveplanner   | Closes, and Send to Plan's picker opens    |
| Knowledge Base | liveknowledge's     | Write these up on a knowledgebase page | Closes, and Send to Knowledge Base's opens |
| Slide Deck     | livedocuments' deck | AI drafts a new deck from these        | The dialog's own next step (below)         |
| Infographic    | livedocuments' page | AI drafts a new infographic from these | The dialog's own next step (below)         |

Plan and Knowledge Base carry on into the flows they always had, with the same selection: livediagram's selection
of two or more shapes still opens Make Plan Cards' preview, everything else Send to Plan's picker.

### When a tile is out of reach

A tile that cannot be used now stays in its place, greyed, and its line says why instead, so the dialog keeps its
shape. In this order, the first that holds:

| Why                      | Tiles                   | Its line                                             |
| ------------------------ | ----------------------- | ---------------------------------------------------- |
| Offline (this browser)   | Every tile              | "Saved only in this browser. Sync it to send these." |
| Not signed in            | Every tile              | "Sign in to send these to another app."              |
| Nothing with words       | Plan                    | "Nothing selected has words to make a card from."    |
| The app has no AI for it | Knowledge Base          | "Not offered in <app> yet."                          |
| Nothing to draft from    | Slide Deck, Infographic | "Nothing selected has words for AI to draft from."   |

A guest signs in from the editor's own header, as for every account feature. AI's own limits (the day's built-in questions, the month's AI credits, a key that fails) are said by the step that spends
them, in the fixed words of [Describe a Document](../../../../livedocuments/docs/specs/007-editor/describe-a-document.md)
and [Send to Knowledge Base](send-to-knowledge.md#the-summary), since only the AI that answers knows them.

### Roles

Sending needs only read on the source, as every Send to does: an Editor, a Participant and a Viewer get the same four
tiles. What decides the rest is the destination: Edit on the plan or knowledgebase picked (each picker's own rule),
and for a deck or infographic nothing more, since it is a new document of the person's own.

## Send to Slide Deck and Send to Infographic

### What is sent to the AI

The selection's words and their shape, as an outline in Markdown (`selectionOutline`), read in reading order (top to
bottom, then left to right):

- A heading: the source's title.
- Each element with words, a bullet with its label (rich text read as plain words) and, when it has one, its note
  after a colon. A frame or lane is a bullet of its own, and the elements inside it are its sub-bullets.
- The arrows between selected elements, after the items, under "Connections": "A → B", with the arrow's label.
- At most `DOCUMENT_SEND_WORDS_MAX` (8,000) characters: a longer outline is cut at a line, and the step says the
  selection was too long to send whole.

Nothing else: no pictures, no element ids, no positions, no colours, no comments, no share codes. The words are those
Send to Knowledge Base would send of the same selection; an app that has no capture of its own (livedesign,
livedocuments, liveknowledge) sends each element's kind and label.

### The step

Choosing Slide Deck or Infographic turns the dialog to its step, under a back bar:

- **What's sent**: the outline, quoted, at most six lines with a fade, its count ("6 items, 2 arrows").
- **Name**: the new document's, "<source title> Deck" or "<source title> Infographic" by default, editable, at most
  120 characters.
- **What it costs**, in the source line's words, above the buttons: on built-in AI "Uses about N of your built-in AI
  questions for today.", with Pro on "Uses about N AI credits.", N being one for the outline and one a page (the page count
  the AI chooses, so "about"); nothing on a key. The AI source line beside it, as every AI feature shows.
- **Make Deck** (Make Infographic), with the sparkle.

### Where the new document lands

Pressing Make Deck makes a new livedocuments document of the person's own through livedocuments' template door
(`POST /document-sends/documents`, the index; template `blank-slide-deck` or `blank-infographic`), named as chosen:

- **In the source's folder** when the source is the person's own and in no team; otherwise at the top of their My
  Work. A team's item never gets a document the team did not ask for: the person moves it when they want it there.
- It is theirs alone: nobody else gains anything, and the source is never changed.

### Progress, cancel and the link

1. **Making the document**: the step says "Making the deck…" with a bar; **Cancel** stops the request. A document the
   index made before the Cancel landed is put in the Trash, so a Cancel leaves nothing behind.
2. **Drafting**: the new document opens in livedocuments in a new browser tab, where Describe a Document opens on its
   blank tab with the outline as its words and runs at once: Make Outline, then Build, with no press in between. Its
   Build step is the progress (each page waiting, making, made, a bar, "Making slide 3 of 10") and its **Cancel**
   stops the build, keeping the pages made so far, as Describe a Document always does.
3. **The link**: the Send To dialog ends on "Your deck is being drafted in livedocuments" with **Open Deck**, a link
   to the document, for a browser that held the new tab back; a toast says the same with **Open Deck** once the
   dialog is closed.

The words travel in the new tab's address fragment (`#send=`), which never reaches a server and is taken out of the
address as the page reads it, so a refresh does not draft again and the history keeps no words.

### Credits

The drafting is Describe a Document's, on livedocuments' AI as the person: the team's key or the person's own, else
built-in AI, each step (the outline, each page) one of the day's built-in questions, or with Pro on 1 AI credit
(`AI_CREDIT_COSTS.pageDraft`), spent only once its words are in hand. Making the empty document costs nothing.

## Keyboard, screen readers and touch

- The tiles are buttons in a group named "Destinations", reached by Tab, and moved between as the grid they are drawn
  in: Left and Right move across and wrap round (the last tile to the first), Up and Down move a row and stop at the
  edge (Down from Plan is Slide Deck), Home and End go to the first and last tile. On a phone, where the tiles are one
  column, Up and Down step one tile. Enter and Space choose. A greyed tile stays focusable and is announced with its
  reason (`aria-disabled`, its line its description).
- Escape closes the dialog, or goes back from a step. Back or Escape from a step puts focus on the tile that opened
  it, not on Close.
- The menu row is "Send To", with the mark every menu row that opens a dialog carries (as Resources), and it is
  announced as opening a dialog; the toolbar button is "Send selected elements to another app".
- On a phone the dialog is a bottom sheet, the tiles one column, every target at least 44 px.

## Telemetry

`UI·Opened·SendTo` (the dialog opened), and for the new destinations `UI·Opened·SendToDocument` (a deck's or an
infographic's step), `UI·Created·SendToDocument` (the document made) and `UI·Refused·SendToDocument` (the index
refused or could not be reached). Plan and Knowledge Base count their own pickers' events as before. Charted on the
site's telemetry page as the Send To stack in every app that has it.

## Security

- **No new pass.** The index makes the document through livedocuments' own template door as the person's own item,
  as New Plan and Make Beside do; it checks the person's read of the source first. A guest, an agent, an API token and
  an app acting for a person are refused.
- **No backdoor to AI.** The drafting happens in livedocuments as the person, through Describe a Document's own api,
  which holds its own rules (an Editor of the document, signed in) and its limits.
- **Limits.** A person's makes count on the kit run limiter (`KIT_RUN_LIMITER`), under `document-send:<person>`.

# Site editor

The livesite editor is livedesign's canvas editor and chrome, for a site
([Purpose](../001-project-vision/purpose.md), [Domain language](../003-system-architecture/domain-language.md)). It
looks and behaves like every liveworkspace editor: floating pills over the canvas, the same menus, the same Explorer,
the same Share, Comments and Inbox. What is a site's own is the canvas's content and the panels that edit it. This
spec is the design the owner chose from the Work Tracker 1710 illustrations (2026-12).

## The canvas

- A site's **pages** are on the canvas, one row per page, each row its route's page laid out at the three
  **breakpoints** side by side: Desktop 1280, Tablet 834 and Phone 390, left to right, top aligned, with the route
  (`/`, `/menu`, `/journal/*`) and the breakpoint's name and width over each frame.
- The three frames of a page are one page: an edit in one shows in the others at once, reflowed. Selecting an
  element selects it in all three, outlined in the one being edited and ghosted in the other two.
- The **breakpoint being edited** is the frame last clicked; its label is in the brand colour. Styles set there
  apply there and cascade to the smaller breakpoints that have no override.
- Zoom, pan, snapping, the grid, auto-layout, text, images and shapes, comments, Follow Me and live cursors are the
  canvas's as in livedesign.

## The chrome

The chrome is the platform's, in the same places as every editor:

| Where        | What                                                                                 |
| ------------ | ------------------------------------------------------------------------------------ |
| Top left     | The brand pill (the livesite mark and word) and the menu, then the site's name       |
| Top centre   | The tool palette: Select, Section, Text, Image, Shape, Component, Comment            |
| Top right    | Collaborators, **Preview** and **Publish** (the primary button, in the brand colour) |
| Bottom       | The tab strip (a site's tabs; most sites have one)                                   |
| Bottom right | Zoom                                                                                 |

### Left panel

A floating panel with three sections, each collapsible:

- **Pages**: the site's pages by route, in nav order, with the page's title beside its route. Drag to reorder (the
  order is the site's nav); **New Page** asks for a title and suggests a route from it. A connected route
  (`/journal/*`) carries the source app's mark.
- **Components**: the site's components, each a live thumbnail; drag one onto a page, or edit it in place (every
  use changes).
- **Started From**: the livedesign wireframe the site was made from, with Open in livedesign. Absent for a site made
  from scratch.

The left rail also opens **Theme Studio** and the **Section Library** (below) into the same panel.

### Right panel: Design

The Design panel edits the selection. At its top, the **breakpoint switch**: Desktop, Tablet, Phone, as a segmented
control showing which breakpoint the edits apply to (it follows the frame last clicked, and choosing one scrolls the
canvas to that frame). A dot beside a property marks an **override** at this breakpoint; the property's menu has
**Clear Override**, which returns it to the cascade from the larger breakpoint.

Below it, for the selection: layout (auto-layout, gaps, padding, alignment, visibility at this breakpoint), text
styles (the site's named styles first), fills from the **site palette**, radius from the theme's shape, motion (the
theme's, or the element's own reveal), and for the page **Custom Code** (a head snippet and page CSS, checked before
publish).

## Theme Studio

A panel from the left rail: one place for the site's whole look.

- **Presets**: complete themes, each previewed on the site's own home page.
- **Type**: pairings (a heading and a body face) and the **contrast scale** (how far headings step up from the body).
- **Palette**: the site's colours, each with a **lock**; **From a Photo** proposes a palette from a picture; the
  **contrast check** marks any text and background pair under WCAG AA and offers the nearest pass.
- **Shape**: Square, Soft or Round, applied to every radius the theme governs.
- **Motion**: Calm, Lively or Snappy, applied to every reveal and hover the theme governs.
- **Shuffle** draws a new theme within the locks; **Remix** takes the current theme in a new direction. Both are
  undoable, and Shuffle again steps through fresh takes.

## Section Library

A panel from the left rail listing section kinds, each previewed in the site's theme, never a grey placeholder:
Hero, Work, Text, Gallery, Team, Pricing, and under **Connected**: Articles, Docs, Forms, Designs. A click adds it
after the selected section (or at the end); a drag places it. A connected kind opens Connect Content first.

## Connect Content

A sheet that picks what a connected section shows: the app (livedocuments, liveknowledge, liveplanner, livedesign),
then the item from the person's Explorer (as Connect File does), then how it shows (for Articles: the latest few or
a chosen list, and whether each gets its own page under a route). Connected sections carry the source's mark and an
Open in &lt;app&gt; link.

## Publish

The Publish button opens the Publish panel:

- **Progress**: building, checking and publishing, each step ticked as it finishes.
- **Addresses**: the free `<name>.livesite.app` address (always on), and custom domains (Pro). Each shows its state:
  Live, Waiting for DNS (with the record to add, copyable) or a **DNS error** saying exactly what is wrong and what
  to change.
- **Speed checks**: the page weight and the Core Web Vitals estimates for each page, with what to fix where one is
  not green.
- **Unpublish**, with its consequence spelt out.

## Breakpoints of the editor itself

The editor is used on desktop, tablet and phone, as every liveworkspace editor is.

- **Desktop** (1024 and wider): as above; both panels float over the canvas and can be closed.
- **Tablet** (640 to 1023): the panels open one at a time as sheets from their side; the palette and the top right
  pills stay; the canvas shows one breakpoint frame per page at a time, with the breakpoint switch in the top bar
  choosing which.
- **Phone** (under 640): the chrome is the platform's phone chrome: the brand pill and Publish at the top, the tool
  palette at the bottom, and the panels as bottom sheets (Pages, Design, Theme Studio, Section Library). The canvas
  shows the Phone frame by default, because what a phone author checks first is the phone; the switch moves to
  Tablet or Desktop, zoomed to fit. Editing text, swapping sections, changing the theme and publishing all work on a
  phone; fine layout is easier on a larger screen and the editor never hides that it is possible.

## Copy

Title Case for labels and buttons, British English, the item is a **Site**, a route's page is a **page**, and the
platform words (Share, Explorer, Inbox) are the platform's. No "document", no "design" for a site, no "deploy".

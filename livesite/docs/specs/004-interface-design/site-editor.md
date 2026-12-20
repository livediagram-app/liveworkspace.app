# Site editor

The livesite editor is livedesign's canvas editor and chrome, for a site
([Purpose](../001-project-vision/purpose.md), [Domain language](../003-system-architecture/domain-language.md)). It
looks and behaves like every liveworkspace editor: floating pills over the canvas, the same menus, the same Explorer,
the same Share, Comments and Inbox. What is a site's own is the canvas's content and the panels that edit it. This
spec is the design the owner chose from the Work Tracker 1710 illustrations (2026-12).

## The canvas

- A site's **pages** are on the canvas, one row per page in the Pages panel's order, each row the page drawn at the
  three **breakpoints** side by side: Desktop 1280, Tablet 834 and Phone 402, left to right, top aligned, 120 apart,
  with the page's title and route over the row and the breakpoint's name and width over each frame. **Show Tablet**
  in the bottom-right cluster hides or shows the middle frame.
- Each frame is a live render of the page: the same HTML and CSS the published site gets
  ([The site model](../030-site/site-model.md) "Rendering"), in a shadow root so the editor's styles and the site's
  never meet, as tall as the page. Links in it never navigate.
- A screen reader reads each page once, in its first frame, a region named for it ("Home at Desktop Width"); the
  other frames are the same words and are hidden from it. The page's links, buttons and fields take no Tab stop in
  the frames: Tab moves through the editor.
- The three frames of a page are one page: an edit in one shows in the others at once, reflowed. A press selects a
  node (or, on a section's own space, the section) in all three frames, outlined in each. The frame pressed sets the
  **breakpoint being edited**, which the Design panel's switch shows.
- A double press on words (a text, a button, a link) types into them in place; Enter (Shift+Enter for a new line in
  a paragraph) or a press elsewhere keeps them, Escape puts them back. Words are the page's at every breakpoint.
- The page's header and footer are the site's: drawn on every page, edited once.
- Zoom, pan, Fit and live cursors are the canvas's as on every tab. Comments are on sections
  ([Comments on a section](../030-site/section-comments.md)). Fit frames the current page's row,
  wherever it is asked for: the zoom menu, Shift+1, the command palette's Fit to Screen and the split view's seam,
  and on first open. Fit and choosing a page leave the page's title and its frames' labels clear of the floating top
  chrome (the toolbar, the corner cards and a standing tray under the toolbar), measured as drawn (`topClearance`).
- Export draws the site's pages, not the canvas: each page at Desktop, Tablet or Phone as PNG or PDF, the same render
  the frames draw ([Exporting a site](../020-import-export/site-export.md)).
- Performance: a frame patches only the sections whose HTML changed; a section's render is cached on its object, so
  an edit renders one section and a theme change renders none (the theme is CSS variables). Each section render is
  measured as `livesite:render-section`.

## Sections

- Hovering a section draws the **Add Section** line under it (over the header: at the top of the page; over the
  footer: at its end), a dashed line across the frame with an Add Section pill. The pill aims the next section at
  that place and opens a menu of every kind at the pill, the same rows as the bar's More (the kinds, then Connected,
  then Saved): choosing one opens that kind's flyout under the category bar, still aimed there, so a press on a card
  inserts at the line and the flyout's footer names the place ("Click to add it before Features"). Closing the
  flyout or the menu drops the aim. Leaving the frame puts the line away, and it shows only over a frame at least 160 px wide on
  screen (`ADD_LINE_MIN_FRAME_PX`): zoomed further out, its screen-sized pill would cover the frame.
- The selected section has its **toolbar** at its top right corner in the frame it was picked in, with its kind and
  look named beside it: **Move Up**, **Move Down**, **Duplicate**, **Swap Layout**, **Save as Component**,
  **Delete** (with Undo in its toast), then **Comment**. A header or footer offers Swap Layout and Comment alone. A
  Participant's toolbar holds Comment alone; a Viewer has none ([Comments on a section](../030-site/section-comments.md)).
- A section with an open comment thread has a **pin** on its top right corner in every frame, which opens the thread.
  A right-click on a section (a long press on a touch screen) opens the **section menu**: Add Comment or View
  Comments, then an Editor's Move Up, Move Down, Duplicate, Swap Layout and Delete
  ([Comments on a section](../030-site/section-comments.md#on-the-canvas)).
- **The toolbar never covers the page's content**, following every editor's selection toolbar (livedesign's
  "Selection popover"): it sits just above the section when that covers no words, button, picture or link (the
  section above's own padding, or the canvas over a header); else it flips inside the section's top corner, then
  below the section, then inside its foot, at the right first and then the left. It never covers the selected node
  or the editor's floating chrome, and stays on screen. Only when every place covers something does it take the one
  covering least (`placeSectionToolbar`).

## The chrome

The chrome is the platform's, in the same places as every editor:

| Where        | What                                                                                                                       |
| ------------ | -------------------------------------------------------------------------------------------------------------------------- |
| Top left     | The brand pill (the livesite mark and word), the menu, and the **page chip**                                               |
| Top centre   | The **category bar**, in the palette's card: the section kinds, More, then Theme and Shuffle                               |
| Top right    | Share and the account                                                                                                      |
| Bottom       | The tab strip                                                                                                              |
| Bottom right | Undo and Redo, **Show Tablet**, **Preview Dark** (while Dark Mode for Visitors is not Always; not on a phone), Tools, Zoom |

A tab with no site yet shows **Start a Site** (an Editor's) in place of the category bar. A Start Blank (`/new?blank=1`,
`/new?start=blank`) never does: it opens on the Blank Site already made ([New design route](../007-editor/new-design-route.md)
"Start Blank"). **Cancel** (or Escape) makes the Blank Site, as Blank Site's card does: a tab with no site is the fork's
wireframe page with livedesign's palette (shapes, arrows, stickers, charts), which a website builder has no use for, so
Cancel never leaves a tab there. One Undo takes the Blank Site back off, and Start a Site shows again.

### The category bar

livediagram's category bar (`CategoryBarButtons`, `CategoryBarFlyout` and `CategoryBarMore` in
`@liveworkspace/workbench/components/palette`), with the section kinds as its categories. It is how sections are
added: the Section Library's kinds and variants, each kind one category ([The Section Library](../030-site/section-library.md)).

- **Names.** Each kind's button has its glyph and a one-word **short name**: Hero, Features, Work, Text, Gallery,
  Quotes (Testimonials), Team, Pricing, FAQ, Contact, Action (Call to Action), Logos, Stats, Header, Footer. Its full
  name is its accessible name and its flyout's title ("Testimonials Sections").
- **Order.** Most used first: Hero, Features, Pricing, Quotes, Action, Contact, FAQ, Gallery, Text, Work, Team, Logos,
  Stats, Header, Footer (`SITE_BAR_ORDER`).
- **Fold.** The bar shows as many kinds as fit and folds the rest into **More** (`siteBarFold`, measured from the
  bar's real widths with one ResizeObserver, as `useBarFold` is). Named while at least three named kinds fit beside
  More, Theme and Shuffle (a desktop: three at 1280 wide at the toolbar's 115% scale, seven at 1920); otherwise glyphs
  alone, as many as fit (a tablet). On a phone every kind shows
  named and the bar swipes sideways, Theme pinned after it.
- **More** (named "More Categories" while the bar is named) lists the folded kinds, then a **Connected** group
  (Articles, Docs, Forms, Designs), then **Saved** with its count when the site has saved components, then
  **Describe a New One** where AI can be reached. They are never on the bar itself.
- **A kind's flyout.** Resting on or pressing a kind opens its flyout under it, as in livediagram: its full name
  ("Features Sections"), a line on what the kind is for, its count, then its variants as cards, each with a glyph,
  its name, **In Use** when the current page shows it, and a one-line description. Pointing at a card (or focusing
  it) opens a **preview** beside the flyout after a beat: the real section renderer drawing that variant at Desktop
  width in the site's theme ("Features at Desktop Width, in Your Clean SaaS Theme"), with "Keeps your words when you
  swap to it later from the section's Swap Layout." under it. On a touch screen there is no preview: a tap inserts.
  The footer names what a press does and where: "Click to add it after Logos, or drag it onto any frame."
- **Press** a card: the section goes where the Section Library puts it (after the selected section, else at the end
  of the current page before the footer, or at an Add Section line's place), is selected, and the flyout closes.
  **Drag** a card onto any frame: the flyout fades and lets presses through, and a line across the frame reads
  **Drops Before Features** (or **Drops at the End**) where it will land.
- **Theme** and **Shuffle** close the bar, tinted, Theme named. Shuffle is one press (Shift+S). Theme opens a flyout:
  the twelve presets as a picture grid (each drawn in its own type and colours, the one in use ringed; a press
  applies it, as Theme Studio's tiles do), then **Fine-Tune**: **Type**, **Palette**, **Shape** and **Motion**, each
  with the theme's current value ("Inter Bold, Inter", "Indigo on White", "Soft Corners", "Calm"), each opening Theme
  Studio scrolled to that part. Its footer names the pointed-at preset: "Coastal: Click to restyle all 6 pages.
  Undo brings Clean SaaS back."
- **Keyboard and motion** are the bar's: Left and Right walk the bar and More, Down or Enter opens a kind with its
  first card focused, the arrows move through the cards, Escape closes the flyout and hands focus back. Hover intent
  waits 120 ms to open and 300 ms to close. Under reduced motion the flyout appears without sliding.
- **Roles.** An Editor has all of it. A Participant browses the kinds and their previews, the cards disabled ("Only
  an Editor can add sections"), and the Theme flyout's presets disabled; no Shuffle. A Viewer has no bar.

### The page chip

In the menu card, after the brand: the current page's title with a page glyph and a caret (the glyph and caret alone
on a phone). It names the page new sections land on, and a press opens **Pages**. Choosing a page there makes it the
current page.

### Pages

Opened from the page chip. A floating panel on the left (a bottom sheet on a phone): the site's pages by route, in nav order, the home page
with a house, each with an eye for whether it shows in the header's navigation. Pressing a row brings its frames to
the top and opens its settings: **Title**, **Address** (checked as typed against the route rules, with the reason
when it cannot be used; the home page is always `/`), **Search Description**, **Make Home Page**, **Move Up**,
**Move Down**, **Duplicate Page** and **Delete Page**. Rows also reorder by drag, as every editor's lists do
(`useRowReorderDrag`): a mouse or pen drags a row by its head, a finger by its grip (so the panel still scrolls
under a finger), a caret shows where it will land, the row dims while it moves, and the move commits on release as
one undo step; the release's own click never opens the row. **Add Page** asks for a name and
shows the address it will get.

### Design panel

On the right while something is selected (a bottom sheet from the cluster's Design on a phone), titled with what is
selected ("Heading in Hero", "Hero Section"). At its top the **breakpoint switch**, Desktop, Tablet, Phone, with a dot
on one that holds overrides for the selection, and a line saying what an edit there does: Desktop sets the base;
Tablet and Phone write overrides that cascade down, and the line names what that breakpoint has of its own with
**Reset to Desktop**. Each setting overridden at the shown breakpoint has a dot and its own Reset to Desktop.

Below it, only what applies: a section's **Look** (its kind's variants; choosing one swaps the layout, words kept);
**Words** (text, style with how many places use it, alignment; a button's look and where it goes: a page, a web
address or an email); **Picture** (address, description, generated art, **Size**: Fill or Fit, **Width**: Full
Width or Fixed with its pixels, **Shape** including Original); **Layout** (Stack, Row or Grid, columns, **Order**:
As Listed or Reversed for a row, **Heights**: Natural or Equal for a row or grid, **On Phone**: Stack, Swipe Row or
Two Up, gap, padding, a section's spacing and width, background from the palette, corners); **Colour** (from the
palette); **Visibility** at this breakpoint. With a whole section selected at Phone, **On Phone** sets the section's
main row or grid (its Items, else its first row of two or more), so the choice o1-phone shows is one tap away.

Text fields change the canvas as they are typed into, as every editor's inspector does, and one field's edit is one
undo step: the first keystroke marks the step and the rest change the present only; leaving the field ends it, a
field left as it was takes no step, Enter ends a one-line field and Escape puts the field back.

## Keyboard

Escape steps out (words, then a node to its section, then nothing; it also ends Compare). Enter types into the
selected words. Delete removes the selected section. Alt+Up and Alt+Down move it. Mod+D duplicates it. Shift+S
shuffles the look. **C** opens the selected section's comment thread, or with nothing selected starts comment mode
(the next press on a section opens its thread; Escape leaves it), for an Editor and a Participant
([Comments on a section](../030-site/section-comments.md#on-the-canvas)). None act while typing in a field, nor on a
key pressed inside a panel or a sheet, which keeps its own keys; Escape there closes Connect Content, leaving its
section selected.

The fork's single-letter tool and element keys (R for a square, K for the laser, E for the eraser, N for a note and
the rest) are off on a site tab, which has no canvas tools and no elements; C is a site tab's own (above), Z still
toggles zen mode, and the zoom chords, Shift+1 (Fit) and Space-drag (pan) still work. Settings' Keyboard lists
exactly these.

## Theme Studio

See [Theme Studio](../030-site/theme-studio.md).

## Section Library

See [The Section Library](../030-site/section-library.md).

## Share roles

| Role        | May                                                                                 |
| ----------- | ----------------------------------------------------------------------------------- |
| Editor      | Everything here                                                                     |
| Participant | Look at every page and breakpoint, select to read, comment on any section; no edits |
| Viewer      | Look at every page and breakpoint, read every section's comments                    |

The room refuses a site change from anyone but an Editor (a `tab-meta` op needs edit).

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

- **Desktop and tablet** (640 and wider): as above; the panels float over the canvas and close.
- **Phone** (under 640): the platform's phone chrome. The canvas draws one frame of the current page, Phone by
  default; the bottom-right cluster's width button (**Phone Width**, **Desktop Width**, **Tablet Width**) steps
  through which, and its **Design** (while something is selected) opens the selection's settings as a bottom sheet
  (Look, Words, Layout with On Phone). The category bar swipes, every kind named, Theme pinned at its end; a kind's
  flyout lies under the bar across the screen, its cards in one column. The page chip opens Pages as a bottom sheet.
  The Theme flyout's Fine-Tune adds **Remix the Look** ([Theme Studio](../030-site/theme-studio.md) "Shuffle and
  Remix"), which is where Shuffle lives on a phone. Editing words, swapping looks, adding sections and changing the
  theme all work on a phone.

## Copy

Title Case for labels and buttons, British English, the item is a **Site**, a route's page is a **page**, and the
platform words (Share, Explorer, Inbox) are the platform's. No "document", no "design" for a site, no "deploy".

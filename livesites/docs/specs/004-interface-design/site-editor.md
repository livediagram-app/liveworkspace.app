# Site editor

The livesites editor is livedesign's canvas editor and chrome, for a site
([Purpose](../001-project-vision/purpose.md), [Domain language](../003-system-architecture/domain-language.md)). It
looks and behaves like every liveworkspace editor: floating pills over the canvas, the same menus, the same Explorer,
the same Share, Comments and Inbox. What is a site's own is the canvas's content and the panels that edit it. This
spec is the site the owner chose from the Work Tracker 1710 illustrations (2026-12).

## The canvas

- The canvas draws **one page on one device**: the current page (the one picked in the Pages sidebar) in one frame,
  never several at once (Thomas, 2026-12-20: "one at a time and a way for the user to switch what they look at"). It
  opens on **Desktop 1440**, the common desktop and laptop CSS width, so the frame is representative of what most
  visitors see.
- **The device selector** is the first thing on the site toolbar, at its far left: one dropdown of devices (Desktop,
  Widescreen, Ultrawide, Laptop, iPads, iPhones including the iPhone Duo folded and open, Pixel, Galaxy), grouped by
  the breakpoint each falls in, with Portrait and Landscape and a Custom size ([Device preview](device-preview.md)).
  The keys **1**, **2** and **3** show Desktop 1440, iPad Pro 11" and iPhone 17, and the command palette has **Show
  Desktop**, **Show Tablet** and **Show Phone**. The choice is remembered per person per site, in this browser
  (`livesites:frame:<site id>`); a phone opens on iPhone 17 unless it remembers a phone.
- **The breakpoint shown is the breakpoint edited**: the selector is the one place that chooses it. The right panel
  edits whichever of Desktop, Tablet and Phone the device shown falls in, and says which in one quiet line ("Right
  panel" below). Changing device keeps the selected section in view (its top brought just under the chrome); with
  nothing selected the page is framed afresh.
- The frame is a live render of the page: the same HTML and CSS the published site gets
  ([The site model](../030-site/site-model.md) "Rendering"), in a shadow root so the editor's styles and the site's
  never meet, as tall as the page, the device's height marked on it as the fold. Links in it never navigate. Over it,
  at screen size, a quiet line names the page and the device, with no size ("Home · iPhone SE"); the route is in the Pages sidebar.
- A screen reader reads the page as a region named for it ("Home at Phone Width, on iPhone 17"). The page's links, buttons and
  fields take no Tab stop in the frame: Tab moves through the editor.
- **A press goes one level in at a time**, as in Framer (Thomas, 2026-12-30: "make the first click select the section
  and a second click go inside it, as Webflow and Framer do"). The levels are the ones Escape steps back out through:
  the section, then an item ([Items in a section](#items-in-a-section); a plan before its feature), then the part
  pressed (a picture, a title, a button). A press on a section that is not selected selects the section, outlined;
  a press inside the selected thing selects the next level under the pointer; a press elsewhere in the same section
  selects what is under the pointer at the depth already selected (with one card's title selected, a press on
  another card's picture selects that picture), or the section on its own space. A press on what is selected keeps
  it. Hovering outlines, faintly, what a press would select: a section that is not selected, or the next level in.
- Two presses within half a second at the same point are a double press of what the first one pressed, even when the
  page has moved under the pointer between them (the first press selects the section, the Design panel opens and Fit
  glides the frame) or the opened panel now covers the point: that second press, its release and its click are the
  frame's, never the panel's. So a double press on a picture in a section that isn't selected selects the picture.
- A double press on words (a text, a button, a link) types into them in place in one gesture, however deep the
  selection was (a double press on a heading of a section that is not selected types into the heading), the word
  under the pointer selected as in any text field (Enter on a selected node selects all its words instead); a double
  press on anything else selects the deepest part under the pointer. In a heading, a button or a
  link, Enter or a press elsewhere keeps the words. In other text (a paragraph, the small line above a heading, a figure
  such as a price) Enter adds a new line, and a press elsewhere keeps them. Shift+Enter adds a new line in a heading
  too; a button's and a link's words stay one line. Escape puts the words back. Words are the page's at every
  breakpoint.
- Words are kept as they were typed, whatever capitals their style shows them in. The small line above a heading shows
  in capitals: "r1 away" typed there still shows as "R1 AWAY", is saved as "r1 away", and reads that way again if the
  style later changes. Line breaks and blank lines are kept (at most one blank line in a row). Opening words and
  leaving without typing changes nothing, and Escape puts back the words as they were, in their own capitals, with
  what is drawn among them (a link's logo, a Rise heading's moving words). While they are typed into, words select as
  in any text field: Mod+A takes all of them, and a drag the ones it passes.
- **Typing goes on while others change the page** (Work Tracker 2220). While someone types into words, another
  person's change to anything else on the page, the same section included, is drawn at once and the typing is not
  touched: the cursor, the selection and what has been typed stay as they are.
  - **Around the words** everything follows the change: the other parts of the section, its layout, its style, its
    place on the page and the site's look. The words' own look (their text style, size and colour) follows it too, with
    the typed words in it.
  - **Another layout** (Swap Layout, a shuffled look) builds the section's parts anew with the words kept: the typing goes
    on in the same words, where the new layout has them.
  - **The same words.** The words being typed are the typist's until they finish, and the page keeps showing them. When
    they finish, the later change stands, as everywhere
    ([Two people, one element](../../../../liveworkspace/docs/specs/011-workbench/two-people-one-element.md)): theirs
    is saved, one toast says "Someone else changed these words too. Yours are kept, and Undo brings theirs back.", and
    Undo does. Finishing without having typed anything, or with Escape, shows the other person's words.
  - **The words went.** Someone deleted them, their section or their page, hid them at the size shown, or moved them to
    another page: typing ends and nothing is selected. What was typed is saved if the words are still on the site. If
    they were deleted they stay deleted, and when something had been typed the toast Undo uses says so: "Someone else
    has changed this since, so their change stays."
  - **The next keys do nothing.** After that, no key reaches the editor, so words typed on never run a shortcut, until
    the person presses somewhere with a pointer, or presses Escape or Tab. A phone's keyboard closes.
  - **Input methods.** While a word is being composed (an accent, Japanese, Chinese, a phone's keyboard suggesting a
    word) its section stays exactly as it is, and the change is drawn as soon as the word is done. Other sections
    change at once.
  - **Undo** takes back the typist's words in one step, and nothing anyone else changed while they typed.
- The page's header and footer are the site's: drawn on every page, edited once.
- **Page transitions on the canvas** (Thomas, 2026-12-29: "the new page style transitions should also take effect in
  the editor when changing page"): changing page in the editor (the Pages sidebar, its rail, the phone's Pages sheet,
  the site map) plays the site's Page Transition ([Theme Studio](../030-site/theme-studio.md) "Page Transitions") on
  the page's frame alone, never the chrome around it: the old page plays the transition's way out, the new page is
  drawn and fitted, then plays its way in where Fit put it, so it lands in its fitted place with no jump after. A
  cross-fade's two halves, which the published page plays together, play one after the other here, the way out
  short. The same keyframes as the published page (`pageTransitionFrames`), played with the Web Animations API on the
  frame's box: a View Transition of the editor's document would draw the frame over the sidebars floating above it.
  A page later in the site's order comes from the right, an earlier one from the left. With None, under reduced motion
  (the system's or the editor's own Reduce Motion) or where the browser cannot animate, the page changes at once.
- **Fit** sets the frame across the room between the Pages sidebar and the right panel's lane, at the largest zoom
  that fits its width (never over 100%: Desktop 1440 is drawn under 100% on most screens), its top just under the
  top chrome; the page then scrolls vertically (the wheel, a trackpad, a drag on a touch screen). An Editor's Fit
  keeps the right panel's lane free only while the panel is open; while it is shut the frame is centred in the room
  the Pages sidebar leaves (the same gap at the right as between the sidebar and the frame; Thomas, 2026-12-29: "I
  expected the page to be centred in the space"). The panel opening, shutting or changing width
  fits again, gliding (at once under reduced motion), unless the person has zoomed since the last Fit, whose view
  is then kept (Thomas, 2026-12-29: "when the right sidebar is not open, I want the content centred in the
  viewport, when its open, fit it between the two", and "only custom zoom stops that not custom scroll"). After a
  scroll the refit still centres the page across and sizes it to the room, and keeps the person's place down the
  page (the point at the top of the view stays there), as every later refit does until a plain Fit. A Fit's glide is never stopped part way by the
  editor's own settling of an earlier Fit (the panel opened just after the site did): that waits, and the glide
  settles when it ends. Fit runs on open, on a page change, when the sidebar collapses or expands, from the zoom
  menu, Shift+1 and the command palette's Fit to Screen (`useSiteView().fit`). **Every change of device zooms to the
  frame's width** (Thomas, 2026-12-20: "when I change the screen size in the top left control, always zoom to width"):
  a device picked, Portrait or Landscape, Custom's width or height, and 1, 2 and 3 all run Fit, so the whole width
  shows between the sidebar and the right panel's lane with its margins, the frame's top under the top chrome;
  never over 100%, so a small phone is drawn at its own size and centred rather than blown up. Zoom, pan and live cursors are the
  canvas's; comments are on sections ([Comments on a section](../030-site/section-comments.md)).
- **Opening a site moves nothing** (Thomas, 2026-12-29: "when loading the editor the page jumps around a bit for the
  first few seconds"). The frame opens on the device the site was left at, read by the site's id in the address
  before the load lands, never Desktop first and the remembered device a moment later. It is drawn unseen until the
  opening Fit has placed it and the theme's fonts have loaded (its words never reflow from a fallback font), then
  fades in where it stays (150 ms, at once under reduced motion; shown after a second however the Fit or the fonts
  fare). Only the site's own Fit frames a site tab: Pages mode's landing frame (the empty row, at
  another zoom) and its reframing as the chrome loads in never run there. Fit's room does not change as the chrome
  arrives: with no right lane yet (or none at all, a Viewer's) the frame is centred as with the lane shut, so the
  lane mounting shut never nudges the page. The top chrome that waits on the load (the category bar's categories,
  and Publish, Share and Call in the corner card) is held unseen until the load has landed, then fades in whole, so
  the bar is never drawn short and then pushed aside by the corner card growing.
- Fit, choosing a page and a section brought into view leave the frame's line clear of the floating top chrome
  (the toolbar, the corner cards and a standing tray under the toolbar), measured as drawn (`topClearance`), and clear
  of the Pages sidebar at the left and the right panel at the right (`siteSideInsets`).
- **A selected section's toolbar is clear of the chrome too.** The section toolbar sits above its section, so a
  section brought into view by selection (a press on it in the Pages sidebar or a comment's thread) comes to
  below the top chrome by the toolbar's own height and gap as well (`sectionToolbarRoom`, measured from the toolbar as
  drawn, 46 px before it is): the toolbar's top never sits under the site's top toolbar. A comment's thread does not
  add it, as its popover is placed by `topClearance` alone.
- **A section always glides into view** (Thomas, 2026-12-20: "Clicking sections should always smooth scroll"): a press
  on a section in the Pages sidebar shows its page first when it is another, selects it, then the view eases there
  over 240 ms (`glideOffset`, the same ease as the canvas's Fit glide); every way a section is brought into view does
  the same (the sidebar, the keys on its rows, a comment's thread). A wheel, a pan or a Fit meanwhile takes over
  where it is. Under reduced motion it jumps at once.
- Export draws the site's pages, not the canvas: each page at Desktop, Tablet or Phone as PNG or PDF, the same render
  the frame draws ([Exporting a site](../020-import-export/site-export.md)).
- Performance: the canvas draws one frame, so a page change, a device change or an edit renders one page once. A
  frame patches only the sections whose HTML changed; a section's render is cached on its object, so an edit renders
  one section and a theme change renders none (the theme is CSS variables). Each section render is measured as
  `livesites:render-section`, and a breakpoint switch as `livesites:switch-frame`.

## Sections

- Hovering a section draws the **Add Section** line under it (over the header: at the top of the page; over the
  footer: at its end), a dashed line across the frame with an Add Section pill. On a header's dropdown (a page's
  links under its parent) there is no line, so it never crosses the open menu. The pill aims the next section at
  that place and opens a short menu at the pill: the bar's galleries (Intro, Content, Media, Proof, Convert, Footers), then
  Connected, then Saved when the site has components, a grid of two columns (368 px wide), one boxed tile each, its glyph, name and kinds centred in it, the kinds in a quiet line under the name
  (Proof: Testimonials, Logos, Stats), never a long list of every kind. Choosing one opens that gallery, its kinds on
  the rail down its side, still aimed there, so a press on a card
  inserts at the line and the flyout's footer names the place ("Click to add it before Features"). Closing the
  flyout or the menu drops the aim. However a section is added (a card, a drop, the line, Duplicate), the
  canvas glides to it once it is drawn and it is selected (Thomas, 2026-12-28: "always smooth scroll to it"); one
  already in view, its top between the top chrome and the canvas's middle, stays where it is, so a copy that lands
  below the screen comes up rather than its toolbar vanishing with the selection. Leaving the frame puts the line away, and it shows only over a frame at least 160 px wide on
  screen (`ADD_LINE_MIN_FRAME_PX`): zoomed further out, its screen-sized pill would cover the frame.
- **An empty page asks for its first section.** A page with no sections of its own (Start Blank, a new page) draws a
  calm empty state between its header and footer on an Editor's canvas, never in Preview or on the published page: a
  card centred in a band of room the frame keeps for it, **Add Your First Section** over one quiet line, four quick
  picks (**Hero**, **Features**, **About**, **Contact**, each its kind's glyph and name, a press adding that kind's
  first layout at the top of the page) and **Browse All Sections**, which opens the Intro gallery. The card is drawn
  at screen size whatever the zoom, as the Add Section pill is; it fades and rises in (at once under reduced motion)
  and goes as the first section lands (`EmptyPageCard`).
- The selected section has its **toolbar** at its top right corner, with its kind and
  look named beside it: **Move Up**, **Move Down**, **Duplicate**, **Swap Layout**, **Save as Component**,
  **Comment**, then **Delete** (with Undo in its toast), always the last (Thomas, 2026-12-28: "delete should always be the right most element"). A header or footer offers Swap Layout and Comment alone. A
  Participant's toolbar holds Comment alone; a Viewer has none ([Comments on a section](../030-site/section-comments.md)).
- A section with an open comment thread has a **pin** on its top right corner, which opens the thread.
  A right-click on a section (a long press on a touch screen) opens the **section menu**: Add Comment or View
  Comments, then an Editor's Move Up, Move Down, Duplicate, Swap Layout and, last, Delete
  ([Comments on a section](../030-site/section-comments.md#on-the-canvas)).
- **The selection fades** (Thomas, 2026-12-28: "when I select it has a border, can you animate that in and out"): the
  selected section's or element's outline, and the hover outline, fade in and out over 160 ms as the selection moves,
  instant with Reduce Motion.
- **A move slides** (Thomas, 2026-12-28: "when I move a section up or down id expect it to animate and slide to swap
  positions"): when sections change order (Move Up or Down from the toolbar, the section menu, the keys or the Pages
  sidebar, an undo of one), each one that moved glides from where it stood to its new place in 320 ms, so a swap
  reads as one; an edit that only changes a section's height moves nothing. With Reduce Motion it is instant.
- **The toolbar never covers the page's content**, following every editor's selection toolbar (livedesign's
  "Selection popover"): it sits just above the section when that covers no words, button, picture or link (the
  section above's own padding, or the canvas over a header); else it flips inside the section's top corner, then
  below the section, then inside its foot, at the right first and then the left. It never covers the selected node
  or the editor's floating chrome, and stays on screen. Only when every place covers something does it take the one
  covering least (`placeSectionToolbar`).

## Items in a section

Every repeating group a layout has is a list a person changes by hand, as in Framer's stacks and Squarespace's list
sections (Thomas, 2026-12-20: every layout "customisable, unique, top quality"): a section's **Items** (features,
projects, pictures, quotes, people, plans, questions, contact details, logos, figures, footer columns), a contact
form's **Fields**, the header's **Links** (its navigation), and every section's own **Paragraphs** and **Buttons**
(Thomas, 2026-12-29: "let me add new paragraphs like we can with things like FAQ items, same with buttons below in
the hero"). Each can be added, duplicated, removed and reordered.
What an item is, each layout's limits and what a new one holds are the Section Library's
([Items](../030-site/section-library.md#items)); the editor's side is here.

- **On the canvas**: with its section selected, a press on an item selects the item, and a press again selects the
  part pressed ("A press goes one level in at a time" above). A part of an item selected (its title, its picture)
  marks the item as well as the part: the item has a quiet dashed outline, and a small **item toolbar** sits just above its top-left corner
  (below it when there is no room above, never over it: Thomas, 2026-12-29: "when I click the button in the top
  right, the toolbar covers it"). Like the section toolbar it keeps off the page's words: when above would cover a
  word, button, picture or link of the page (a hero's paragraph over its first button) and below covers none, it sits
  below; when both cover something, the one covering less (above on a tie). It is drawn at screen size whatever the
  zoom: a **grip** (drag it onto
  another item's place; a caret shows where it lands, and the move commits on release), the item's name and place
  ("Plan 2 of 3"; pressing it selects the item itself), then **Move Earlier**, **Move Later**, **Duplicate** and,
  after a hairline, **Remove** (not red). The arrows point the way the items run: left and right in a row or grid,
  up and down in a column.
- **A paragraph or a button is its own item**: pressing a hero's words, once the hero is selected, selects the
  paragraph itself, so it takes the
  item toolbar ("Paragraph 1 of 2", "Button 3 of 3") and the + handles with no dashed outline (the selection's own
  outline is the item's). Enter or a double press still edits its words; Delete removes it while it is not the last.
- **+ handles**: two small round **+** buttons on the item's edges in the way the items run (the middles of its left
  and right edges in a row or grid; its top and bottom edges, near its right, in a column) add a new item **before**
  or **after** it, with its sibling's structure and placeholder words. The new item is selected. On an item
  shorter than they are (a line of words) they stand a little apart round its middle, and the item toolbar rises
  clear of the one above it.
- **Limits**: at a layout's most, the + handles go and Duplicate and Add are greyed with why ("Cards shows 4 plans
  at most"); at its fewest, Remove is greyed with why. A list that holds exactly one (Big Quote's quote, an FAQ's
  button) has nothing to add, move or remove, so it shows no item toolbar, + handles or dashed outline and no Items
  group: a bar of greyed buttons would be noise. The section toolbar steps aside: it never covers the item
  toolbar or the item.
- **Right panel**: the Design panel of a section, or of an item or any part of one, has an **Items** group named for
  what they are (Plans, Questions, Fields, Links; Paragraphs and Buttons only while one of them is selected, as
  every section has a paragraph) after Look, its count and the layout's most in its label row
  ("3 of 4"). One row per item: a grip, the item's name (its title, else its words, else "Plan 2"), and a More
  button with Move Earlier, Move Later, Duplicate and Remove. Pressing a row selects that item on the canvas; the
  selected one is marked. Rows drag to reorder (a mouse drags the row, a finger its grip) with the Pages sidebar's
  caret, and Alt+Up and Alt+Down move a focused row. **Add Plan** sits under the rows. Rows slide in and out as they
  come and go ([motion](motion.md) "Rows that come and go"). A contact section with a form lists its Fields as a
  second group.
- **A plan's features** are a list of their own (Thomas, 2026-12-29: "I can't add or remove items from the pricing
  lists inside them?"): pressing a feature line, or its tick, selects that feature, so it takes the item toolbar
  ("Feature 2 of 4", pressing it selects the line with its tick) and the + handles, and Alt and an arrow, Mod+D and
  Delete act on it as on any item. With a plan, or any part of it, selected, the Design panel lists that plan's
  **Features** after the Plans, the plan marked in Plans while one of its features is selected; Add Feature sits
  under its rows. The other plans' features are not listed, so the panel holds one short list, not every plan's.
- **A footer column's links** list the same way (Thomas, 2026-12-29: "how do I link Instagram to an actual
  instagram page"): pressing a line of a column selects that line, and with the column or one of its lines selected
  the panel lists that column's **Links** after the Columns, with Add Link under them. A selected line's settings are
  a link's: its Text, then Link's Goes To (None, Page, Website, Email). A line with no link whose words are an email
  address or a phone number says so under Goes To ("Goes to hello@fieldwork.studio by itself."), as the page links it
  ([Section library](../030-site/section-library.md) "A footer column's lines are links").
- **The header's Links** are its navigation: the pages it shows, in the site's page order. Their rows reorder those
  pages (the order the Pages sidebar shows too), More holds Move Earlier, Move Later and **Hide from Navigation**,
  and **Add Link** opens a menu of the pages the navigation leaves out (each Shows in Navigation) and **New Page**.
- **Every change is one commit**: one undo step, saved and sent to everyone in the room as every edit is, through
  the same pure edits agents use (`@livesites/templates/site` `section-items.ts`). Remove's toast names the item and
  offers Undo ("“Complete” removed").
- **Keys**: with an item or a part of one selected, **Alt+Up** or **Alt+Left** moves the item earlier and
  **Alt+Down** or **Alt+Right** later, **Mod+D** duplicates it, and with the item itself selected **Delete** removes
  it. Escape steps from a part to its item (a plan's feature to its plan), then to the section.
- **Phone**: the item toolbar and the + handles show on the phone frame and on a phone, their buttons finger-sized;
  the Site sheet carries the same Items group.
- **Connected sections** have no Items group: their items are their source's
  ([Connected content](../050-connected-content/connected-content.md)).
- A Participant and a Viewer see neither the item toolbar nor the + handles, nor the Items group.

## The chrome

One page preview in the middle, a **Pages sidebar** down the left and the **right panel** down the right, a matching
pair around the frame (Thomas, 2026-12-20). There is no bottom bar and no tab strip: a livesites item is one site
("One site, one tab" below).

| Where        | What                                                                                                                                                                                                                     |
| ------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Top left     | The brand mark, the site's name (press to rename) and the menu, heading the Pages sidebar as its top row                                                                                                                 |
| Left         | The Pages sidebar, full height: the site map, Add Page, and at its foot the editor's own controls (Learn, Tools, Settings, Send Feedback, notifications, Light and Dark)                                                 |
| Top centre   | The site toolbar, centred over the frame: the **device selector** at its far left, then the **category bar** (six galleries of sections, More), then Preview Dark while the theme's Dark Mode for Visitors is not Always |
| Top right    | Who is here (presence avatars), Publish, Share and the account, heading the right panel as its top row while it is open, a card of their own while it is not                                                             |
| Right        | The right panel while something is selected (Design) or Connect Content is open                                                                                                                                          |
| Bottom right | Undo and Redo, the pinned tools, **Style**, Zoom                                                                                                                                                                         |

A tab with no site yet shows **Start a Site** (an Editor's) in place of the toolbar's work: livedesign's palette is
not drawn behind it, and on a phone the bottom-right cluster steps away while its sheet shows. A Start Blank
(`/new?blank=1`, `/new?start=blank`) never does: it opens on the Blank Site already made
([New site route](../007-editor/new-site-route.md) "Start Blank"). Its **×** (or Escape) makes the Blank Site, as Blank
Site's card does: a tab with no site is the fork's wireframe page with livedesign's palette (shapes, arrows, stickers,
charts), which a website builder has no use for, so closing never leaves a tab there. One Undo takes the Blank Site back
off, and Start a Site shows again.

### Start a Site

Start a Site is the start panel every product's editor draws (`createStartPanel` in
`@liveworkspace/workbench/components/start`, bound in `components/start/StartPanel.tsx`), so it has the same structure,
look and motion as livedocuments', livedesign's and livediagram's starts; only its content is its own (Thomas,
2026-12-29: "It also feels very inconsistent with our other apps' start screens"). A header band with its title, line,
search, Help and ×; a rail of groups beside a grid of large cards; the Sync Site to Server strip at its foot. On a phone
it is a sheet risen from the bottom with a grab handle, the rail a row of chips across, the cards one a row.

- **The rail:** **Recommended** first (the first template of each category, the start opening on it), **Start Fresh**,
  then the ten categories in the catalogue's order, each with its count. A category's line says what its first
  templates are for ("Bakery or cafe, restaurant, village pub and 3 more.").
- **The cards:** a template's card is its own home page, live, at Desktop width scaled to fill the card's 16:10 frame
  edge to edge (the shared card's `cover`), over its name and what it is for ("Bakery or cafe"); its page count is in
  its accessible name. On a phone the page stays over the words, a card a row, so the page still reads.
- **Start Fresh:** **Blank Site** (one empty page, a header and a footer, drawn as an outline page in the panel's accent),
  **Describe It** (where AI can be asked; a guest's badged Sign In) and **From a livedesign Wireframe**.
- **Choosing:** a template's card or Blank Site makes the site at once, one undo step, as every start's card does.
  Describe It and From a livedesign Wireframe open their dialog over the start (the dialog hero header, a phone sheet);
  their **Make the Site** makes it and their Cancel goes back to the start as it was. Describe It's field is the shared
  describe field (`DescribePrompt`: Try an Example, the words, voice input, the count).
- **The search:** its words sit inside the field ("Search <count> templates") and find a template by a word of its
  name, label, category, keywords or line, a plural finding its singular; Start Fresh's cards by what someone would type
  for them ("blank", "ai", "wireframe"). Matches are listed under their category, in rail order, never twice; a template
  whose label or id the words name whole, plural or not ("wedding", "weddings", "cafe") leads under Best Match. Nothing
  found shows No Site Templates with Clear Search.
- **Motion:** the shared panel's: it rises in (a sheet slides up on a phone), keeps one height whatever the group shows
  so it never jumps, and the cards cascade in as a group or the words change; reduced motion turns each off.

### The category bar

livediagram's category bar (`CategoryBarButtons`, `CategoryBarFlyout` and `CategoryBarMore` in
`@liveworkspace/workbench/components/palette`), with the Section Library's kinds gathered into six **galleries**
(Thomas, 2026-12-20: "In palette categories always show the preview, like we do in livediagrams diagram category,
then consolidate similar categories into a gallery view with the sub categories on the side"). It is how sections are
added ([The Section Library](../030-site/section-library.md)).

- **The galleries**, in the bar's order, each one word, its kinds its sub-categories (`SITE_GALLERIES`):

  | Gallery | Its kinds, down the side                 |
  | ------- | ---------------------------------------- |
  | Intro   | Header, Hero                             |
  | Content | Features, Text, Gallery, Work, Team, FAQ |
  | Media   | Video, Embed                             |
  | Proof   | Testimonials, Logos, Stats               |
  | Convert | Pricing, Call to Action, Contact         |
  | Footers | Footer                                   |

- **More** (named "More" while the bar is named) holds **Connect** (the connected kinds of `CONNECTED_LIBRARY_KINDS`, filed down the side under their app: Articles,
  Slides and Infographics from livedocuments, Docs from liveknowledge, Forms and Cards from liveplanner, Designs from
  livedesign, Diagrams from livediagram; the same gallery) under the heading **From Your Work** (never a heading that repeats its one row's name), then
  **Concepts** under **Graphics** (the canvas palette's Concepts gallery for a site: Layers, Process and Relationships
  down the side, each graphic a card that adds a Concept Graphic section, [The Section
  Library](../030-site/section-library.md) "Concept graphics"), then **Saved** with its count under **Yours** when the
  site has saved components.
- **Describe** is always on the bar, never in More (Thomas, 2026-12-20: "describe should always be visible to left of
  the light dark mode in the palette"): its own button, a wand, closes the bar immediately left of Preview Dark,
  its glyph alone at every width and the size of Preview Dark (Thomas, 2026-12-20: "remove the label from describe"),
  its name and HoverCard "Describe". It opens **Describe a New
  One**'s flyout as a gallery does (a guest's press opens the Sign In screen instead, [Describing with
  AI](../030-site/site-ai.md) "A guest"), and it is part of the bar's trailing width, so the galleries fold around it.
  Shown where AI can be reached. A gallery the bar has no room for folds into More above them (`siteBarFold`, measured from the
  bar's real widths with one ResizeObserver). Named while at least three galleries fit beside More and Preview Dark;
  otherwise glyphs alone (a tablet). On a phone every gallery shows named and the bar swipes sideways, Pages before it.
- **A gallery's flyout** is livediagram's Diagrams gallery (`PreviewGalleryTab`, 45rem): its kinds down a rail on
  the left, each with its glyph and how many layouts it has (a row of chips on a phone), and the open kind's layouts on
  the right as cards one to a row ([Section Library](../030-site/section-library.md) "In the category bar"). **Every card always shows its preview**: the real section renderer drawing that
  layout at Desktop width in the site's own style, scaled to the card, over its name, **In Use** when the current page
  shows it, and its one-line blurb. A search at the top ("Search sections…") looks through every kind in the gallery,
  its hits in labelled groups. A search with no hits here that another gallery has says where they are instead of a
  bare No Sections Match: "Pricing is in Convert", with **Open Convert**, which opens that gallery with the search
  kept (the galleries in the bar's order, then Connected and Saved; the first with a hit is named). The kind last opened in each gallery is remembered in this browser; the footer names the
  pointed-at card and where a press puts it: "Click to add it after Logos, or drag it onto the page."
- **Press** a card: the section goes where the Section Library puts it (after the selected section, else at the end
  of the current page before the footer, or at an Add Section line's place), is selected, and the flyout closes.
  **Drag** a card onto the page: the flyout fades and lets presses through, and a line across it reads
  **Drops Before Features** (or **Drops at the End**) where it will land.
- **Asked for a kind** (an Add Section line's menu, the command palette's Add Section), the bar opens the gallery that
  holds it with that kind open on the rail.
- **Keyboard and motion** are the bar's: Left and Right walk the bar and More, Down or Enter opens a gallery with its
  search focused, Tab reaches the rail and the cards, the arrows move through the cards, Escape closes the flyout and
  hands focus back. Hover intent waits 120 ms to open and 300 ms to close. Under reduced motion the flyout appears
  without sliding and the cards without their cascade.
- **Roles.** An Editor has all of it. A Participant browses the galleries and their previews, the cards disabled
  ("Only an Editor can add sections"). A Viewer's bar holds the device selector and Preview Dark alone.

### Joined to the corners

The two sidebars join the cards at the top corners the way livedocuments' Contents joins its menu box
([livedocuments Pages mode](../../../../livedocuments/docs/specs/007-editor/pages-mode.md) "Joined to the menu box"):

- **Left**: the Pages sidebar rises to the canvas's top and the menu card (brand mark, the site's name, the menu
  button) becomes its first row: the card's own border, fill and shadow give way to the sidebar's surface, a hairline
  under the row, the sidebar's outer corner square against the window's edge and its inner top corner rounded
  (`rounded-tr-2xl`), a soft shadow on its inner edge.
- **Right**, the same mirrored: while the right panel is open it rises to the top and the corner card (presence,
  Publish, Share, the account) is its first row, right aligned, the panel's inner top corner rounded
  (`rounded-tl-2xl`). With nothing selected and Connect Content closed, the card stands alone as on every editor
  (Style is a popover and never joins it).
- The panel slides in from the right and the card's frame eases into it in 200 ms (`motion-safe`); under reduced
  motion both simply appear. The shared pieces are `DockedSidebar` (the aside, its join band and its resize handle,
  `@liveworkspace/workbench/components/canvas/DockedSidebar`), `MenuJoinBand` and the corner card's `joinedWidth`
  (`EditorCornerActions`).

### Pages sidebar

The site's structure, always there on a desktop (Thomas, 2026-12-20: "a permanent left sidebar, for pages ... to
show a website structure", rather than a document's pages flowing one after another). It replaces the Pages pop-over and the toolbar's
Pages button. The logo that heads it carries the **Beta** badge beside it (`BetaBadge` from `@liveworkspace/ui`), as the
landing page's header does (Thomas, 2026-12-29: 'Add a "BETA" badge next to the logo in the landing page and the
editor').

- **Pages and Dashboard**: for an Editor of a site saved to the cloud, a two-part switch at the sidebar's top, as
  liveknowledge's Pages and Recent, in place of the word Pages. **Dashboard** puts the
  [Site dashboard](../040-publishing/site-dashboard.md) where the page is and its jump links where the site map is; Pages
  comes back to the same page and place. The rail shows the two as icons over its pages, and a phone has the switch in its
  top row while the dashboard shows, with a Dashboard button beside Pages in the toolbar until then.
- **A site map by route**: Home at the top with a house, then each page in the order of the site's pages, a page
  nested under the page whose route is its parent path (`/services/repairs` under `/services`; `siteMap`,
  `packages/design/src/site/site-map.ts`). A page with no parent page among the site's stands at the top level.
- **A quiet row** (Thomas, 2026-12-20: "the left sidebar with pages needs to look way better"): one line, 48 px, a
  picture of its page's top (Thomas, 2026-12-28: "the pages in the left sidebar should carry a preview of the top of
  the page, like pages in livedocuments do": the header and the page's first section as the frame draws them at
  Desktop, 58 by 36 px (an even height, so it centres in its 48 px row), in the frames' scheme (dark while Preview
  Dark is on), live as the page is edited, the house on Home's and the collection glyph on a collection
  page's in its corner, ringed in the brand colour on the current page), its title, and at its right end its address in a quiet tone ("/menu",
  "/services/repairs" under /services, "/journal/*" for a collection's page per entry; "/" on Home), the same
  address its name gives a screen reader. An address too long for the row loses its start to an ellipsis, so its
  last part stays in view; short of room, the address gives way first (to 48 px of its last part), so a long
  title keeps most of the row. The current page (the one in the frame) sits on a soft brand tint with its title in semibold. Rows share one left edge: a nested page steps in 16 px with a hairline guide down from its parent.
- **The navigation**: the header lists the site's pages in the site map's order, so a row needs no number. A page left
  out of the navigation shows an eye with a line through it in place of its address's tone, its title quieter
  ("Hidden from Navigation" to a screen reader, its hover card saying the page is live at its address). A collection
  page (`/journal/[slug]`) is never in the navigation and says so.
- **Pressing a row shows that page** in the frame (and Fit frames it). The keyboard moves through the rows as a tree
  (Up and Down, Home and End, Enter shows the page).
- **A page's sections**: a page with sections of its own has a small chevron before its glyph ("Show Sections of
  Menu"), and Right and Left on its row do the same: open, it lists the page's sections in order under the row, each a
  28 px row with its kind's glyph and name (Hero, Features ...), on the parent's guide line, the selected one
  highlighted. Pressing one shows its page, selects the section and brings
  it into view in the frame, as a press on the frame would. The header and footer are the site's, not a page's, so
  they are not listed. Which pages are open is kept while the editor is open, not saved.
- **Actions in place**, an Editor's, from the row's **More** menu (its ⋯ takes the address's place while the row is
  pointed at, focused or current, and always on a touch screen; also a right-click on the row; on the current row
  the address is not drawn behind it at all, so a long title has the address's room) and keys on the
  focused row: **Page Settings** (Title, Address checked as typed with the reason when it cannot be used, Search
  Description, and the page's own Social Picture ([Publishing](../040-publishing/publishing.md) "Site Pictures"); a popover anchored to the row's More button, **never inline** in the sidebar (Thomas, 2026-12-20:
  "page settings should be a popover never inline"): the workbench's control menu, Tab through its fields, Escape or
  a press outside closes it and hands the focus back to More; a sheet on a phone), **Add Page Inside** (a child page,
  its address under this page's, starting out of the navigation because the header lists pages in one row), **Rename** (F2), **Set as Home Page**, **Duplicate Page** (the copy, "<title> Copy", lands after the page, is
  shown in the frame and starts its rename in its row, its title selected, so it is named as it is made), **Show in Navigation** or
  **Hide from Navigation**, **Move Up** and **Move Down** (Alt+Up, Alt+Down), **Move Into Page Above** and **Move Out**
  (Alt+Right, Alt+Left), **Delete Page** (Delete; one undo step, the toast's **Undo** brings it back with its
  sections). Moving a page into another, or out, changes its address and its children's with it, so the site map
  stays true (`reparentPage`); a move that would pass three levels or clash with another address is refused with
  the reason. A verb that can never apply to the page where it stands is left out of its menu, not greyed: Home has no
  Add Page Inside or Set as Home Page, the first page no Move Up, a top-level page no Move Out. A verb held back by a
  limit (the site's page limit, its last page's Delete) stays, greyed, with why.
- **Drag**: rows reorder by drag as every editor's lists do (`useRowReorderDrag`): a mouse or pen drags a row by its
  head, a finger by its grip, a caret shows where it lands, the row dims while it moves, and the move commits on
  release as one undo step. Dropped on the middle of another row, the page moves inside it (the row lights to say
  so); dropped between rows, it takes the place and the parent of the rows it lands between.
- **The foot row**, pinned under the scrolling list as livedocuments' Contents foot is (Thomas, 2026-12-20: "Add Page
  should be sticky bottom like in livedocuments, and the collapse button should be there also"): **Add Page**, a wide
  outlined button with its +, then **Preview** and **Collapse Pages**, 38 px squares at its right (Thomas, 2026-12-29:
  "I want a preview button next to Add Page in the left sidebar"), all in the workbench's `contents-foot` outline,
  evenly spaced; Add Page gives up the room, so the row never wraps (at the sidebar's narrowest its + gives way and
  the words stay whole). Preview is the eye
  alone and opens the Publish panel's own Preview ([Preview](#preview)). **Add Page opens a popover** above it (Thomas, 2026-12-28: "Add Page should use a popover
  that lets me choose the title and url"), as Page Settings is, never inline, as wide as the foot row it stands over
  so it never overhangs the sidebar at any width it is dragged to: **Title** (its example "Like Menu", short enough
  never to be cut at the sidebar's narrowest), and **Address**, which
  follows the title (`suggestRoute`, or under the parent for Add Page Inside) until it is typed into and is then
  checked as typed with the reason when it cannot be used; Enter or **Add Page** adds it, Escape, Cancel or a press
  outside drops it. Its fields, and Page Settings', carry their labels inside them, as the Design panel's do, one
  32 px height and one focus ring. Add Page Inside opens the same popover at the row's More. Under Address, for an Editor who can
  describe with AI, **Build with AI** is a row with a switch (off by default, the last choice remembered): on, Add
  Page adds and opens the page as ever, then fills it with sections written from its title and the rest of the site
  ([Describing with AI](../030-site/site-ai.md) "Build with AI's page"); a guest's switch stays off and asks them to
  sign in ("A guest"). **On a phone** Add Page (and Add Page Inside)
  opens as a bottom drawer (the workbench's `PhoneDrawer`, as Page Settings does) instead of a popover (Thomas,
  2026-12-29: "I also want the Add Page to be a modal or drawer on mobile, rather than a popover"): the grab handle,
  the title **Add Page**, the same Title, Address and Build with AI, and **Add Page** full width at its foot above the
  safe area; it rises in (at once under reduced motion), and a field being typed in stays above the keyboard
  (`useFloatingKeyboardAvoidance`). Someone who cannot edit has Preview and Collapse Pages alone at the row's right.
- **Collapse** folds it to a **slim rail**, a floating card under the menu card holding one button per page (the
  house for Home, a page or collection glyph otherwise, named in its hover card), the current page pressed, then at
  its foot **Add Page** (a +, which opens the sidebar with Add Page's popover), **Preview** (the eye) and **Expand
  Pages**, just above
  the editor's controls. The choice is remembered in this browser
  (`livesites:pages-sidebar`). Collapsed, the menu card stands alone and Fit uses the room the sidebar gave back.
- **A peek** (Thomas, 2026-12-28: "hovering over it should temporarily open it, clicking it should open it
  permanently"): with a mouse, resting on the rail for a moment (150 ms) lays the whole sidebar over the canvas,
  the frame left where it is; it folds again once the pointer has been off it for 300 ms. A press on the sidebar
  itself (its head, the empty room under the pages) expands it for good; a press on a page, a control or a field
  does only what it does, and the peek stays a peek. Touch has no peek.
- **Width**: 248 px at the panels' UI scale, wider on wide windows and resizable by its edge as livedocuments'
  Contents is ([Sidebar width](../../../../liveworkspace/docs/specs/011-workbench/sidebar-width.md)).
- **The head** reads **Pages** alone, no count beside it (Thomas, 2026-12-28: "No need for the badge after Pages"); its controls are in the foot row.
- **Its foot** holds the editor's own controls the bottom bar held: Learn (while a tour is on offer), Tools, Settings, Send Feedback, the
  notifications bell and Light and Dark, each a 32 px icon button, spread **evenly** across the sidebar's width with
  the same space between every two (Thomas, 2026-12-20: "the icons are randomly spaced"), the first lined up with
  the rows' glyphs. The bell and Light and Dark are each their own place in the row, not a pair.
- **Phone**: no sidebar; the toolbar's **Pages** button opens the same site map as a bottom sheet
  (`SitePagesSheet`), its foot holding Add Page pinned under the list, in the same outline, with Preview a 44 px square
  at its right, and the editor's controls.
- **Participant and Viewer** see the site map read-only and move between pages with it; no More menu, no drag, no
  Add Page.

### Right panel

Down the canvas's right on a desktop, joined to the corner card ("Joined to the corners"), 300 px at the panels' UI
scale; Fit keeps the lane at that width. It holds one thing at a time. Style is not one of them: it is a popover from
the bottom-right Style button ([Style](#style) below), and the two are never open together. **Opening Style closes
the right panel** (Thomas, 2026-12-30: "if I click Style to open the style [popover], close the right sidebar if it's
open"), whatever it holds and however Style is opened ([Style](#style), "Opening"). **A selection takes over from Style** (Thomas, 2026-12-28:
"that should take precedence if I click an element while style bar is open"): picking a section or element while
Style is open closes Style and shows that selection's Design panel. **A click on the empty canvas closes it** (Thomas, 2026-12-29: "if I
click on the canvas around the page - outside it - close the right sidebar"): a press and release on the canvas
around the pages, outside every frame, its label and any control, lets go of the selection and closes the panel. A
press that travels more than 4 px pans and closes nothing (`useCanvasClickAway`).

- **Design**, while something is selected (an Editor's): titled with what is selected ("Heading in Hero", "Hero
  Section"), an item and its parts by what the items are ("Quote in Testimonials", "Plan Title in Pricing",
  "Feature in Pricing" for a plan's feature line, "Paragraph in Hero"), never the library's generic "Item". It has **no Desktop, Tablet and Phone tabs** (Thomas, 2026-12-20: "I don't like how I can select desktop
  tablet phone in the right sidebar"): it edits the breakpoint the device shown falls in, and its first line says which,
  read only: the breakpoint as a small chip with its glyph, then what an edit there does. **Desktop**: "The base for
  every size." **Tablet** or **Phone** with nothing of its own: "Changes here override Desktop." With overrides: a dot,
  what it has of its own ("Own alignment and spacing") and **Reset to Desktop**. Each setting overridden at the shown
  breakpoint keeps its dot and its own Reset to Desktop. To edit another breakpoint, choose a device in it.
- **Example words are quieter than real ones**: every livesites field's placeholder (the Design panel's, Add Page's
  "Like Menu" and "/menu", Page Settings', Describe New One's, the custom domain's) is slate-400 on white and, in dark,
  slate-400 at 80% (`PLACEHOLDER`): under the labels' slate-400, which as a placeholder read nearly as bright as typed
  words, yet still 5:1 on a field's box, since secondary text in dark is never slate-500
  ([Colour scheme](color-scheme.md)) (Thomas, 2026-12-30, decision 5A).
- **Groups in containers** (Thomas, 2026-12-29: "related settings should be grouped together, IE all the layout items
  in a container, so its easier to distinguish between categories"): each group of the Design panel (Content, Layout,
  Colour, Frame, Visibility and the rest) sits in a container of its own, a rounded tinted card with a hairline
  border and its name at its top, 12 px from its neighbours and the panel's sides. Neighbouring groups alternate
  their fill so they never run into one (Thomas, 2026-12-29: "make the categories alt colored in the right sidebar so
  they don't blend into one"): the first, third and every odd group on the panel's tint, the even ones on the second
  (white with a hairline shadow in light; in dark the odd ones a shade under the panel and the even a lighter slate). Only the groups shown count, so a group the
  selection has no use for never breaks the alternation, and folding one changes nothing.
  Each group's name carries a small glyph of what it sets before it (Thomas, 2026-12-29: "Add Icons to the right
  sidebar categories"); a group of items takes Layers. The whole heading row, edge to edge of the card, is the fold's
  button, so a folded group opens from anywhere on it and an open one closes from anywhere along its top (Thomas,
  2026-12-29: "the whole accordion should open and the whole top section should close").
  A group's name folds and unfolds it, a chevron at its right (Thomas, 2026-12-29: "let me collapse and expand the
  categories in the right sidebar"); which are folded is kept in this browser, by name, for every selection. Untouched,
  the finer groups start folded (Layout, Background, Colour, Frame, Size, Orientation, Visibility, Motion, Around the
  Pages) and what the selection is starts open (Content, its picture, icon, logo or link, its items, its Template, where
  its answers go) (Thomas, 2026-12-29: "collapse categories in the right sidebar by default except the most critical
  ones"). A group eases open and shut, its height and its settings' opacity over 200 ms, still under reduced motion
  (Thomas: "they should animate open and closing"). The fold's chevron always ends the heading row, after any count or Play beside the name, so every
  group's chevron sits on one line at the card's edge. An Items group's rows wrap a long name to two lines rather than
  cutting it to one, and their grips read at the same weight as their numbers.
- **A Concept Graphic section's Rows**: with the whole section selected, a group named for its graphic ("Pyramid",
  "Hub and Spoke"), open at first, holds the graphic's rows in the canvas's own row editor as cards (one per stage,
  tier or step: its number, the label as its first line, the note where the graphic draws one under it, both growing
  to fit their words, and a More menu for Move Earlier, Move Later, Duplicate and Remove; a drag by the number moves
  it; Add under the cards within its bounds; [Concept graphics](../009-elements/concept-graphics.md) "Editing") and,
  for a Cycle or a Hub, its **Centre**. An edit lands on leaving the field, one undo step, and the picture redraws
  with it.
- **Connect Content** takes the panel's place the same way while open. Sections are added from the category bar's
  flyouts, which open under the bar and leave the right panel as it is: the new section is selected, so the panel
  shows its Site.

Below that line, only what applies, in plain-word groups (Thomas, 2026-12-20: "Improve the UX of the Right sidebar
editing fields, some are terrible, we want world class, amazing and intuitive for every one"). A field's label sits
inside its control, never in a row above it (Thomas, 2026-12-29: "labels inside controls, never duplicated above"):
at the leading edge of a one-line field, a colour field, the Style button and a row of glyphs, one width for all so
their values start on one line ("Text", "Style", "Align"), and as a caption over a box of several lines or a grid of
tiles; a choice its group already names (Link's Goes To, as None, Page, Website and Email; an Image's or a Logo's Picture) shows no label of its
own. Its accessible name stays the control's. A slider keeps its 20 px label row, its label on the left and its
step and size on the right, the slider full width below; a setting overridden at the breakpoint shown shows its dot
and Reset to Desktop in a row over its control. Every control is 32 px tall (44 px hit areas on touch), and a choice
that is visual is picked by its picture, never by a word list.

- **Template** (a section; Thomas, 2026-12-29: "Look -> Template"): its kind's variants as small live thumbnails, two
  across (the panel's grid of tiles): each tile the layout drawn by the editor's own render in the site's theme (the
  gallery card's picture, its top 64 px, the rest faded), its name inside the tile under it, wrapping to two lines
  rather than clipping and optically centred in its band, trimmed to its cap band (`text-optical-line`, the optical
  audit's rule); the one in use ringed. Choosing one swaps the layout, words kept (Thomas, 2026-12-29: "replace
  the word chips with small live thumbnails of each layout").
- **Add Eyebrow** (a section, or its heading, with no eyebrow): an eyebrow is optional ([Section
  library](../030-site/section-library.md) "Content"), so one without offers it back as a dashed Add Eyebrow button,
  like an Items group's Add. One press sets an eyebrow just before the heading, drawn as the layout draws its own (in
  an accent band's ink, centred over a centred heading), selects it, as a new item is (Enter or a double press edits its
  words); one undo step takes it away. A section that has one offers nothing: its eyebrow is removed like any other text, and Add Eyebrow
  comes back.
- **Content** (text, a button, a link): the words, live as they are typed (one line for a button or link, so Enter
  ends it; a growing box for text). Text adds **Style**, a list of the site's text styles each drawn in its own face,
  weight and case, with how many places use the one chosen, and **Align**, three alignment glyphs (aligned words fill their column's width, so the choice always shows). A button adds
  **Look**, three small buttons drawn as the site draws them (Filled, Outline, Plain).
- **Field** (a form field): its **Label**, its **Kind** as the panel's choice tiles (**Text**, **Email** or **Long
  Text**, a box of several lines), and its **Example**, the placeholder words in the box until a visitor types (Example, not Placeholder, so the name fits inside its field). Like a text's
  words they are the page's at every size, set on Desktop. A field's group was missing before (Thomas, 2026-12-29:
  "review all UI"): a selected field showed only Visibility and Motion.
- **Link** (a button or link, and a project in a Work section, or any part of one but a button or link of its own: the
  link is the whole project's, the same at every size, [Section Library](../030-site/section-library.md#a-projects-link)): **Goes To**, as the panel's choice tiles, **None**, **Page**, **Website** or **Email**; then the page
  (a list of the site's pages, each with its address, ending with **New Page…**) or the address. New Page… asks for a
  name in place (the address it will get shown under it, Enter to add, Escape to go back to the list) and adds that
  page with the link pointed at it, in one undo step, so a button can lead to a page that doesn't exist yet. It is
  left out once the site has its most pages. A website typed without `https://` gets it
  when the field is left; an email is checked as it is typed and says when it isn't one, and so is an address the site
  would never write as a link (`safeHref`).
- **Image**: the picture as a thumbnail card with **Replace** and **Remove** (a picture, else its built-in art, the
  card then labelled **Built In** with the art's name). Replace opens the editor's **image picker**, the one every
  product's editor uses: **Upload** (choose, drop or paste a file), **Gallery** (the person's and their team's
  pictures), **Search** (openly licensed pictures) and, in livesites, **Built In**: every built-in picture
  (`BUILT_IN_IMAGES`, drawn in the site's colours), so a picture can always go back to one. A picture taken from
  the picker is stored as its picture address (`/api/images/<id>?d=<site>`; an Offline site's is the picture
  itself, made small enough to keep); Remove goes back to the built-in art. **Alt Text** under it ("Describe it for
  people who can't see it"). **Use a Link**, a disclosure under the card, takes a web address instead.
  **Frame**: **Fit** (Fill or Fit, each a glyph), **Shape** (Original, Square, 4:3, Tall, Wide, Banner, each a small
  frame of that shape) and **Width** (a slider from 160 px to 1280 px with **Column** at its left end, which is no
  fixed width). In a section with **Pictures** (below), Frame has the picture's own choice in place of Fit and Shape:
  **Show** (Whole, Own Shape or Fill, the section's until one is pressed); once it fills its frame, **Keep in View**, the
  picture itself with nine places over it, the pressed one marked and the part the frame cuts faded (measured from the
  frame on the canvas; arrow keys move it); **Shape**, with **Auto** first; and, once any is its own, **Use the Section's
  Choice**, which clears them. They are the same at every size.
- **Pictures** (a Work, Gallery, Features or Hero section with a picture selected;
  [Section library](../030-site/section-library.md#pictures-whole-or-filling)): **Show** as three small drawings, **Shape**
  as a row of frames with **Auto** first, and in Showcase **Size** as a slider (Small, Medium, Large, Full, with its px).
  A line under them says what Auto is and how many pictures have their own choice. A Work section with no choice made,
  one from before there was one, opens with a notice that the edges of its pictures may be cut off and **Show Whole**. A
  section of videos alone has Shape and Size only. A link's share picture
  ([Section library](../030-site/section-library.md#a-links-share-picture)) reads as Whole and is never said to be cut; a
  line says it keeps its own size until a Shape or Size is chosen.
- **Content** (a Features item selected; [Section library](../030-site/section-library.md#a-features-subtitle-and-detail)):
  its **Title**, **Subtitle**, **Detail** and **Text** as fields, those it has. A quiet dashed button adds each part it
  lacks (**Add Subtitle**, **Add Detail**; **Show 2018 to 2022** for a detail kept hidden), putting the typing in its new
  field. While an item has a part others lack, **Add Detail to All 4** gives it to every one. With a word of the item
  selected, the buttons alone show, as **Item Parts**.
- **Details Sit** (a Features section or item, once an item shows a detail): **Above**, **Beside** or **Own Column**, drawn as
  small items; where the layout has no room for a column it says the details sit above.
- **Logo** (a header, or its brand, selected): the logo left of the site name ([Section library](../030-site/section-library.md)
  "A header's logo sits left of its name"; Thomas, 2026-12-29: "Headers should allow me to have a logo to the left
  of the site name"). The same thumbnail card as Image, with **Choose a Logo** while there is none, else
  **Replace** and **Remove**; Replace opens the same image picker, without Built In (a logo is the person's own
  picture), and Use a Link takes a web address. Remove takes the logo away, leaving the name. The logo is the same
  at every size, so it is set on the brand's Desktop base whichever breakpoint is shown.
- **When Scrolling** (a header selected, under its Logo): **Scrolls Away** or **Stays in View**, drawn as two small pages
  scrolled part way, with a line on what the choice does and **See It in Preview**, which opens the site's Preview tab,
  since the canvas does not scroll as a site does. The same at every size
  ([Section library](../030-site/section-library.md#a-header-that-stays-in-view)).
- **Logo** (a logo in a Logos section, its picture or its name selected; [Section library](../030-site/section-library.md)
  "A logo may be a picture"): the same thumbnail card as Image, a built-in mark drawn in the site's colours with
  its name, the person's picture, or **Shown as Words** while it has neither. **Replace** opens the image picker,
  its **Built In** tab the twelve logo marks (each drawn with the logo's name); **Remove** takes the picture or mark
  away, leaving the name as words. **Name** under it, the company's name: the words shown without a picture and the
  picture's alt text. A logo has no Frame or Alt Text of its own.
- **Remove Background** (Thomas, 2026-12-29: "I need the ability to remove background on any images in livesites if
  I choose, like logos, images I bring in etc"): under every picture card whose picture is the person's own (an
  upload or a gallery or search picture), an Offline site's or one from a link, one full-width button, **Remove
  Background**, with an eraser glyph: an image's picture, a header's logo, a Logos section's logo, and a background
  picture or a video's poster. Built-in art and logo marks never offer it. It is the shared cut-out
  ([Remove Background](../../../../liveworkspace/docs/specs/011-workbench/remove-background.md)), run in the browser:
  - **While it runs** the button gives way to a quiet row in its place on the card: what is happening
    ("Preparing the picture…", "Downloading the background remover, 12 of 47 MB", "Finding the subject…", "Saving the
    cut-out…"), a thin progress bar under it and **Cancel**. The panel and the canvas stay in the person's hands, and
    another picture's Remove Background meanwhile says "One background at a time" on the row. The run is the
    picture's own, so choosing something else and back finds the row where it was.
  - **Done**, the picture on the canvas is the cut-out at once (one edit, one undo step), kept as a new picture in
    the gallery beside the original, and the button reads **Restore Background** (an undo glyph), which puts the
    original back. Undo does the same. Replace, Remove, Use a Link and a built-in choice forget the original.
  - **When it can't** (the picture can't be read, no subject, a full gallery, a device without the memory), the row
    says why in amber with **Dismiss**, and nothing changes. Another picture on the card (Replace, Remove, Use a
    Link) forgets those words, so a new picture always offers Remove Background.
  - Each row that follows another slides in, and stays still under reduced motion. A cut-out is published like any
    picture of the site's, from the site's own address ([Images](../009-elements/images.md) "A site's pictures").
- **Logo Style** (a Logos section selected, under its Logos list): **Colours**, two tiles each drawn as a small row of logos, **Original
  Colours** and **Monochrome**; then **Logo Height**, a slider from 20 to 96 px. Both are set on the section's
  Desktop base.
- **Built with livesites** (a footer section selected): the same setting as the Publish panel's, drawn the same
  ([Section library](../030-site/section-library.md) "Built with livesites"): one row at the panel's 300 px with no
  wrapping, the line as visitors see it ("Built with" and the livesites logo, faded while hidden) and a small switch,
  then one short line under it. On Free the switch is on and locked (a lock in its knob) and the line reads "Pro can
  hide it." with the Pro badge and a quiet **Upgrade** link; on Pro it reads "Ends every page. Changes at the next
  publish." (Thomas, 2026-12-29: "UI here for badge is awful, wrapping").
- **Layout** (a group or section): **Direction** (Stack, Row, Grid, each a glyph); **Columns** for a grid; **Gap**;
  **Padding** for a group, a section's **Spacing** and **Width**; **Corners**. Under **More Layout**, closed at first:
  **Reverse Order** for a row and **Equal Heights** for a row or grid, each a switch. At Phone, **On Phone** (Stack,
  Swipe Row or Two Up); with a whole section selected at Phone, On Phone sets the section's main row or grid (its
  Items, else its first row of two or more), so the choice o1-phone shows is one tap away.
  A group turned to Grid starts with a column for each thing it holds, two to three (a card's icon and words take
  two, never one beside an empty column). Turning a card Side by Side or Grid keeps its icon tile the size it is
  stacked, at the top of the words, never stretched to their height nor squeezed narrower (Thomas, 2026-12-29: "side
  by side and grid breaks layout?"): the one renderer's, so the published page matches.
- **Icon** (an icon): the site's icon set as one grid of glyph tiles, six across, the current one raised; a press
  swaps the glyph and keeps its colour and size (Thomas, 2026-12-29: "how to change this icon?").
- **Colour**: **Text** (text, an icon, a group or section), a full-width
  field showing the colour in force (its chip and name) that opens the one
  [colour picker](colour-picker.md) beside the panel: **Auto** (no colour) leading, the site's palette roles as its
  Theme Palette (picked as roles, so they follow the Theme), the standard colours, and Custom colours with the custom
  colour editor (any colour, its hex, the eyedropper). The field names it after its label (a role's name, or a custom colour's).
- **Background** (a group or section, its own group after Colour; Thomas, 2026-12-29: "I want to be able to set
  picture or video backgrounds on sections optionally", and "I want background to be a whole seciton where I can
  choose colour, picture, video or even the things in livedocuments like designs"): **Show** as six tiles, three
  across, each its glyph with its name inside it (no readout above): **Colour**, **Gradient**, **Pattern**,
  **Design**, **Picture** and **Video** ([The site model](../030-site/site-model.md) "Sections and nodes"). Under it,
  the chosen one's settings, at the breakpoint shown. A fill starts from the colour there was (a gradient from it to
  the page's colour, a pattern over it). Choosing Picture or Video for the first time starts it with a Text overlay
  at 65%, so the words read at once; choosing a fill after it turns the picture off, keeping it for later.
  - **Colour**: one colour field (Auto, the Theme Palette, any colour).
  - **Gradient**: **From** and **To** (colour fields), **Angle** (a slider, 0 to 315 degrees) and **Moves Slowly**.
  - **Pattern**: Dots, Grid or Lines (tiles drawing each), its **Colour** (the ground) and **Pattern Colour**.
  - **Design** (Thomas, 2026-12-29: "Why not all the other amazing ones from livedocuments?"): every livedocuments
    page design that suits a section ([The site model](../030-site/site-model.md) "Sections and nodes"). A tile the
    panel's width shows the one in use, drawn whole at a section's shape, its name, family and a chevron inside it under the picture;
    it opens a popover (a sheet on a phone) of the designs one family at a time: the families as chips across its
    top (Gradients, Geometric, Organic, Texture, Light, Bold, Tech; the gallery opens on the chosen design's), then
    the family's designs three across, each a small live preview in the site's colours (light or dark as the frames
    are) with its name under it. A preview's ring darkens quietly under the pointer and the chosen one is ringed in
    the brand colour; switching family fades the grid in, still under reduced motion. The popover is the tile's own
    width, so it never sticks out past the panel's edges. Choosing one closes it. Under
    the tile: **Style** (for a design with styles: each style drawn small with its name inside its tile),
    **Strength** (a slider: Faint, Soft, Medium, Strong, Full, the design's own default read as the nearest) and,
    for a design that moves, **Moves Slowly** ("Its light drifts on the published page. Still for anyone who asks
    for less motion."). A new design starts at its own defaults; Moves Slowly carries over where it can move.
  - **Picture**: the image's own picture card (a thumbnail with Replace and Remove, opening the one image picker:
    Upload, Gallery, Search and Built In; Use a Link under it).
  - **Video Link** (Video only, first): the address of an MP4 or WebM file, with the line "Plays muted and on a loop.
    Phones and anyone who asks for less motion see the poster. Publishing keeps a copy, up to 25 MB." Under it the
    same picture card is its **Poster**, without Use a Link, so a video shows one address field (Thomas, 2026-12-29:
    "when using video background I see two url fields?").
  - **Overlay**: a colour field (None leading, then the theme's roles and any colour) and, while there is one,
    **Strength**, a slider (None, 20%, 35%, 50%, 65%, 80%).
  - **Picture Opacity**: a slider (0% to 100% in steps of 10, read out above it), how much of the picture or video
    shows, apart from the section's own Opacity (Visibility), so words over a faint picture stay at full strength.
  - **Fit** (Fill or Fit) and **Position** (a three by three grid of the part kept in view), each tile its picture
    with its name inside it.
    The picture, the poster and the video are set on Desktop's base whichever breakpoint is shown (the same at every
    size); Overlay, Strength, Picture Opacity, Fit and Position are set at the breakpoint shown, with their dots and Reset to Desktop.
    A fill chosen after keeps the picture and video, so choosing Picture or Video again brings them back.
- **Motion** (every section and node; [Animation](../030-site/animation.md); Thomas, 2026-12-29: "make it possible to
  add the sort of animations one might expect on a website, like fades etc and then let me configure them in the
  right sidebar"): **Play** at the group's top right replays it on the canvas. **Theme Reveal** first, a switch
  (Thomas, 2026-12-29: a person can turn on the theme's reveal without the AI): its hint says what it is, "Rises in
  with the theme's Motion, so the whole site moves alike.", and what it does to an Entrance: with one chosen, "Turning
  it on replaces the Entrance."; while on, "Choosing an Entrance turns it off."; with the theme's Motion None, "Still
  while the theme's Motion is None. Choose one in Style.". A node has a reveal or an entrance, never both: switching
  it on takes the Entrance off (back to None) and choosing an Entrance switches it off, each one undo step, and
  either plays once on the canvas. **Entrance** as twelve small tiles,
  four across, each a glyph of its movement with its name inside it (no readout above): **None**, **Fade**, **Fade
  Up**, **Fade Down**, **Fade Left**, **Fade Right**, **Zoom In**, **Zoom Out**, **Blur In**, **Slide Up**, **Flip**
  and **Rise**; a tile's glyph plays its movement while it is hovered. With one chosen: **Duration** (a slider, 0.2 s
  to 2 s, the theme's until moved, read out as "0.7 s Theme"), **Delay** (a slider, None to 2 s), **Easing** (Theme,
  Smooth, Bouncy, Snappy, Linear, each a curve glyph), **Plays** (Once or Every Time, the words inside the tiles) and,
  for a group or section, **Stagger Children**, a switch, with **Step** (a slider, 40 ms to 300 ms) while on. For a
  button, a group or a picture, **Hover**: None, Lift, Grow, Glow or Tilt, each its name inside its tile. Motion is set
  on Desktop's base whichever breakpoint is shown (it is the same at every size). Changing any of it plays it once on
  the canvas; nothing plays as the canvas redraws. The canvas plays entrances as they scroll into its view and hovers
  under the pointer, and the theme's own Motion (reveals, the button lift, moving fills and marquees), as the published
  page does ([Animation](../030-site/animation.md) "The editor and Preview").
- **Visibility**: a switch, **Show on Desktop** (Tablet, Phone), and **Opacity** (every node and the whole section;
  Thomas, 2026-12-29: "On images and other elements I want to be able to configure opacity"), a slider from 0% to
  100% in steps of 10, its step read out above it ("60%"), an agent's value read as the nearest step. Opacity is set
  at the breakpoint shown, with its dot and Reset to Desktop; a section's fades the whole of it, its background with
  it (a background picture's own is Picture Opacity). It shows on the canvas, in Preview and on the published page
  alike.
  A whole section also has **Show Between Dates** under Opacity, which makes a rule that puts it up and takes it down
  ([Automations "Shortcuts"](../013-workspace/automations.md#shortcuts)); while it waits to show, its tag on the canvas
  reads "Shows 14 January".
  On the canvas a section switched off at the breakpoint shown stays in its place, faded (35% opacity, its colours
  greyed) with a **Hidden on Desktop** (Tablet, Phone) tag at its top left (under its Live badge when it has one), so
  it can still be hovered and picked and shown again from its panel (Thomas, 2026-12-29: hidden sections vanished from
  the canvas with no trace). The fade and the tag ease in and out over 200 ms, at once under reduced motion. Preview
  and the published page leave it out, as before. A hidden item inside a section is still left out of the canvas.

**Every setting that picks a size from named steps is a slider** (Thomas, 2026-12-20: "always use sliders for
things like that which involve a size"): **Columns** (1 to 6), **Gap** and **Padding** (None to 2XL), a section's
**Spacing** (None, Tight, Compact, Normal, Roomy) and **Width** (Narrow, Normal, Wide, Wider, Full; Full keeps a small gutter at the edges, never flush, Thomas, 2026-12-28: "always keep a little"), and **Corners**
(Square, Theme, Pill). Each snaps to its steps, which stay the stored values (nothing in the site model, the api or
the MCP changes), and reads out the step's name and its size at the breakpoint shown in its label row ("Roomy
144px", "XL 32px", "Wide 1280px"); arrows, Home and End step it, and each step is one change (`StepSlider`).
Choices that are not sizes are the panel's one choice control (`PictureChoice`: a tray of tiles, the chosen one raised
in white, a lighter slate in dark, arrow keys moving it), so Goes To, On Phone, Hover and Look read
alike, never a filled segment beside a raised one (Thomas, 2026-12-29: "review all UI"); a segment
shows a glyph with its name, or its name alone, never a one to three letter label (the optical audit reads such a
label by its ink, and a label's ink is never as centred as its advance). Each setting overridden at the shown
breakpoint keeps its dot and its own Reset to Desktop in its label row.

Text fields change the canvas as they are typed into, as every editor's inspector does, and one field's edit is one
undo step: the first keystroke marks the step and the rest change the present only; leaving the field ends it, a
field left as it was takes no step, Enter ends a one-line field and Escape puts the field back.

On a phone the toolbar's **Design** opens the selection's settings as a bottom sheet, as before.

### Style

The site's whole look, from a **Style** button in the bottom-right cluster beside Zoom (Thomas, 2026-12-20: "a Style
button in the bottom right with one click presets and fine tuning, that works like it does in livedocuments"). It
replaces the toolbar's Theme button and is **livedocuments' Style popover** (Thomas, 2026-12-29: "make the style
screen more like the one in livedocuments, a popover rather than sidebar, with the same layout"): the same frame, the
same home of cards over a carousel of whole looks, the same sizes, motion and dismissal
([Tab Style](../../../../liveworkspace/docs/specs/011-workbench/tab-style.md) "The frame on its own", "The Style home's
parts"). See [Theme Studio](../030-site/theme-studio.md) for every control.

- **The frame.** A popover rising from the Style button: its bottom-right corner 8 px above the button, its right
  edge on the bottom-right cluster's, 44 rem wide at the panels' UI scale, growing from that corner (`fly-up-in`, a
  fade alone under reduced motion) with an arrow at the button, and no taller than the room under the top chrome
  (the corner card). The dialog hero header: the swatch fan's band, the title (**Style**, or the part open) and its
  line, then Help and the close in one pill. No dimming: every pick restyles the frames behind it.
- **Opening.** The Style button, the search's **Style**, **Shuffle** (Shift+S, or from the search) and Remix's **Open
  Style** all open it, and each **closes the right panel first** if it is open, whether it holds Design or Connect
  Content (on a phone, the Design or Connect Content sheet gives way to Style's sheet). The panel closes as its own
  close does, so what was selected is let go of, and closing Style never opens the panel again. An edit still being
  typed, in the panel or in the page's words, is kept as if its field had been left. The bottom-right cluster takes the
  room the panel gave back, and the popover rises from where the button comes to rest. With the panel already closed,
  Style opens the same way and nothing else changes.
- **Focus.** It moves into Style as it opens, and to the Style button when Style closes, unless the person has pressed
  somewhere else or another panel has taken it.
- **The home.** Five cards, two to a row, each a small picture of the site's own setting, its name in capitals over
  its value and a chevron: **Type**, **Colours**, **Dark Mode for Visitors**, **Shape and Motion** and **Page
  Transitions**, the fifth across both columns (Theme Studio's "Fine Tune"). Under them **Presets**: the twelve presets six at a time, three to a row, in the shared paged carousel
  (arrows and page dots), each a live mini preview of this site (its header and first section in that preset's
  type, palette and shape) with its name and its type pairing under it. One press applies it as one undo step, with
  the toast's **Compare** and **Undo**; the one in use is ringed. **Shuffle** sits at the right of the Presets heading
  (and Shift+S), rolling Shuffled Looks into the carousel, with **Back to Presets** beside it while they show;
  **Keep While Shuffling** sits under the carousel. Every tile is the same height, a preset or a shuffled look, on
  every page of the carousel: a name too long for its tile is cut (whole in the tile's spoken label), so Shuffle
  and Back to Presets never move the popover or the tiles in it.
- **A part** opens in place, sliding in from the right (back slides from the left; a fade under reduced motion): the
  header names it, with its own line, and its mark becomes a back button to Style. Nothing Theme Studio did is lost:
  pairings and sizes, the palette with its locks and the shared colour picker, From a Photo and the contrast check,
  Dark Mode for Visitors with its preview, corners and motion.
- **Closing.** The close, Escape (a part back to Style first, then closed), the Style button again, or a press
  outside it. It catches nothing: a press on the frame still reaches the frame, so **picking a section or an element
  while Style is open closes Style and opens that selection's Design** in the right panel. A press on the bottom-right
  cluster (Undo, Redo, Zoom) or a toast keeps it open, so the toast's Undo and Compare work with Style in view.
- **Phone**: a bottom sheet from the same Style button, the screen's width, rising from the bottom edge, at most 75%
  of the screen tall, with the shared grab handle that drags it taller or down to close; Presets two to a row, with
  **Remix** (the six-take carousel) beside Shuffle.
- An Editor's alone: a Participant and a Viewer have no Style button.

### One site, one tab

A livesites item holds exactly one site, on one tab (Thomas, 2026-12-20: "I don't think livesites needs a footer and
multiple tabs"). The storage keeps the platform's shape (an item holds tabs), but:

- A new site makes one tab. Nothing in livesites adds, duplicates, splits, sets side by side, locks or moves a tab:
  the tab bar is gone, side by side is off for good, and the command palette (which has no Import either), the MCP, the
  CLI, automations (no Add a Tab from a Template), Connect File, kits and import offer no tab verb for a site (the MCP's and CLI's refuse with "A livesites site has one tab; its pages are its structure.").
- An item that somehow holds several tabs (an import, old data) opens its first site tab; the others stay in the
  item, readable through Export (the item's JSON) and the API, and are never shown or edited. This is the safe path:
  nothing is deleted, and nothing a person cannot see can be changed by mistake.
- The site's name is the item's name, shown and renamed at the top left.

## Keyboard

**1**, **2** and **3** show Desktop 1440, iPad Pro 11" and iPhone 17, unless the device shown is already in that
breakpoint (anyone, any role; [Device preview](device-preview.md)). Escape steps out (words, then a part of an item
to its item, then a node to its section, then nothing; it also ends Compare and closes Style). Enter types into the
selected words, Mod+C with words selected copies them, for any role (Thomas, 2026-12-29: "if I click a textbox and copy, it should
copy the text into my clipboard"), and Mod+V with words selected (a heading, a paragraph, a button's label) puts the clipboard's plain
text in their place, one change Undo takes back, folded to one blank line at most and cut to the words limit
(Thomas, 2026-12-29: "click an element on a page and then click paste to replace the text"). Delete removes the selected section. Alt+Up and Alt+Down move it. Mod+D duplicates it. With an
item or a part of one selected these act on the item instead ([Items in a section](#items-in-a-section)): Alt and an
arrow moves it, Mod+D duplicates it, and Delete removes it when the item itself is selected. Shift+S
shuffles the look. **C** opens the selected section's comment thread, or with nothing selected starts comment mode
(the next press on a section opens its thread; Escape leaves it), for an Editor and a Participant
([Comments on a section](../030-site/section-comments.md#on-the-canvas)). None act while typing in a field, nor on a
key pressed inside a panel or a sheet, which keeps its own keys; a press on the frame takes the keys back, so after
choosing a page in the Pages sidebar or a setting in a panel, a press on a section and then Escape, Delete or an
arrow acts on that section at once; Escape there closes Connect Content, leaving its
section selected.

The fork's single-letter tool and element keys (R for a square, K for the laser, E for the eraser, N for a note and
the rest) are off on a site tab, which has no canvas tools and no elements; C is a site tab's own (above), Z still
toggles zen mode, and the zoom chords, Shift+1 (Fit) and Space-drag (pan) still work. The fork's tab keys (a new
tab, the next and previous tab) do nothing on a site. Settings' Keyboard lists exactly these. In the Pages sidebar a
focused row takes the tree keys and the page keys in "Pages sidebar" above.

## Style and Theme Studio

Style is the door; [Theme Studio](../030-site/theme-studio.md) is what is behind it (every control of a site's
look), named "Style" wherever a person reads it.

## Section Library

The Section Library is the category bar's (above): its kinds and variants, each kind a category. The Section Library
panel is retired: the bar's flyouts, More, the Add Section line's menu and Describe a New One cover all it did
([The Section Library](../030-site/section-library.md)).

## Share roles

| Role        | May                                                                                 |
| ----------- | ----------------------------------------------------------------------------------- |
| Editor      | Everything here, the Dashboard included                                             |
| Participant | Look at every page and breakpoint, select to read, comment on any section; no edits |
| Viewer      | Look at every page and breakpoint, read every section's comments                    |

The room refuses a site change from anyone but an Editor (a `tab-meta` op needs edit).

## Connect Content

A sheet that picks what a connected section shows: the app (livedocuments, liveknowledge, liveplanner, livedesign),
then the item from the person's Explorer (as Connect File does), then how it shows (for Articles: the latest few or
a chosen list, and whether each gets its own page under a route). Connected sections carry the source's mark and an
Open in &lt;app&gt; link.

## Preview

**Preview** lives in the Publish panel's foot, a step before publishing (Thomas, 2026-12-29: "move the preview into
the publish menu, so they can preview first to check it"; it first sat left of Publish in the corner card, from "I
need a preview button to the left of publish which shows me the site on /preview so I can interact with it before
publishing to test it"). The corner card has no Preview of its own. It is also in the Pages sidebar's foot row beside
Add Page, its rail and the phone's Pages sheet (Thomas, 2026-12-29: "I want a preview button next to Add Page in the
left sidebar"): the eye alone in a square, with the same hover card, opening the same tab. In the Publish foot it is a secondary button, an eye
glyph beside its label, directly left of the primary Publish button, with a hover card that says what it does ("Try
the whole site as visitors will, before you publish."). It shows wherever the foot shows Publish; on a site with no pages
yet it is disabled, and its hover card says why ("Add a page to preview the site.").

- **Where it opens:** the site's draft at `/site/<id>/preview` in a tab of its own, as every "see it live" link in the
  editor opens (the Publish panel's Open, a connected section's source), so the editor and the Publish panel stay as
  they were, ready to publish on return. One tab per
  site: pressing Preview again brings the same tab back to the page, not a second one.
- **What it shows:** the latest saved draft, as a visitor would see it, full width and interactive, drawn by the
  renderer the published build uses (the site model's `renderSitePage`), with the site's theme, fonts, pictures and
  connected content as the editor reads them. It follows the draft live: an edit in the editor redraws the preview,
  keeping the place it was scrolled to.
- **Its date:** on a site with [timed changes](../040-publishing/timed-changes.md), the bar has the day too: the page as
  it will look then, As It's Live or With My Edits, each change outlined.
- **Links:** a link to another page of the site goes to that page inside the preview
  (`/site/<id>/preview/<route>`, so Back and Forward step through the pages tried and a reload stays on the page),
  with the site's Page Transition played on the page's frame as on the canvas (the way out, then the new page's way
  in once it has loaded; at once with None or under reduced motion); a link to a section scrolls to it; the phone menu opens; a link out of the site opens in a new tab.
- **Forms:** nothing is sent. Pressing a form's button shows a short notice ("Forms don't send in preview. Publish the
  site to take answers."), and while the page has a form the bar says **Forms are off**.
- **The bar:** a thin pill at the bottom centre, over the page, saying **Preview**, with the device switch (Desktop,
  Tablet, Phone: the page at that width, centred; the switch shows the device whose layout the page is drawn at, so a
  window narrower than a device's width draws the whole window and shows its own device, Phone in a phone's window, and a
  device wider than the window is shown but not offered) and **Back to Editor**, which closes the preview tab and returns to
  the editor that opened it (or opens the editor, when the preview was opened on its own). Its **Hide** tucks it to a
  small **Preview** chip in the bottom left corner, which brings it back.
- **Who:** only someone who can open the site in the editor: the preview loads as the editor does, with its sign in,
  its grants and its refusals, and is never public. A page route the site does not have shows a short "No page at
  this address" with a way to the home page.

## Publish

**The corner card's Publish button carries the site's state** (Thomas, 2026-12-29: "If nothing is published the
Publish Button in the top right has no background, if its published and up to date, its green, if published but out
of date, its orange"): plain like Share before the site is live (never published, unpublished, held); green while live
and up to date; amber while live with changes not published, each with a white label at 4.5:1 in light and dark. The
tone is the overview chip's, from one source (`statusTone`); the fill eases quietly, and not under reduced motion; the
hover card says the state in words ("Not published yet.", "Live, up to date.", "3 changes not published."), so
colour is never the only sign. Nothing else repeats it: the Pages sidebar's foot has no Publish line (Thomas,
2026-12-29: "I don't like the Not Published bit at the bottom of the left sidebar, remove").

A Participant's button says the state itself in the plain tone (**Live**, **Not Published**), never "Publish", and opens
the same panel to read ([Publishing](../040-publishing/publishing.md) "What a Participant reads"). A Viewer has none.

The Publish button opens the Publish panel ([Publishing](../040-publishing/publishing.md) "The Publish panel"), one
story from top to bottom with its button pinned at the foot:

- **The overview**: the home page's picture beside the site's state (Not Published, Live with when and by whom,
  Changes Not Published with how many).
- **Progress**: building, checking and publishing, each step ticked as it finishes, then "Your Site Is Live" with
  its link, Copy Link and Open Site.
- **Free Address**: the `livesites.app/live/<name>` address with its availability before the first publish, then
  Copy Link, Open Site and Change Address.
- **Custom Domain**: offered to every owner. With Pro, connect a domain and see its records and its state (Pending,
  Verifying, Active or Problem) with Check Again and Remove; on Free, the Pro badge and
  **Connect Domain** greyed with why ("Part of Pro." and **Upgrade**).
- **What Gets Published**: the pages that go out, and what would stop the publish or make the site worse (a
  Contact form sent to nobody, answers waiting in Enquiries, pictures linked from other websites, pictures with no description), each
  with Show Me.
- **Built with livesites**: the footer group's own setting, drawn the same (Pro may hide it; on Free, a locked switch
  and Upgrade).
- **Speed checks** and **History** once published: the page weight and the Core Web Vitals estimates, and the last
  publishes with Roll Back.
- **The foot**: Publish (or Publish 3 Changes, Publish Again) on the right with **Preview** just left of it (see
  [Preview](#preview)), and Unpublish on the left while live, its consequence spelt out in its confirmation.

## Breakpoints of the editor itself

The editor is used on desktop, tablet and phone, as every liveworkspace editor is.

- **Desktop** (1200 and wider): as above. The Pages sidebar is docked, and an Editor's Fit keeps the right panel's
  lane free while the panel is open.
- **Tablet and small laptops** (640 to 1199): the sidebar starts as the rail until the person expands it (then it is
  remembered), and the right panel floats over the frame's right side rather than keeping a lane, so the frame keeps
  a useful size.
- **Phone** (under 640): the platform's phone chrome. The canvas draws the current page at Phone by default, the
  toolbar holding the device selector (its glyph), **Pages** (the site map sheet), the category bar (every gallery
  named; the bar swipes sideways) and **Design** (the selection's settings as a bottom sheet: Look, Words,
  Layout with On Phone). A gallery's flyout lies under the bar across the screen, its kinds as a row of chips over its cards, one to a row. The bottom-right
  cluster holds Undo and Redo, Style and Fit; Style opens as a bottom sheet, as livedocuments' does. Editing words, swapping looks, adding
  sections and changing the look all work on a phone.

## Copy

Title Case for labels and buttons, British English, the item is a **Site**, a route's page is a **page**, and the
platform words (Share, Explorer, Inbox) are the platform's. No "document", no "design" for a site, no "deploy".

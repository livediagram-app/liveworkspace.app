> **Not in livesites's editor.** A site's pages are the site's own ([Site model](../030-site/site-model.md)), not sheets on the canvas, so the editor has no page panel, layouts or backgrounds. The page model stays for the api, the agents' tools and the exports. See [Not in livesites](../002-project-scope/not-in-livesites.md).

# Pages

livesites has one editor mode, **Pages**: every tab is laid out as **pages**, sheets on the
canvas, each built up into one finished visual. This spec is what a page **is** and everything a
page offers: its size, its background, a ready-made layout to start from, the page's own actions,
snapping to it, and exporting it.

## One mode

The mode stays a named value (`EditorMode`, `packages/design/src/editor-mode.ts`) whose only id is
`pages`, so the places that name a mode (a tab's `opensIn`, a `/new?mode=` link, an `opens-in:` Explorer
filter) read through one function. A stored mode from livediagram (`diagram`, `draw`, `workshop`, `plan`
and Pages' older names, `illustrate` and `infographic`) reads as Pages (`parseEditorMode`); anything else
reads as nothing. There is no mode switch and no mode step on `/new`.

## The pages

Pages draws **pages** on the canvas, in a row, like artboards in a design tool. The rest of this spec is what a
page is and offers; this section is the basics.

- **The pages** are sheets of paper (white in light chrome, slate-900 in dark)
  with a soft shadow, under every element. The first is centred on the row
  anchor (`Page.rowAt`, the canvas origin when absent; "A page"), so content put onto a page keeps its
  place; each further page sits **96** px (`PAGE_GAP`) to the right
  of the one before, every page centred on the row's horizontal axis.
  - A page is **A4** unless it has a size of its own: at 96 px per inch,
    **794 x 1123** in portrait, **1123 x 794** in landscape (`A4_SHORT_SIDE`,
    `A4_LONG_SIDE`, `packages/design/src/page.ts`); the other
    sizes are in "Sizes".
  - The pages are the tab's (`Tab.pages`: `Page[]`, in row
    order), so everyone lays out on the same ones. A tab with no `pages` has one
    page, in its legacy `pageOrientation` (portrait when absent); the legacy
    field is dropped the first time the pages change. At most **600** pages
    (`MAX_PAGES`; 100 until [Bulk Create](bulk-create.md) made a run of 500 pages after a template possible).
- **The surround** is the tab's own canvas: its colour, its pattern (the theme's own included) and every canvas
  setting apply behind the pages (`lib/view-backdrop.ts`). It used to paint plain while the tab kept its theme's
  pattern, which hid every look whose pattern was its theme's while its card drew one; as in liveplanner, a look or a
  pattern picked in Tab Style always shows (2026-11-19).
- **Each page's label** sits above its top-left corner (**iPhone · Wireframe** on a wireframe page, its name first when it has one), and
  **its settings cog** above its top-right, both held at one screen size at any
  zoom. The cog (tooltip **Page settings**, or **Page 2 settings**) opens the
  **page panel** ("The page panel").
  Every size the app prints reads `W x H` this way: the label, the device picker and Inspect's size pill.
  A viewer who cannot edit (a view role, a locked tab) gets no cog and no add
  button.
- **Adding a page:** a round **+** sits in the gap's width to the right of the
  last page, level with its middle, adding another page like the last, always of the
  tab's own kind ("One kind a tab", "Adding a page"); on a wireframe tab a smaller button
  under it adds a screen of another device. The page goes right after the page it sits beside ("Where a new page
  goes"); the buttons
  are gone at the limit, and the view then frames the new page.
- **Content moves with its page.** Turning, resizing, moving or deleting a page
  moves the pages after it; every element whose centre lies on a page that
  moves (and an arrow's free ends) moves with it, re-centred on the page's
  centre (`withPages`). A deleted page takes its content with it; a
  turned or resized page re-fits its own content
  ("Sizes"). Elements on no page stay
  where they are. Each change is one tab edit (one undo step, synced to
  everyone).
- **Turning, adding and deleting animate:** the sheets ease to their new places
  and shapes over 200 ms (none under reduced motion).
- **Centred in the viewport:** opening a tab fits the first page itself (`pageFitBox(page)`), never the whole row of
  pages: the tab's own fit on landing, and the fit after a template or an import
  lands on it, frame the first page too (only Fit to Screen fits everything), and going to a page
  (its label, the page navigator, a new page) fits that page, so whatever its shape
  (a turned tablet on a wide screen too) it fills the view; turning or resizing a
  page re-fits it. Where the Toolbar strip lies over
  the canvas's top edge, the page centres in the band below it
  (`computeFitBelow`).
- **Elements are cut off at the page edges.** Whatever part of an element hangs
  off a page is hidden and cannot be pressed, as if the pages were the only
  paper (`PageClip`, a layer clipped to the pages that holds the
  element views). The selection handles are drawn above it, so an element
  hanging off a page still shows all of them.

## Domain language

| Term                | Means                                                                                                                                     |
| ------------------- | ----------------------------------------------------------------------------------------------------------------------------------------- |
| **page**            | One sheet of a tab (`Page`), stored in `Tab.pages` in row order.                                                                          |
| **page kind**       | What a page is for, fixed when it is made: a **wireframe** page; a page with no kind is a blank page. Every page of a tab is of one kind. |
| **page size**       | The sheet's format (`PageSizeId`): its short and long side in canvas px, or Fit to Content's own sides.                                   |
| **row anchor**      | Where the row of pages sits on the canvas (`Page.rowAt`): the first page's centre.                                                        |
| **orientation**     | Portrait (the long side upright) or landscape. A square page has none.                                                                    |
| **page background** | What the sheet is painted with (`PageBackground`): a solid colour, a two-stop gradient or a picture under an overlay, plus a pattern.     |
| **page layout**     | A ready-made arrangement of elements put onto one page (`PageLayoutId`), to start from and then edit.                                     |
| **page panel**      | The page's settings, opened from the cog above its top-right corner.                                                                      |

## Page kinds

A page has one kind in livesites, the wireframe (`Page.kind`, `PageKind`), chosen when it is made and never changed
afterwards (the one exception: the first page's own choice, below). Every page of a tab is of one
kind ("One kind a tab"). A page whose kind is absent is
a **blank page** not chosen yet: a plain A4 sheet. A kind livediagram stored that livesites does not
have (an infographic, a slide, an article), or that livedesign stored and livesites cut (a logo, a photo, a 3D
model, [Not in livesites](../002-project-scope/not-in-livesites.md)), reads as absent (`pageKindOf`).

- **Wireframe** (`kind: 'wireframe'`): a screen framed as a device (a phone, the iPhone Duo, a
  tablet, a laptop, a desktop monitor, a browser window or a watch), its size the device's, laid out
  freely on the device's screen, starting from the wireframe layouts
  ([Wireframe pages](wireframe-pages.md)). Everything in this spec applies to it except where
  [Wireframe pages](wireframe-pages.md) says otherwise.

### One kind a tab

**Every page of a tab is of the tab's kind**, the kind of its first page (`tabPageKind`,
`packages/design/src/page.ts`): a wireframe tab holds only wireframe pages (of any devices).

- The kind is set by the first page's choice (below) or by the template a tab is made from. It is
  never changed afterwards: the first page's choice is offered only while the tab's only page is
  unchosen and empty.
- A tab whose first page is still a **blank page** (its kind not chosen) has no kind yet: no page of a
  kind is added to it. While that page is alone and empty its choice sets the kind; a blank page that
  holds something stays blank (as a page stored by livediagram does), and a tab of blank pages grows
  only by duplicating one.
- Adding a page (the +, Contents' **Add Page**, the wireframe tab's device chooser,
  an agent's `add`) only ever adds a page of the tab's kind. A page of any other kind is refused
  (`kind_not_offered`): someone who wants another kind starts another tab.
- A duplicate is of its page's kind, so it keeps the rule.
- A tab stored with pages of more than one kind (made before this rule) opens as it is: nothing is
  taken away or changed, and a page added to it is of its first page's kind, like the last page of
  that kind.

**Adding a page**: the **+** sits after the last page (centred in the gap after it, level with its
middle, or, zoomed out so far that the gap is narrower than it, kept 12 screen px clear of the
page), held at one screen size. It adds **another page like the last one** (the last of the tab's
kind), at once: its kind and shape, and a wireframe
page's device, frame look, orientation and system bars too ([Wireframe pages](wireframe-pages.md)). It
carries the last page's background as every new page does, never its content. Its tooltip and name
say what it adds (`addAnotherLabel`): **Add iPhone Screen** (a browser's **Browser Page**, a watch's **Watch
Face**). There is no way to choose another kind: the tab has one. A tab with no kind yet (a blank
first page) shows no +.

**Where a new page goes** (2026-11-04): right after the page someone is on, never at the end by default. Contents'
**Add Page** (Add Screen) adds it after the page Contents marks as here;
the **+** beside a page adds it after that page; with no page here, after the last. The pages after it move along,
their content with them (as a moved page's does), it wears the background of the page it follows, and the view goes
to it; one edit, one undo. An agent's `add` keeps its own placement.

A new wireframe page is the device of the page it is like (or the device chosen). A new page **carries over the
background** of the page before it (the last page): its fill and pattern. It is the new page's own
from then on.

**The tab's own New Page Background.** A tab may name the background every new page starts on
(`Tab.newPageBackground`, set in [Tab Style](../011-theme/canvas-and-theme-dialog.md) "New Page Background"): a
fill and a pattern, never a picture, or `{}` for the plain paper. With one, a new page (added, added like another, or
the first page as its kind is chosen, unless it already wears one) starts on it rather than on the page before's. Absent, the carry-over above. Read via `newPageBackgroundOf`
(`packages/design/src/tab-new-page-background.ts`); Apply to All is `pagesGivenNewPageBackground`
(`pages-background-copy.ts`). It rides the tab like any tab setting, so no storage changes.

**A new page's background.** A new page with nothing to carry over starts on the plain paper, and a
template that comes with content keeps the paper it was designed on. Every path that makes a page
lands the same: adding one, choosing the first page's kind, the template picker and an AI tool's
template.

A tab with no pages stored starts with one page, its kind unchosen.

## A page

`Page = { id, orientation, size?, fit?, rowAt?, background?, name?, kind?, locked?, startedBlank?, bulkFields? }`. Every
field after `orientation` is optional and absent on a page that never set it:

- `size` absent is **A4**. `fit` (`{ width, height }`, whole canvas px) is present exactly on a page
  in the **Fit to Content** size (`size: 'fit'`, "Sizes"); a stored `fit` page without a valid `fit`
  is read as A4.
- `rowAt` (`{ x, y }`, whole canvas px) is the **row anchor**: the first page's centre. Absent is the
  canvas origin. It is a property of the row, carried by one page (any one, so moving or turning
  pages keeps it); only the first page found carrying it counts, any other is dropped. A page edit
  that would lose it (deleting the page that carries it) hands it to the new first page, so the row
  stays where it is.
- `background` absent is the **paper**: white in light chrome, slate-900 in dark, as before.
- `name` absent shows the page's place ("Page 2"); a name replaces it in the label.
- `locked` is present (`true`) exactly on a locked page ("Locking a page"); `startedBlank` is
  present (`true`) once its in-page layout card was hidden for good.
- `kind` absent is a **blank page**, its kind not chosen yet.
- `bulkFields` (`{ [elementId]: column }`) is present exactly on a page that is a [Bulk Create](bulk-create.md)
  template with fields: which of its elements take which column. At most 50, an id at most 64 characters and a column
  at most 200; an entry malformed in either is dropped, and the field goes when none is left. A duplicate of the page
  and every page a run makes leave it behind.

A stored page that is malformed in any optional field keeps its valid fields and drops the rest; a
page with no valid `id` or `orientation` is skipped (as today), as is a repeat of an id already read.
A new page's id is random (`page-` and eight hex digits) and never one the tab's pages have had, so
anything that named a deleted page can never find a new page under the old id.

## Sizes

| Size id  | Label (portrait / landscape) | Short x long side (px) | For                       |
| -------- | ---------------------------- | ---------------------- | ------------------------- |
| `a4`     | A4                           | 794 x 1123             | A blank page, the default |
| `device` | the device's name            | the device's frame     | Wireframe pages only      |
| `fit`    | Fit to Content               | its own (`fit`)        | Content put onto a page   |

- **Which sizes a page offers** depends on its kind (`pageSizesFor`): a blank page A4, a **wireframe** page
  its device ([Wireframe pages](wireframe-pages.md)). No page offers social sizes: a wireframe page keeps its device.
- A page is only ever given a size its kind offers; any other is refused. A page stored in a size
  livediagram had (US Letter, A3, Square, Post, Story) reads as A4.
- **Fit to Content** (`fit`) is the page made around content that does not fit a paper size ("Into
  pages"): its sides are its own (`Page.fit`), the content's bounds plus the page margin
  all round, so nothing on it is scaled. Each side is clamped to **200** to **19200** px
  (`FIT_PAGE_MIN_SIDE`, `FIT_PAGE_MAX_SIDE`; 19200 px is 14400 pt, the largest page a PDF holds).
  - It is offered only on a page **already in it**, as its first tile; its sides come
    from content, so no other page can choose it. Choosing another size leaves it for good (its
    content re-fits as any size change does).
  - It has no orientation, like a square: no Portrait / Landscape choice and no turn.

- A4 is at the CSS 96 px per inch; screen sizes are their own pixels.
- **Changing size or orientation re-fits the page's content**: everything on the page before the
  change stays on it. Content that still fits the new margin box keeps its size, re-centred (and
  nudged back inside the margins if it pokes out); content that no longer fits is scaled down as
  one, about the page's centre, until it does: the words scale with it (`textScale`), a text
  element's text and a shape's own label alike (with the label's inline icon, which follows its
  size), arrows' bends with their lines, a table's set column widths and row heights, and a pointer
  note's tip, so a button's words stay inside the button. A badge stays the size of its text. A shape
  that draws its own face (a chart, a card, a web component) keeps its face's type. Nothing is cut
  off. A turned element is measured as drawn, by its turned corners. The pages after it move along. One edit, one undo.
- **A picked size is the size**: choosing a Text Size for an element that carries a `textScale`
  (a re-fitted shape or text, a Shift-resized text box) sets the size it draws at and drops the
  scale, so the readout and the drawn words agree again.
- The page label reads `<name> · <size label> · <Portrait|Landscape> · Wireframe`
  (`pageLabel`), the name where the page has one. Only A4 adds the orientation (a turned device
  says **Landscape**); Fit to Content has none. The kind ends it where the size label
  does not already name it; a blank page has no kind to name.

## Backgrounds

Wireframe and blank pages are painted the same way. The page panel's
**Background** section sorts its fills into three **categories**, a row of tiles at its top read like the
Pattern tiles: each a small sheet picturing what it makes (the page's own fill on its category's tile, else
the theme's colour, a theme gradient, a sky over a meadow with a picture glyph), its name under it:
**Solid**, **Gradient** and **Image** (the tab theme's own colours lead the first two, so no
separate Theme category). It opens on the category of
the page's current fill (any gradient's on Gradient, a picture's on Image, else Solid); moving
between categories changes nothing on the page.

- **Solid**: one colour, from the one colour picker drawn in the panel
  ([Colour picker](../004-interface-design/colour-picker.md)): **Paper** (the default, no
  `background` stored) leading the tab theme's colours (**Theme Palette**, at most nine of them and
  never its white, so Paper and the theme fill one row of ten), then the soft standard colours
  ("Light") and the strong ones ("Dark"), for light paper, then Custom colours and **Add a custom
  colour** (four coloured dots). A page holding an earlier preset (Cream, Mist, Midnight, or a
  retired theme solid such as Theme wash) keeps it; it shows as the custom colour in force.
- **Gradient**: two colours and an angle (`from`, `to`, `angle` in CSS degrees, 0 to 359: 180 runs
  top to bottom), all at 160°, in two headed groups of seven across:
  - **Theme**: fourteen gradients drawn from the tab's theme, two rows of seven, the light ones
    first, then the bold and deep: from its accent (its element stroke, else its first palette
    colour, else the brand blue), a second colour and a third (a multi-colour theme's next palette
    colours, else the accent deepened 25% and 45%): **Theme dawn**, **Theme mist**, **Theme glow**,
    **Theme haze**, **Theme sorbet**, **Theme pastel**, **Theme bloom**, **Theme bright**, **Theme
    vivid**, **Theme aurora**, **Theme ember**, **Theme dusk**, **Theme twilight**, **Theme ink**.
    A theme change offers new ones; a page keeps the gradient it took.
  - **Gradients**: thirteen presets, then **Custom gradient**, two rows of seven: **Sunrise**
    (`#fde68a` to `#fca5a5`), **Peach** (`#fed7aa` to `#fecdd3`), **Rose** (`#ffe4e6` to
    `#fbcfe8`), **Lavender** (`#e9d5ff` to `#fbcfe8`), **Ocean** (`#bae6fd` to `#c7d2fe`),
    **Meadow** (`#bbf7d0` to `#a5f3fc`), **Mint** (`#ccfbf1` to `#d9f99d`), **Sand** (`#fef3c7` to
    `#e7e5e4`), **Steel** (`#f1f5f9` to `#cbd5e1`), **Dusk** (`#1e1b4b` to `#4c1d95`), **Night**
    (`#0f172a` to `#1e3a8a`), **Forest** (`#052e16` to `#115e59`), **Ember** (`#7c2d12` to
    `#be123c`).
- **Custom gradient**: the Gradient category's last swatch, a rainbow ring until a custom gradient
  is the page's fill, then that gradient. Pressing it makes the page's fill a custom gradient
  (starting from the page's current gradient, or its current solid colour to a deepened version
  of it, or Sky to Lavender at 160° on the paper) and opens its editor under the swatches, as does
  any gradient that is not a preset: **From** and **To** (each a swatch button opening the colour
  picker in a popover, with the Light and Dark rows), **Angle** (a slider, 0° to 355° in steps of
  5°, previewed while dragged, one edit on release) and **Swap** (exchanges From and To, one
  edit). The editor closes when another category or a preset is chosen.
- **Pattern**, over either: **None** (default), **Dots**, **Grid** or **Lines** (horizontal ruled
  lines), drawn faintly in the page's ink at 24 px pitch.
- **Image**: a picture covering the page, under an overlay that keeps what is on it readable
  ("Image backgrounds" below).
- **A dark page has light ink.** A page is dark when its background (a gradient's mean of its two
  stops, a picture's tone under its overlay) is dark by the canvas's own rule (`canvasSurface`). Every element whose centre lies on a
  dark page and that carries no colour of its own is drawn as on a dark canvas, on screen and in
  exports, so text and shapes stay readable on Midnight or Dusk.
- **Colours of their own are re-inked** when a page's fill changes, so nothing on it becomes hard
  to read ("Re-inking" below). Same edit, one undo.
- The page background is a page's, never the tab's: the surround (the tab's own canvas) is
  untouched.
- **It follows the theme.** When the tab's theme changes (a theme, or a Look), a page whose fill is
  one of the old theme's own takes the same one from the new theme: a Theme gradient (the default
  Mist included) the gradient of the same name, an animated background the same motion in the same
  colouring, a Theme Palette colour the colour in the same place of the new palette. A colour
  someone picked that is not the theme's (a preset gradient, a custom one, a standard colour, a
  picture) stays, as an element's own colour does. Content on a page whose fill moved is re-inked
  for it, in the same edit.

### Re-inking

When a page's fill changes (any page: blank or wireframe), every colour of its
own on the page is measured against what it now sits on, and only a colour that falls under its
**floor** is changed: lightened or darkened, keeping its hue, by the least amount that reaches its
**target**, whichever way (lighter or darker) needs the smaller change. A colour that still reads
is kept as chosen. The re-inking is part of the fill's edit (one undo step, synced to everyone),
and the panel's hover preview draws it exactly as the press would write it. Re-inking the same
fill twice changes nothing the second time.

- **What an element sits on** (its ground): the topmost card under its centre (a filled shape, a
  closed filled path or sketch, a sticky note or a link card drawn below it) in that card's fill,
  as re-inked in the same pass; else the page. A card on a hidden layer is not drawn, so it is the ground only of what
  is hidden with it. A page is measured as: a solid's colour; the plain
  paper as white, the paper as printed and exported; a picture's tone under its overlay ("Image
  backgrounds"); a gradient, for text and lines, at its **worst point under the element** (the
  colours the gradient runs through across the element's span along its angle), because every
  glyph must read where it sits, and, for a card's fill, at its mean under the element, because an
  area is seen as a whole. An element over a picture, a video or a widget that paints its own
  surface has no known ground and is left as it is. So is a box filled by one of the theme's presets (Bold, Solid or
  Soft) with no fill of its own, and what sits on it: the theme draws its colours for each half, so its tone is not
  known when re-inking.
- **Floors and targets** (contrast ratios, WCAG 2.2):

  | What                                                                                                                                                                                                                             | Measured against                        | Floor  | Target |
  | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------- | ------ | ------ |
  | **Text**: a text element's text, a shape's, table's, chart's or icon's label, a stat row's figures and captions (on its cards), a process's captions, an arrow's label (its line's colour when it has no text colour of its own) | its card's fill, else the page          | 4.5:1  | 7:1    |
  | **Lines and glyphs**: an arrow's line and head, an outlined (unfilled) shape's border, a sketch's or path's line, an icon's glyph, a progress, rail or rating accent, a process's discs, a table's grid                          | its ground                              | 3:1    | 3:1    |
  | **Marks**: the fill of a filled shape, closed path or sketch that holds nothing (no label, nothing on it): a dot, a bar, a rule, a logo's shape                                                                                  | its ground                              | 3:1    | 3:1    |
  | **Cards**: the fill of a filled shape, closed path or sketch with a label or something on it, and a stat row's cards                                                                                                             | its ground (a gradient's mean under it) | 1.25:1 | 1.4:1  |

  Text under 4.5:1 (AA) is moved, a large heading in a soft colour included: on a new fill every
  word reads, which matters more than the heading's softer tone. It goes to 7:1 (AAA), not just to
  AA: the least change that only just reaches AA leaves a dark heading a muddy mid grey on a dark
  page, where 7:1 reads plainly and still keeps its hue. On a mid-tone fill where no lightness
  of it reaches 7:1 (teal, say), it goes to AA, still keeping its hue. Lines, glyphs and marks go to
  3:1, WCAG's non-text floor, and no further. A card is a container: its text carries its content and is held to 4.5:1 against the
  card's fill as re-inked, so the card itself needs only to separate from the page; 1.25:1 is
  where a white card on a near-white page stops reading as a card. A card or mark whose border is
  drawn and already reaches its floor against the ground keeps its fill: the outline separates it.
  The fill is nudged rather than a border added, so the element keeps its site (its border
  width, its corners) and only its tone moves.

- **Left as they are**, their colours being what they are, and their text sitting on their own
  surface: sticky notes, images, videos, link cards, stickers, code blocks,
  device frames, checklists, the accent-bar web components (banner,
  header), whose text sits on their own bar, emoji, a chart's series colours
  (they adapt as they are drawn instead, below), a table's per-cell styles and fills.
  A status colour (a green tick, a rose cross) is ink like any other: re-inked keeping its hue, so
  a tick stays green.
- **Elements with no colour of their own** follow the page ("A dark page has light ink") and are
  not written, with one exception: one sitting on a card of the other lightness (a pale card of
  its own colour on a dark page, a dark one on a light page), whose page ink would vanish on it.
  When that ink is under its floor against the card, it is given the ink a card of that lightness
  takes, re-inked if needed, as a colour of its own; going back to a fill its page ink reads on, it
  has no colour of its own again (the memory below). This covers a stat card's caption, a label
  with no colour on a coloured box, an icon in a disc. The same holds straight on a page with a
  fill: the page's ink is made for a near-white or near-black paper, so on a mid-tone fill (a
  slate glyph on teal, a sky progress bar on yellow) it can fall under its floor, and then it is
  given that ink re-inked as a colour of its own. On the plain paper and a white fill it is never
  judged: the site's own pairing is kept there.
- **Locks**: a locked page takes no new fill, so nothing on it is re-inked. A locked element and an
  element on a locked layer are re-inked: a lock holds where an element is and how big, not how it
  looks, as with the tab's theme.
- **Going back**: the editor remembers, for the session, each colour re-inking replaced and what
  it wrote in its place. On the page's next fill change, a colour still as re-inking left it is
  judged from the author's own colour: restored when that reads on the new fill, else re-inked
  from it. So Midnight and back to the paper returns every colour as it was, and two fills in turn
  never drift. A colour changed since (by anyone) is the author's new choice, and its memory goes.
  The memory is not stored in the site: it would go stale the moment an element is recoloured,
  and every reader (the api, the AI tools, the exports) would have to carry it; Undo restores
  exactly in any case. A fill set by an AI tool re-inks from the colours as they are.
- **Theme**: a re-inked colour is no longer the theme's, so a later theme switch keeps it as the
  author's (the theme switch's own rule).
- **Share roles**: re-inking is part of a background change, which only an Editor makes; a
  Participant or a Viewer never re-inks anything.
- **Telemetry**: none of its own; it rides on the fill's `PageBackground` event.

#### Charts adapt as they are drawn

A chart's series colours (its lines, bars, wedges and Sankey nodes) come from a palette, not from
the element: the tab theme's ramp, the chart's own palette, a slice's or series' own colour. Re-
inking writes none of them, so a page's fill could leave a series unreadable (the Boardroom look's
dark slate line on a dark page). Instead, every time a chart on a page with a fill of its own is
drawn, each colour it draws is measured against what the chart sits on and adapted for that
drawing only, never stored:

- **Its ground** is found as re-inking finds one: the topmost card drawn under the chart's centre
  (a filled box, a closed filled path, a filled table, a sticky note or a link card, in its fill as
  drawn), else the page under the chart's box (a solid's colour, a picture's tone under its
  overlay, a gradient's every tone across the box). A chart over a surface of unknown tone (a
  picture) and a chart on the plain paper or on no page are drawn as they are:
  the palettes are made for the paper.
- **Series** (a line, its points and its area, a bar, a wedge, a Sankey node and the bands it
  colours) under **3:1** against the ground (at its worst tone) are lightened or darkened, keeping
  their hue, by the least that reaches 3:1, whichever way needs the smaller change. A colour that
  already reaches 3:1 is drawn exactly as it is.
- **The chart's own text** (its axis labels, its key, a Sankey's node names) is held to **4.5:1**, and taken to **7:1** when under it,
  the same way, as re-inked text is.
- **Everywhere it is drawn alike**: the canvas, the image exports of a page (SVG, PNG, PDF), the
  Contents thumbnails and the minimap use the same adaptation (`chart-ink.ts`), so a chart exports as
  it shows. A page export also draws its charts in the tab theme's ramp, as the canvas does.
- The axis lines keep their fixed faint greys: they are guides, not data.

### Animated backgrounds

A wireframe page's Background (whose screen it moves, [Wireframe pages](wireframe-pages.md)) has a fourth category, **Animated**, after Solid, Gradient and Image (the
four tiles share the row, each a quarter, Animated's sheet a theme gradient under a sparkle). Its **Motion** carousel holds twenty-four
motions, six to a page across four pages (two rows of three) with the carousel's arrows and page dots, opening on
the page holding the page's motion; each tile, 16:9, plays in the tab theme's colours: **Aurora** (soft lights wandering, in the theme's colour and two companion hues turned
either way round the colour wheel), **Mesh** (the page's colours turning slowly into each other),
**Starfield** (stars twinkling on their own beats as the sky drifts), **Retro Grid** (a neon grid
rolling toward a glowing horizon), **Bokeh** (out-of-focus lights floating and breathing),
**Waves** (three layers rolling along the bottom), **Spotlight** (a stage light sweeping across,
answered by a softer one), **Beams** (shafts of light gliding past at a slant), **Flow**,
**Drift**, **Ripple** and **Ribbons** (with Aurora, the animated canvas styles' five, made for a
screen), **Sunburst** (rays turning slowly from below), **Fireflies** (small lights drifting and
glowing), **Snowfall** (flakes of three sizes falling and drifting), **Lava** (big soft blobs
rising and sinking), **Dot Wave** (a grid of dots swelling in a wave corner to corner),
**Clouds** (soft clouds drifting across, the nearer faster), **Warp** (stars streaking out from
the centre, lengthening as they speed up), **Orbits** (planets circling a glowing sun on faint
rings, the outer ones slower), **Radar** (a sweep turning over rings and cross hairs, each blip
lighting as the sweep reaches it and fading over the rest of the turn), **Equaliser** (bars along
the bottom rising and falling to their own beats, tallest in the middle), **Confetti** (pieces in
the theme's colours fluttering down, swaying and spinning) and **Threads** (fine lines of light
weaving past each other at their own paces). Under them, **Colours** offers six
theme colourings (Theme Deep, Night, Vivid, Bright, Soft and Mist, each a pair of stops drawn from
the theme's accent and its second colour); a press recolours the chosen motion, and the colouring
carries to the next motion picked. The row ends in **Custom colours** (the rainbow swatch, shown while the page has
a motion): it opens the Gradient category's custom editor (From, To, Angle, Swap) on the page's
two colours; the motion and its speed ride along, a motion picked next keeps them, and as they are
not the theme's they stay put when the theme changes. Each motion starts in its own colouring. Then **Speed**, while
the page has a motion: a slider from 25% to 300% in quarter steps (100% is each motion's own
pace), as the canvas's animated styles take one; dragging previews on the page, letting go sets
it once (one undo step, `Tab · Changed · PageBackgroundAnimatedSpeed`), and the speed carries to
the next motion or colouring picked. Hovering a tile or a colouring previews it on the page; a
press sets it (`Tab · Changed · PageBackgroundAnimated`).

- **Speed** is stored on the fill (`speed`, absent for 100%; a value outside 25% to 300% is
  dropped on reading) and divides every loop's length and start, so the whole motion runs faster
  or slower together.
- **What is stored**: the gradient (its two stops, at the presets' angle) with its `motion`. So
  everything that reads a gradient reads it unchanged: re-inking measures its tones, thumbnails
  draw the still gradient, AI tools see a gradient. A motion the editor does not know is dropped
  on reading, leaving the gradient.
- **Where it moves**: on the page on screen, its moving parts over the
  gradient and under everything on the page. In an export, a thumbnail and with Reduce Motion on
  it is still: under Reduce Motion each part rests where it stands, a finished background in
  itself (a streak still points its way, a planet keeps its place on its orbit, each bar stands at
  its own height and the confetti hangs scattered down the page).
- **In an export** (PDF, PNG and SVG, and the export's preview) the page's background is its first
  frame: every part where it stands as the page opens, never the bare gradient. The parts are
  described once (`motionParts`, `../packages/page-background/src/motion-parts.ts`), so the moving layer and the
  export draw the same ones; where each stands is its loop evaluated at its start
  (`openingPose`, `../packages/page-background/src/motion-frame.ts`). The PNG and PDF paint it onto the page
  (`paintMotionFrame`, `page-motion-canvas.ts`); the SVG embeds a picture of the gradient with the
  frame over it (a JPEG, 29 to 141 KiB for a 1920 x 1080 page, about a fiftieth of a see-through
  PNG). The picture is opaque, so it takes the fill's place, under the pattern (`pageExportFrame`'s
  `overFill`): laid over the pattern, as the page on screen and the PNG and PDF draw the motion, it would
  hide the pattern entirely. So a patterned animated page's SVG shows the pattern over the motion. A set of pages often repeats
  one background, so an export paints each background once (the PDF and a zip of pages keep the
  last two painted, as a 1920 x 1080 page at 2x is 33 MB of pixels; the SVG keeps its last eight
  pictures).
- **Cost**: every part moves by transform and opacity alone, so the compositor runs it with no
  repaint; soft edges are radial gradients, never blur filters; each motion has at most about a
  hundred parts (Dot Wave's grid); loops run from 4 to 90 seconds, calm rather than busy. Positions come from fixed
  seeds, so a page looks the same wherever it is opened.
- **Legibility**: the moving parts are faint on a light colouring (70% strength) and lights on a
  dark one; what sits on the page is re-inked against the gradient as with any gradient.
- A blank page offers no Animated category.
- **Share roles**: as any background, an Editor's alone.

### Image backgrounds

A wireframe page can be painted with a picture:
`PageFill` `{ kind: 'image', imageId, tone?, overlay?, position?, blur?, credit? }`.

- **The Image category**, while the page has no picture: a search field and its results (the image
  picker's Search, [Image search](../009-elements/image-search.md), three tiles across), under
  them **Choose From My Images** (the person's own gallery, three tiles across, in a popover that
  opens beside the panel so the panel stays in view; one press picks and closes it; an offline
  design embeds the picture as the picker's Gallery does) and **Upload an Image** (a file, as
  the picker's Upload takes one: the same types and size limit). Once the page has a picture: the picture in a strip with **Remove** (back to the paper,
  one edit), its **Credit** line when it came from a search (the image element's Credit row: the
  text, **Source** and **Licence**), then **Overlay**, **Strength**, **Blur** and **Position**, then the
  search, Choose From My Images and Upload again under **Replace Image**.
- **The search suits a page.** It asks Openverse only for pictures of the page's shape
  (`aspect_ratio`: `tall` for a portrait page, `wide` for a landscape one,
  `square` for a square page), so a result covers the page without a lopsided crop. It does not
  ask for large ones (`size=large`): Openverse cannot render thumbnails for most of those, so every
  result drew broken. Everything else is the picker's search: the licences, no mature
  results, Load more, the loading, error and empty states, the footer credit.
- **Fit**: the picture **covers** the sheet, cropped and never stretched, centred across.
  **Position** (**Top**, **Centre**, **Bottom**) keeps that band of a taller picture when it is
  cropped; Centre is the default and is not stored.
- **Overlay**, over the picture and under the pattern and everything on the page: **None**,
  **Light** (a white wash), **Dark** (a slate-900, `#0f172a`, wash), **Tint** (the tab theme's
  accent, taken when chosen and stored as a hex, so a theme change leaves it), **Fade** (white,
  clear at the top and at its strength at the bottom). **Strength** is a slider, 0% to 90% in
  steps of 5, previewed while dragged and one edit on release; it is hidden for None. An overlay
  tile previews on hover and commits on a press.
- **Blur**: a slider, 0% (the default, sharp) to 100% in steps of 5, previewed while dragged and one edit on
  release, that softens the picture into a wash of its colours, so a photo becomes a backdrop a hero's words sit on.
  Stored on the fill as `blur` (0 to 1, absent for none; a value outside is clamped, a non-number dropped). Its
  strength is the page's: a Gaussian blur whose standard deviation is `blur` times 4% of the page's shorter side
  (`PAGE_IMAGE_BLUR_MAX`), so a 1440 x 900 wireframe at 100% blurs by 36 px. The edges stay solid (no fade to the
  paper at the sheet's sides). The overlay, the pattern and the ink are worked out as for a sharp picture (the tone
  is the same). Replacing the picture keeps the blur, as it keeps the overlay. The rules and the blurred copy are
  livedocuments' too, from one shared module (`@liveworkspace/page-background/image-blur`, and the copy's cache and
  worker in `@liveworkspace/workbench/lib/page-image-blur`).
  - **On the canvas** the sheet (and a device frame's screen) paints a blurred copy of the picture, made once in the
    browser per picture and blur (the picture drawn small, a three-pass box blur with its edges held, saved as a JPEG, or as a PNG when
    the picture is see-through, so the paper shows through it as it does sharp), never a CSS blur filter, so a pan or zoom never re-blurs. The copy is made off the main thread (in a
    worker), so letting go of a stronger Blur on a large picture never pauses the editor; a browser that cannot (no
    OffscreenCanvas) or a picture the worker cannot fetch makes it on the page instead. The last eight copies are
    kept; the sheet shows the picture's tone until its copy is ready, never the sharp picture first. While Blur is
    dragged the last copy keeps showing and the next is made once the slider has rested 150 ms, so a drag makes one
    copy, not one per step. A hover preview (an Openverse thumbnail) shows sharp.
  - **In an export** (PNG, PDF and SVG, and the previews) the picture is drawn under an SVG `feGaussianBlur` at
    the same strength, its edges held solid.
- **A picture is readable by default.** A new picture takes **Light 60%** on a light canvas and
  **Dark 60%** on a dark one; replacing a picture keeps the overlay in force.
- **Tone and ink.** `tone` is the picture's average colour, sampled once when it is picked (drawn
  down to 16 x 16 px) and stored as a hex. The page's tone, what "A dark page has light ink" and
  the re-inking read, is that tone mixed toward the overlay's colour by its strength (a Fade by
  half its strength). A picture whose tone could not be sampled reads as mid grey (`#808080`). So a
  Dark wash makes a dark page with light ink, a Light wash a light page with dark ink.
- **On the canvas** the sheet paints the picture as CSS background layers (the pattern, the
  overlay, the picture, and its tone under them while it loads). Its bytes are fetched once per
  picture while the editor is open, never per frame, pan or zoom.
- **Exports** (PNG, PDF, SVG) embed the picture, cropped the same way, under its overlay. The Map,
  the Contents thumbnails and layout previews paint the page in its tone: a picture at their size is a
  smudge, and they draw without the image store.
- **Stored like an image element's picture**, never as a web address: `imageId` is a gallery id
  (1 to 128 letters, digits, `-` or `_`) or an Offline Mode site's base64 PNG, JPEG, GIF or WebP
  data URI. A fill with anything else, or an overlay or position it does not know, is dropped on
  read (the overlay's strength is clamped to 0 to 0.9). A page background counts as a reference in
  the image reference index ([Images](../009-elements/images.md) "Reference index"), so retention
  keeps its bytes and a share visitor can load it; Take Offline embeds it and Sync Site uploads
  it, as for image elements. A new page carries it over with the rest of the background.
- **The credit** stays on the fill while its picture does; replacing or removing the picture
  replaces or drops it. Exports do not print it, as for image elements.
- **Share roles**: an Editor sets, changes and removes it, as every background; a Participant or a
  Viewer sees the picture and no controls.
- **Agents** read it on `change_pages` as `image` with its overlay ("image, light 60%") and can
  replace it with a colour, a gradient or the paper; they cannot set one (they have no way to put a
  picture in the gallery).

### Copying a background

A page's **format** is its background: its fill (a colour, a gradient, an animated background with
its speed, or a picture with its overlay and position) and its pattern. Its size, orientation,
content, name and lock stay its own. A set of pages often wears one background, so it is
given in one go rather than page by page.

- **Apply to All**: at the foot of a page's **Background** (the button beside its cog, and the page
  panel's Background tab), **Apply to All Wireframe Pages** (**Blank Pages** on a blank page,
  `kindPages`) gives
  every other page of the same kind this page's background, under a line saying how many it reaches
  and that a locked one keeps its own. Shown only while there is another page of the kind. One edit, one undo, each page re-inked for
  its new fill ("Re-inking"). A notice says what it did: "Background applied to 35 wireframe pages.", adding
  "2 locked wireframe pages kept their own." when it skipped any. A locked page is skipped, never refused
  whole.
- **Agents** give every page of a kind one background with `change_pages`'s
  `apply_background_to_all` ([Pages for agents](../024-agents/pages-for-agents.md)).
- The pure edits are `pageBackgroundSpread` and `pageBackgroundCopied`
  (`packages/design/src/pages-background-copy.ts`), shared by the panel, the Format tool and
  the agents.

## Layouts

A **layout** is placed onto one page from its title bar's **Layout** popover, by category.

The title bar's Layout popover keeps to its layouts: an X closes it (on a phone the sheet closes
by a swipe, with no X), and there is no Change Theme in it. The popover never restyles the tab; the dock's Theme button (Tab Style) does that, as it does
in livedocuments.

- **Which layouts a page offers** depends on its kind (`layoutCatalogueFor`,
  `packages/templates/src/layout-catalogue.ts`): a wireframe page its device class's
  ([Wireframe pages](wireframe-pages.md) "Wireframe layouts"), by its own categories. A blank page has none, so they show no Layout button and no layout card.
- Each layout is a complete, editable starting point in the tab's theme: a layout is built without
  colours where it means the theme's, and placing it (in the editor or by an agent) fills each of those from the
  tab's built-in theme (`themedForTab`), keeping the colours it sets itself; on a dark page (a dark fill), from the
  theme's dark half, so its words are light there. Every picker browses them in the **layout gallery**
  (below).
- **Body type** is the page-sized medium and large text sizes, never the small one. Headlines
  are large text scaled to their box (`textScale`), so they read the same on the canvas and in
  every export.
- **Fitted to the page**: a layout is laid out in proportions of the page's content box (the page
  less margins of 7% of its short side), so it fits any size and orientation.
- **A press places the layout straight away**, never asking first, empty page or not: onto a page
  with content it removes every element whose centre is on the page (and arrows pinned to one,
  and in turn arrows riding a removed arrow), then places the layout with **what was written
  there carried into it** (below). It is one change, one undo step, so Undo brings the page's
  content back.
- **Content carries over** (`carryPageContent`): the words, pictures and figures a person put on
  the page move into the new layout's matching places, each taking its new place's position, size
  and look, so changing a page's layout never means retyping it.
  - **Only what was written carries.** Placeholder words from any layout ("Your big headline"), an
    empty image placeholder, or a chart, stat row or icon left as a layout made it, stay behind:
    switching between untouched layouts shows each one's own placeholders.
  - **Words go by role.** The page's text sorts into its **title** (its most prominent words), its
    **large** lines (a subtitle, a lead, a statement: type at least as large as the large text
    size) and its **body** (the rest), each in reading order (top to bottom, then left to right).
    The title lands in the new title, the first large line in the first large line, and so on.
    **Figures** ("73%", "12k", "$4.2M", "2026") are a role of their own and land only in figures.
    Words left over once their role is full take the nearest role that still has room (a title
    then large then body; large then body then title; body then large then title).
    A text that is only a mark, with no letter or digit (a huge quote mark, a star), is the layout's
    ornament, not a place for words: it keeps its mark and takes no role.
  - **Pictures go to pictures**, the largest first into the largest place, filling it (cropped).
  - **The same element carries its data**: a stat row's stats, a chart's figures, a callout's
    title and words, a progress bar's value, a checklist's items, an icon's icon, each into the
    next element of the same kind in reading order. A shape's words go only into a shape that holds words (a
    button), never onto a plain one of the same kind such as a word-less card: a shape with only words waits for the
    next one that holds words, and one with data too leaves its words behind.
  - **What was fastened to it goes too**: the link, note, comments and assigned action of a text, picture or shape
    that carries over go to the element that takes its content, and a cut-out picture keeps its original to restore.
    One fastened to a placeholder left as its layout made it, whose words stay behind, goes to the new layout's
    element of the same kind that reads the same (a linked "Continue" button to the next "Continue"), or from an
    empty picture place to a free one; with no such element it goes with the rest of the page.
  - **Words fit their new place**: carried words keep the place's type, shrinking (never growing)
    only when they would overflow it or a word would break in two, and never below 40% of the place's own size.
  - Whatever finds no place goes with the rest of the page's content (Undo brings it back).
  - An agent's `layout` change (the MCP tools) stays a plain replace: an agent writes its own
    words afterwards, by element id.
- Placed elements are ordinary elements. The selection is cleared (nothing replaced stays
  selected) and the panel closes, so the finished page reads clean.
  - A picture a layout leaves for the author shows in its tile as a **sample picture** (a soft
    drawn landscape, the palettes taken in turn), so a picture-led layout reads as one; what lands
    is the ordinary picture placeholder.
- **An empty page invites no layout**: a wireframe page's screen stays clear while it is empty; its layouts are the
  title bar's Layout button's. (The in-page **Start From a Layout** card and the **Choose a Layout** invite were a
  logo page's, cut with it: [Not in livesites](../002-project-scope/not-in-livesites.md).)

**Full bleed.** A layout is built in the page's content box, and is told how far the page runs
past it (the margin, its **bleed**). A picture or panel set to the page's edges reaches exactly that
far, square-cornered, so it meets the page's own edge; it never stops in the margin short of it, and
nothing else passes the margins. The words always stay inside them. Words a layout sets over a
picture carry their own colours on a scrim of their own, so they read on any picture
in any theme.

## Page actions

From the page panel's footer.

- **Duplicate**: a copy of the page (size, orientation, background, a name with "copy") right
  after it, with a copy of every element on it (new ids; arrows pinned between copied elements stay
  pinned between the copies). A link to the page itself, or to an element on it, goes to the copy; a link to any other
  page keeps its target ([Wireframe pages](wireframe-pages.md) "Screen links"). Pages after it move along, their content with them.
- **Move left** / **Move right**: swaps the page with its neighbour; both sides' content moves with them. Disabled at the row's ends.
- **Delete page**: removes the page **and everything on it** (arrows pinned to it too); the pages
  after it close the gap. Deleting the only page clears the
  tab (its pages and elements, one edit) and brings Start Building back
  ([Template starts](start-diagramming.md) "Start Building").
- **Split Into Pages** (a Fit to Content page only): splits the page into one page per cluster of
  its content, nothing scaled ("Into pages" › "Split Into Pages"). Its icon button sits first in
  the action row, tooltip **Split Into Pages**.
- **Rename**: the panel's name field; empty clears the name.
- Each is one tab edit (one undo step, synced to everyone). At the page limit (**600** pages,
  `MAX_PAGES`) Duplicate is disabled, like
  Add page is absent; Move left / right are disabled at the row's ends.
- **A new page comes into view**: after Add page or Duplicate the view frames the new page.
- **A delete never leaves you looking at nothing**: after Delete the view glides to the page
  after the deleted one, or to the one before when the last page went,
  as it glides to a new page (instant under reduced motion).

## Locking a page

Any page, a wireframe or a blank page, can be **locked**, so it stays as it
is while the rest of the tab is worked on.

- **What a lock holds**:
  - **Its elements** (those whose centre lies on the page) behave as on a locked layer: drawn as
    ever, but not selectable, movable, editable or deletable; clicks pass through; the marquee
    and Select All skip them. Whatever reaches them anyway (a drag, a nudge, a resize, an align, a
    Tidy Up) leaves them where they are: the lock holds where they are and how big, not how they
    look, so the tab's theme re-colours them and their comments still work. One that goes in a
    cascade (an arrow whose pinned end was deleted, a deleted layer's) goes.
  - **Nothing is added to it**: an element drawn, dropped, pasted or placed so its centre lands on
    a locked page is not added, and one dragged onto it goes back; a short notice says why ("That
    page is locked. Unlock it to change what is on it.").
  - **The page itself**: its name, size, orientation, background, pattern, layout and kind do not
    change, and **Delete page** is disabled. Its panel opens, showing a notice ("This page is
    locked. Unlock it beside the cog to change it.") with its sections unavailable. Moving it left or right and duplicating it still work
    (a duplicate is unlocked).
- **What a lock does not do**: pages around it can still be added, moved or deleted (its content
  moves with it as pages close up or open around it), and the tab's theme still applies to it.
  The lock is on the active tab's edits made here: an AI tool's or a collaborator's edit is not
  refused.
- **Telemetry**: `Tab · Changed · PageLocked` / `PageUnlocked`.

## Export

The Export dialog exports **pages**, not the tab's content bounds.

- **Formats**: **PDF**, **PNG** and **SVG**, plus **JSON** (the tab itself, a backup that imports back). There is no GIF or Markdown export.
- **Pages**: every format asks **All pages** or **One page** (a segmented control), and with One
  page, which page (each by its label). PDF starts on All pages; PNG and SVG start on One page,
  the page in view as the dialog opens (the first when none is): exporting the page being looked at
  takes no picking.
  - **PDF, all pages**: one PDF, every page in order, one PDF page each.
  - **PDF, one page**: a one-page PDF of the chosen page.
  - **PNG / SVG, one page**: that page's image.
  - **PNG / SVG, all pages**: a **.zip** holding one image per page, in order, each named
    `NN <page label>.png` (two-digit place, then the label).
- The download is named `<design> - <tab>` (`.pdf`, `.zip`), or with ` - <page label>` for one
  page.
- The preview shows the chosen page, or with All pages a page picked to preview. The page picker sits beside the
  segmented control where it fits and on its own line where it does not (a phone's sheet), never squeezed until its
  label cannot be read.
- Each page exports **exactly its sheet**: its size, its background (a picture embedded under its overlay) and pattern, and the elements on
  it clipped to its edges, as the canvas shows them. The surround is not exported. The plain paper
  exports white; elements are inked for the page's own surface. An element (an arrow by its
  resolved ends) that reaches onto the page is drawn; the rest are left out of the file.
- A PDF page is the page's size in print points (CSS px x 0.75: A4 is 595.5 x 842.25 pt).
- The Background Pattern option is not offered: a page is its own background.
- There is no Hidden layers option (retired with the Layers panel, [Layers](../006-site/layers.md) "Retired: the
  Layers panel"): a hidden layer's elements stay out of the export as they stay off its canvas.
- The preview is the download.

## Into pages

Opening a tab never moves, resizes or scales an element. Content that does not fit its page is put
onto a page made to fit it instead.

- When an editor opens a tab whose content is off its page (an import or the
  api), its content is put onto a page as an edit of its own (a viewer or a locked tab is left alone):
  - **No pages stored**, and content that does **not fit inside the first page**: one page is
    made **around all of the content, where it is**. The row anchor (`rowAt`) is the content's
    centre, so the page sits over the content and nothing moves.
  - **Pages stored**, none of them made anything of (no wireframe page, no name, no
    background, no lock), and **no element on any page**: the stored pages are replaced by one
    page made around the content, as above. Pages someone has set up are kept, the content left
    in the surround.
  - Otherwise nothing happens: content left in the surround stays where it is.
- **The page made around content** is a blank page, landscape when the content is more than
  1.1 times wider than tall (`LANDSCAPE_RATIO`), portrait otherwise. It is **A4** when the content
  fits A4's margin box in that orientation, and otherwise **Fit to Content** ("Sizes"): the
  content's bounds (a turned element's as drawn) plus the margin all round. Past `FIT_PAGE_MAX_SIDE` the page stops growing and
  the content runs off its edge, still unscaled.
- A toast tells the editor: "Put “<tab>” onto a page that fits it. Undo takes the page away." Telemetry:
  `Tab · Changed · PageFitToContent`.

### Split Into Pages

A page action on a **Fit to Content** page ("Page actions"), for content that reads better as
separate pages. It is explicit: never run on opening a tab.

- The page's content (every element whose centre is on it) splits into **clusters**: elements
  joined by a pinned arrow, and elements within 120 px of each other (edge to edge)
  (`PAGINATE_CLUSTER_GAP`), belong together.
- Clusters go in **reading order**: rows top to bottom (a cluster joins a row while its top is above
  the row's first cluster's bottom), each row left to right.
- The page is replaced, in its place in the row, by **one page per cluster**, each made around its
  cluster as above (A4 or Fit to Content, landscape or portrait) with the cluster **moved** onto it,
  centred, **never scaled**. Each new page keeps the split page's background and its name (the
  first as it was, the rest numbered: "Overview", "Overview 2", ...). The pages after it move along
  with their content.
- At most 20 pages (`PAGINATE_MAX_PAGES`), and never past `MAX_PAGES`: clusters past the
  last share it (its page made around them together). At the page limit there is no room for a
  second page: nothing changes and a toast says "A tab holds at most 600 pages: delete one to split
  this page."
- With one cluster there is nothing to split: the page is left as it is and a toast says "<Page>
  is one group: nothing to split."
- It is **one edit**. A toast: "Split <page> into n pages. Undo puts it back." Telemetry:
  `Tab · Changed · PagesLaidOut`.

## Non-goals

- Per-page themes or fonts: the tab's theme and font apply to every page.
- Master pages or shared headers and footers.

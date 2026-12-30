# Pages

livedocuments has one editor mode, **Pages**: every tab is laid out as **pages**, sheets on the
canvas, each built up into one finished visual. This spec is what a page **is** and everything a
page offers: its size, its background, a ready-made layout to start from, the page's own actions,
snapping to it, and exporting it.

## One mode

The mode stays a named value (`EditorMode`, `../packages/document-model/src/editor-mode.ts`) whose only id is
`pages`, so the places that name a mode (a new document's creation intent, `CREATION_INTENT`) read through one type
(`isEditorMode`). A tab stores no mode. There is no mode switch and no mode step on `/new`, and no surface reads the
mode from a context: the editor resolves it once (`useEditorMode`) and hands it to the canvas and the tours that ask.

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
    `A4_LONG_SIDE`, `packages/document/src/page.ts`); the other
    sizes are in "Sizes".
  - The pages are the tab's (`Tab.pages`: `Page[]`, in row
    order), so everyone lays out on the same ones. A tab with no `pages` has one
    page, in its legacy `pageOrientation` (portrait when absent); the legacy
    field is dropped the first time the pages change. At most **100** pages
    (`MAX_PAGES`).
- **The surround** is the tab's own canvas: its colour, its pattern (the theme's own included) and every canvas
  setting apply behind the pages (`lib/view-backdrop.ts`). It used to paint plain while the tab kept its theme's
  pattern, which hid every look whose pattern was its theme's while its card drew one; as in liveplanner, a look or a
  pattern picked in Tab Style always shows (2026-11-19).
- **Each page's label** sits above its top-left corner (**A4 · Portrait** on an infographic page, or
  **A4 · Landscape · Article**, its name first when it has one, never "Page n": the page
  navigator shows its place; see "Page names" below for the name an unnamed page goes by), and
  **its settings cog** above its top-right, both held at one screen size at any
  zoom. The cog (tooltip **Page settings**, or **Page 2 settings**) opens the
  **page panel** ("The page panel").
  A viewer who cannot edit (a view role, a locked tab) gets no cog and no add
  button.
- **Adding a page:** a round **+** sits in the gap's width to the right of the
  last page, level with its middle, adding another page like the last, always of the
  tab's own kind ("One kind a tab", "Adding a page"). The page goes right after the page it
  sits beside ("Where a new page goes"); the + is gone at the limit, and the view then frames the new page.
- **Content moves with its page.** Turning, resizing, moving or deleting a page
  moves the pages after it; every element whose centre lies on a page that
  moves (and an arrow's free ends) moves with it, re-centred on the page's
  centre (`withPages`); on an article page it keeps its place from
  the page's top-left corner, where the writing starts. A deleted page takes its content with it; a
  turned or resized page re-fits its own content
  ("Sizes"). Elements on no page stay
  where they are. Each change is one tab edit (one undo step, synced to
  everyone).
- **Turning, adding and deleting animate:** the sheets ease to their new places
  and shapes over 200 ms (none under reduced motion).
- **Centred in the viewport:** opening a tab fits the first page itself (`pageFitBox(page)`), never the whole row of
  pages: the tab's own fit on landing, and the fit after a template or an import
  lands on it (a blank of a page kind too, though it brings no elements), frame the first page too (only Fit
  to Screen fits everything), and going to a page
  (its label, the page navigator, a new page) fits that page, so whatever its shape
  (a landscape slide on a wide screen too) it fills the view; turning or resizing a
  page re-fits it. Where the Toolbar strip lies over
  the canvas's top edge, the page centres in the band below it
  (`computeFitBelow`).
- **Only the pages are drawn on.** A draw, tap-to-place or double-click-to-add
  that starts off every page is ignored (`pressIsOffPage`); elements already on
  the canvas still move freely, on or off the pages.
- **Elements are cut off at the page edges.** Whatever part of an element hangs
  off a page is hidden and cannot be pressed, as if the pages were the only
  paper (`PageClip`, a layer clipped to the pages that holds the
  element views). The selection handles are drawn above it, so an element
  hanging off a page still shows all of them.
- **The sheets are a view, never elements.** They take no pointer events (a
  press on one is a press on the empty canvas). Thumbnails see the tab's own
  backdrop and the elements whole; the Export dialog exports
  the pages ("Export").
- The sheets are `apps/editor/components/canvas/CanvasPages.tsx`; the pages'
  edits and the centring are `apps/editor/hooks/editor/usePagesMode.ts`.

## Domain language

| Term                | Means                                                                                                                                               |
| ------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------- |
| **page**            | One sheet of a tab (`Page`) , stored in `Tab.pages` in row order.                                                                                   |
| **page kind**       | What a page is for, fixed when it is made: an **infographic**, **article**, **slide** or **flashcard** page. Every page of a tab is of one kind.    |
| **page size**       | The sheet's format (`PageSizeId`): its short and long side in canvas px, or Fit to Content's own sides.                                             |
| **row anchor**      | Where the row of pages sits on the canvas (`Page.rowAt`): the first page's centre.                                                                  |
| **orientation**     | Portrait (the long side upright) or landscape. A square page, and a slide size, has none.                                                           |
| **page background** | What the sheet is painted with (`PageBackground`): a solid colour, a two-stop gradient or a picture under an overlay, plus a pattern.               |
| **page layout**     | A ready-made arrangement of elements put onto one page (`PageLayoutId`), to start from and then edit.                                               |
| **page panel**      | The page's settings, opened from the cog above its top-right corner.                                                                                |
| **kind word**       | What every surface calls a page of the tab's kind (`pageNoun`): **Slide** in a deck, **Card** in flashcards, **Page** on an infographic or article. |

## Selecting on a page

**Select All** (Cmd/Ctrl+A on the canvas) selects what is on the **page someone is on**: the page
they last pressed on, went to (its label, the page navigator, Contents), added, or the one in view
as the tab opened. Elements on other pages, and those off every page, are left out, as are hidden
and locked layers' anywhere. With no page known yet it selects the whole tab, as in every other
mode.

## The palette's kind

The palette has a **kind**, which is the tab's: a tab holds pages of one kind ("Page kinds"), so
its palette is known from the tab itself on the first paint, before any page is measured, and it
never changes as someone moves from page to page. It is never shown and never chosen. Each kind is its own palette layout (`palette-layouts.ts`),
offering what that page is made of and nothing it has no use for; within a kind every tile sits in
one category.

- **Design** (infographic pages): Shapes (ending with the hand-drawn **Polygon**, **Arrow** and **Line**),
  Write, Concepts, Components (with the Devices row), Icons (with the stickers), Technology, Media, Data.
- **Slide** (slide pages): in Common **Write**, **Shapes** (with the Polygon, Arrow and Line, as on an
  infographic), **Media** (with its embeds: a video, a prototype or a page a talk plays); in Structure **Data**,
  **Concepts** and **Components** (no website Header; its Devices row frames a screenshot); then
  **Icons**, with the stickers, and **Technology**.

Both kinds offer the Polygon, Arrow and Line and the Technology marks because both explain processes and systems:
a flow or an architecture on a slide, a process or a stack on an infographic. The tools sit at the end of
**Shapes**, as its **Outlines** (the Polygon) and **Connectors** (the Arrow and the Line) groups, beside the shapes
they join, rather than in a Draw category of their own: three tiles are too few for a place on the bar.
**Technology** is a category of its own ([Technology icons](../010-palette/technology-icons.md)), after Icons: a
catalogue of about a hundred brand marks with its own browse by provider, which Icons' Icons | Stickers switch
has no room for.

- **Article** (article pages): the strip holds the article's
  formatting in place of the category bar: its page toolbar, docked ([Article pages](article-pages.md)
  "The page toolbar"). Search keeps the Design palette, the hand-drawn tools and the Technology marks with it: an
  article's figure is often a diagram. Offered on an article page alone
  (anywhere else the strip would be empty).
- **Flashcard** (flashcards): the strip holds the card's page toolbar, docked, as Article does, and
  nothing else: no Search, whose tiles would place elements on a card ([Flashcards](flashcards.md) "Text only").

The kind changes with the tab: opening a document or going to a tab of another kind, or an empty
first page taking its kind. A tab stored before the one-kind rule, holding pages of more than one
kind, is the exception: its palette follows the page someone is on (see "Selecting on a page" for
which page that is), as it did before. A change of kind
moves: the new categories (or the docked formatting) come in as a quick cascade, each rising and
fading in a moment after the one before (160 ms each, the whole within the 250 ms chrome budget);
nothing moves under reduced motion. Opening a document plays nothing: the palette arrives in its
kind.

## Page kinds

A page is one of four kinds (`Page.kind`), chosen when it is made and never changed
afterwards (the one exception: the first page's own choice, below). Every page of a tab is of
one kind ("One kind a tab"):

- **Infographic** (`kind: 'infographic'`, or absent: unchosen, and every page from before kinds):
  a sheet to lay out elements on, freely, starting from a layout. Everything in this spec applies to it.
- **Article** (`kind: 'article'`): a page to write on, its text flowing through the linked pages
  of one article ([Article pages](article-pages.md)). This spec applies to it except where a
  rule names infographic pages; [Article pages](article-pages.md) adds the rest.
- **Slide** (`kind: 'slide'`): one slide of a deck, to lay out like an infographic page and
  present. Always landscape, in a slide size (16:9, or the classic 4:3); it offers no orientation
  and no other size. It starts from the **slide layouts** rather than the infographic ones.
  Everything in this spec for infographic pages applies to it except where a rule says otherwise.
- **Flashcard** (`kind: 'flashcard'`): one card of a stack to speak from, text only, its writing its own one-page
  article that never flows ([Flashcards](flashcards.md)). Always **Flashcard (5:3)**, landscape. A tab of them shows
  one card at a time, the rest stacked behind it, and moves between them by flipping. This spec applies to it as to an
  article page except where [Flashcards](flashcards.md) says otherwise.

### One kind a tab

A tab is a deck, an infographic, a set of articles or a stack of flashcards, never a mix: **every page of a tab is of
the tab's kind**, the kind of its first page (`tabPageKind`, `packages/document/src/page.ts`; an
unchosen first page reads as infographic). A deck holds only slides, an infographic tab only
infographic pages, an article tab only articles (one or more, each flowing over its own pages).

- The kind is set by the first page's choice (below), by the template a tab is made from, or by
  putting anything on an unchosen first page (which is choosing Infographic by doing). It is never
  changed afterwards: the first page's choice is offered only while the tab's only page is unchosen
  and empty.
- Adding a page (the +, Contents' **Add Page**, an agent's `add`, `write_article`'s new article)
  only ever adds a page of the tab's kind. A page of any other kind is refused
  (`kind_not_offered`): someone who wants another kind starts another tab.
- A duplicate is of its page's kind, so it keeps the rule.
- A tab stored with pages of more than one kind (made before this rule) opens as it is: nothing
  is taken away or changed, and a page added to it is of its first page's kind.

**Adding a page**: the **+** sits after the last page (centred in the gap after it, level with its
middle, or, zoomed out so far that the gap is narrower than it, kept 12 screen px clear of the
page), held at one screen size. It adds **another page like the last one**, at once: its kind and
shape (an infographic page's size and orientation, a slide's size, an article's paper for a new
article). It carries the last page's background as every new page does, never its content. Its
tooltip and name say what it adds, in the tab's kind word ("Words for a page"): **Add Slide** in a deck, **Add
Card** in flashcards, **Add Page** on an infographic or an article (where the new page starts the next article).
There is no way to choose another kind: the tab has one ("One kind a tab").

**A new slide's layout** (Work Tracker 1653, 1751): in a deck, Add Slide (the +, Contents' **Add Slide**, and a row's
**Insert Slide Above** and **Insert Slide Below**) never makes an empty slide that asks for a layout. It starts each
new slide on a different layout from the Content and Highlights categories, so a deck comes out varied without the
author changing layouts by hand. The pick reads the deck around the place the new slide lands (after the page here for
Add Slide; above or below the row's own slide for Insert):

- it comes from the **new-slide rotation**, the general-purpose Content and Highlights layouts in this order: **Key
  Points**, **Three Ideas**, **Key Takeaway**, **Tips**, **Statement and Support**, **Questions and Answers**, **Key
  Idea** and **The Change**. Layouts that need very particular content (Quote, Big Number, Customer Story, Trusted By,
  Announcement, and Walkthrough with its picture) are left out, so a plain new slide never looks odd; they stay one
  press away in the gallery;
- it is the rotation's layout **used longest ago** in the slides up to the new one (one never used first, in the
  rotation's order), never the slide right after it where there is one, so it always differs from the slide before
  it and several slides added in a row each look different; once all eight are used, it goes round again;
- after a **title or section slide** (one whose layout is in the Intro category: Cover, Photo Cover, Keynote Opener,
  Speaker Intro, Opening Question, Section Opener or Why We're Here), or after an **agenda slide** (one in the Agenda
  category: Agenda, Schedule, Meeting Agenda, Objectives, Contents, Time Plan or Programme; a deck has one, and what
  follows it is content), the pick is taken from the rotation's **Content** layouts only, so the first slide of a
  part is plain content: Key Points in a new deck (Work Tracker 1730; it was Title and Bullets);
- slides of any other layout (Media, Data, Steps and the rest), blank slides, a template's or an agent's slides, and
  slides whose layout has since left the catalogue do not count as uses: a layout that leaves the catalogue leaves the
  rotation too, and a deck of none of them starts on **Key Points**.

The pick is a pure function of the deck's slide layouts in order, so it never changes on a re-render, and undo takes
the new slide away with its layout. The layout is placed exactly as a press in the gallery places it (in the tab's theme and the deck's design, on the
background the new slide carries over), in the same edit that adds the slide: one undo takes both away. A slide
remembers the layout last placed on it (`Page.layout`, "A page"), by the gallery, the hover preview's press or Add
Slide; a duplicate keeps it. **Add Blank Slide**, in Add Slide's menu in Contents' foot ("Contents" "Adding"), still
makes an empty slide, with its Use a Layout and Change Design invites. Articles, infographic pages and cards are made
as before: the rule is a deck's alone.

**Words for a page** (Work Tracker 1654): every surface names a page by the tab's kind word, never a mix: the
Contents rows' names ("Slide 2", "Page 2", "Card 2"), Add Slide / Add Page / Add Card, the row menu's **Insert Slide
Above**, **Insert Slide Below** and **Slide Settings**, the page panel's name and placeholder, the page navigator
("Slide 3 of 10"), the toasts that name a page (Tidy Up, a background copied), and the rest of a tab's chrome
(Work Tracker 1660): Contents Options' **Stack Slides** (Stack Cards, Stack Pages), the empty page's invites ("Start
from a ready-made slide", "Background and art behind your slides"), Appearance's rows on a phone, and the page limit
("A tab holds up to 100 slides", "... 100 cards", "... 100 pages") in Add Slide's and Describe a Slide's tooltips and
a card's split. The words of the empty tab's start
(**Start Making Pages**, **Blank Pages**) stay as they are: the tab has no kind yet, so they keep the neutral word.
An agent's words (the MCP's and the CLI's) stay as their own specs say.

**Where a new page goes** (2026-11-04): right after the page someone is on, never at the end by default. Contents'
**Add Page** (Add Slide, Add Card, ...) adds it after the page Contents marks as here (the card in front on a stack);
the **+** beside a page adds it after that page; with no page here, after the last. An article is one unit: a new
article goes after the whole article the page here belongs to, never inside its flow. The pages after it move along,
their content with them (as a moved page's does), it wears the background of the page it follows, and the view goes
to it; one edit, one undo. An agent's `add` keeps its own placement.

The first page's own choice (below) shows the kinds as cards, two by two, arrow keys moving between them. A new
infographic page takes the last infographic page's size and orientation (else A4 portrait; A4 in
its orientation after a Fit to Content page, whose sides are that page's alone); a new
article is as [Article pages](article-pages.md) "An article" says; a new slide takes the last
slide's size (else 16:9), landscape. Whatever its
kind, a new page **carries over the background** of the page before it (the last page): its fill
and pattern. It is the new page's own
from then on.

**A new page's background.** A new infographic page with nothing to carry over (after the plain
paper, or the first page once it is chosen as an infographic, or a Blank Infographic's page)
starts on the tab theme's **Dusk** gradient (the Gradient category's Theme Dusk: the theme's
accent shaded 65% toward black at the top into its second colour shaded 40%), so a fresh page looks
designed rather than bare; light ink reads on it at 4.5:1 or better on every built-in theme. A new
slide document's slide (a Blank Slide Deck's, or the first page chosen as a slide) starts on the
**Steel** gradient (a cool light grey, `#f1f5f9` to `#cbd5e1`, where dark ink reads at 7:1); a
slide added to a deck carries over the slide before it, as every page does. A new article
starts on the plain paper as before, and a template that comes with content keeps the paper it
was designed on. Every path that makes a page lands the same: adding
one, choosing the first page's kind, the template picker and an AI tool's template.

**The tab's own New Page Background** (Tab Style's New Page Background,
[Tab Style dialog](../011-theme/canvas-and-theme-dialog.md#new-page-background)): a tab may hold a background its new
pages start on (`Tab.newPageBackground`, a fill and a pattern, never a picture; `{}` is the plain paper chosen).
While it has one, **every page made on it starts on that** instead of carrying over the page before or taking its
kind's default: an added page of any kind, a page added like another, the first page's kind chosen (an article and a
card included), and an agent's added page. A page keeps its own from then on; a duplicate copies its source as
ever. Without one, the rules above stand (`newPageBackgroundOf`, `../packages/document-model/src/tab-new-page-background.ts`).

A tab with no pages stored starts with one page, its kind unchosen.

**The first page's choice**: while a tab's only page is unchosen and empty, it offers the four kinds
inside itself, for someone who may edit: a card centred on the page, held at one screen size (420 px
wide, never wider than the screen less a 16 px gutter a side, so a phone shows all of it, and over the
canvas's + after the page),
**What Is This Page For?** ("Choose now: every page of this tab will be this kind."), over four
cards:

- **Infographic**: "A page to lay out: layouts, icons, charts and media."
- **Article**: "A page to write on, flowing onto new pages as it grows."
- **Slide**: "A slide for a deck: widescreen, ready to present."
- **Flashcards**: "Cards to speak from: a title and a few lines each, flipped one at a time."

**Infographic** keeps the page, now chosen (`kind: 'infographic'`), and the
choice goes; **Article** makes it the first page of a new article, the caret in its title (a page set to a size
an article does not offer, the 16:9 Slide, becomes A4);
**Slide** turns it into a 16:9 landscape slide (`kind: 'slide'`), its slide layouts inviting;
**Flashcards** makes it the first card of a stack (`kind: 'flashcard'`, Flashcard (5:3)), the caret in its title. One
edit each. Anything put on the page first (a layout, an element) is choosing Infographic by doing: the
offer goes while the page has content, and comes back if it is emptied while still unchosen. The
empty page offers nothing on itself, so the choice is the only card on it. Not offered in zen,
nor on a second page (a page added from the + is of the tab's kind).
The **Project Brief** template (kind `article`) in /new starts a tab with one article.

## The page panel

- Opens beside the page, to the right of its cog, so the sheet stays in view; where the window has
  no room there, it opens under the cog. Screen-space, one size at any zoom; it scrolls when taller
  than the window.
- Top to bottom: on every unlocked page, **Show Me** and **Help** (its kind's article), Show Me running the page kind's
  track of the [Pages tour](pages-tour.md) on this page; the **name** field (placeholder `Page n`, or `Untitled page` while there is one
  page; on an unnamed article page or card, its article's title, drawn in the name's own ink so it
  reads as the name it goes by, and a name typed over it still wins; renamed on Enter, on leaving the
  field, or on closing the panel), then its **Page** section while it has a size or orientation to
  choose (the **Size** tiles, each drawn to scale, and **Orientation**, Portrait / Landscape on the
  shared segmented control), then the action row (Split Into Pages on a Fit to Content page,
  Duplicate, Move left, Move right, Delete) as icon buttons with tooltips, but for the move chevrons. The name's placeholder, and the panel's own name, use the tab's kind word ("Slide 2"; "Untitled slide" while there is one). No tabs: everything else
  a page has is a button beside the cog ("Beside the cog" below), its **Background** included on
  every kind (an infographic, slide or article page and a card), so the panel never repeats it. With
  no Page section (a card), one hairline parts the name from the actions.

### Page names

A page's name is its own, typed in its panel or in Contents. Until it has one, it goes by its own
title, so nobody has to rename a page to tell it apart: an article page or a card goes by its
article's title (or its first heading; never "Untitled"), in its label, its panel and its cog's
tooltip; Contents also names a slide or an infographic by its biggest words ("Contents" "The
list"). The title is never written onto the page: it keeps following the title as it changes, and a
name of its own always wins (`../packages/document-editor/src/lib/article-page-name.ts`, the articles' titles read once
per change, not per page per render).

- **Hover previews**: hovering (or focusing) a background swatch or pattern paints it on the page
  at once; leaving the section puts the page back; a press commits.
- **On a phone** (the mobile viewport) the panel is a **bottom sheet** (up to 60% of the screen,
  swipe down or an outside press to close), the page above it; the layout invite in the title bar
  shows its icon only.
- Focus moves into the panel as it opens. One panel per page: pressing another page's cog opens
  that page's panel afresh. It closes when its page goes or editing does (zen, a lock, a view
  role), and never reopens on its own.
- Closes on an outside press, **Escape** (focus returns to the cog; a typed name is kept), or a wheel over the canvas (a
  pan or zoom would leave it stranded from its cog). After a move the panel follows its cog.

"Template" stays the name of a whole-tab starting point
([Templates](../008-canvas/canvas-and-palette.md)); what goes onto **one page** is a **layout**.

## A page

`Page = { id, orientation, size?, fit?, rowAt?, background?, design?, name?, kind?, flow?, locked? }`. Every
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
- `design` absent wears the tab's page design, if it has one; a design of its own (or `{ id: 'none' }`, no design)
  overrides it ([Page Designs](../011-theme/page-designs.md)). A design is drawn over the background and under
  everything on the page.
- `name` absent shows the page's place in its kind word ("Slide 2", "Page 2", "Card 2"); a name replaces it in the label.
- `layout` (a slide page's alone) is the slide layout last placed on it (its `PageLayoutId`, at most 64 characters of
  `a` to `z`, digits and `-`), read by Add Slide ("A new slide's layout"). Absent: not known. Any other kind drops it.
- `locked` is present (`true`) exactly on a locked page ("Locking a page").
- `kind` absent is **infographic**; `flow` is present exactly on an article page (its article's
  id). A stored article page without a flow is read as an article of its own (its id as the
  flow); a stored infographic or slide page with a flow drops it.
- A **slide** page is always in a slide size and landscape: a stored slide page in any other size
  is read as 16:9, and its orientation as landscape.
- **An article's pages sit together.** Read pages are put in order so that the pages of one flow
  form one run, in their stored order, where the flow's first page stands (pages of a flow found
  after another page joined the run as two collaborators' edits crossed). Every page of a flow
  takes the size, orientation and background of its first.

A stored page that is malformed in any optional field keeps its valid fields and drops the rest; a
page with no valid `id` or `orientation` is skipped (as today), as is a repeat of an id already read.
A new page's id is random (`page-` and eight hex digits) and never one the tab's pages have had, so
a slide of a deleted page can never find a new page under the old id.

## Sizes

| Size id         | Label (portrait / landscape)               | Short x long side (px) | For                        |
| --------------- | ------------------------------------------ | ---------------------- | -------------------------- |
| `a4`            | A4                                         | 794 x 1123             | Print, the default         |
| `letter`        | US Letter                                  | 816 x 1056             | Print in North America     |
| `a3`            | A3                                         | 1123 x 1587            | Posters                    |
| `square`        | Square                                     | 1080 x 1080            | Social posts               |
| `social`        | Portrait post (4:5) / Landscape post (5:4) | 1080 x 1350            | Instagram and LinkedIn     |
| `wide`          | Story (9:16) / Widescreen (16:9)           | 1080 x 1920            | Stories, and screens wide  |
| `slide`         | Slide (16:9)                               | 1080 x 1920            | Slides, landscape only     |
| `slide-classic` | Classic slide (4:3)                        | 1080 x 1440            | Slides for 4:3 screens     |
| `fit`           | Fit to Content                             | its own (`fit`)        | Content put onto a page    |
| `card`          | Flashcard (5:3)                            | 540 x 900              | Flashcards, landscape only |

- **Which sizes a page offers** depends on its kind. An **infographic** or **article** page: A4,
  US Letter, A3, Square, Post and Story (never a slide size: a deck is made of slide pages; an
  infographic page already on the Slide size keeps that tile until it moves off it). A **slide** page:
  **Slide** (16:9) and **Classic** (4:3) only. A **flashcard**: **Flashcard (5:3)** only (`card`, landscape only,
  [Flashcards](flashcards.md) "A card").
- The **slide sizes** (`slide`, `slide-classic`) are **landscape only**: like a square they show no
  Portrait / Landscape choice, a page in one is always drawn landscape, and a turn is refused. An
  infographic page left on one keeps whatever orientation it had, so turning it back to a paper
  size restores it; a slide page's is always landscape.
- The size tiles sit four to a row. Turned landscape, the Story (9:16) reads **Widescreen
  (16:9)**; a landscape page still on the Slide size shows its Slide tile in Widescreen's place,
  never two tiles of one shape.
- A page is only ever given a size its kind offers; any other is refused.
- **Fit to Content** (`fit`) is the page made around content that does not fit a paper size ("Into
  pages"): its sides are its own (`Page.fit`), the content's bounds plus the page margin
  all round, so nothing on it is scaled. Each side is clamped to **200** to **19200** px
  (`FIT_PAGE_MIN_SIDE`, `FIT_PAGE_MAX_SIDE`; 19200 px is 14400 pt, the largest page a PDF holds).
  - It is offered only on an infographic page **already in it**, as its first tile; its sides come
    from content, so no other page can choose it. Choosing another size leaves it for good (its
    content re-fits as any size change does).
  - It has no orientation, like a square: no Portrait / Landscape choice and no turn.
  - Its label is **Fit to Content**; its tile hint "Sized around the content it was made for".

- Paper sizes are at the CSS 96 px per inch; screen sizes are their own pixels.
- A **square** page has no orientation: its panel shows no Portrait / Landscape choice, and it keeps
  whatever orientation it had, so turning it back to another size restores it.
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
- The page label reads `<name> · <size label> · <Portrait|Landscape> · <Article|Slide>`,
  the name only where the page has one: never "Page n", which the page navigator shows.
  Only the paper sizes (A4, US Letter, A3) add the orientation: a square and Fit to Content have none, and the post,
  story and slide labels already say which way they face. The kind ends it, but for an infographic
  page, the plain page, which leaves the kind off so its title bar keeps the room for its
  controls, and for a slide, whose size already says Slide ("Intro · Slide (16:9)", never "Slide (16:9) · Slide").

## Backgrounds

Every page kind (infographic, article, slide and flashcard) is painted the same way. The page panel's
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
- **Previews**: hovering or focusing any colour (Solid, From, To) previews it on the page; a pick
  is one edit. **Add a custom colour** (four coloured dots) opens the custom colour editor (no board warning). **Escape** in a From or To
  popover closes the popover only, dropping its preview, and never the panel.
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
  for it, in the same edit. An animated background keeps its motion and its speed. A template's
  backgrounds are always the theme's own, so they follow too ([Templates on pages](../008-canvas/canvas-and-palette.md#templates-on-pages)).
  The theme's own fills and the follow are the document's (`packages/document/src/page-theme-fills.ts`),
  so every path that makes a tab lands the same.

### Re-inking

When a page's fill changes (any page kind: infographic, article, slide), every colour of its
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
  Soft) with no fill of its own, and what sits on it (an accent disc's tick, a pill's words): the theme draws its
  colours for each half, so its tone is not known when re-inking (Work Tracker 1729).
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
  The fill is nudged rather than a border added, so the element keeps its design (its border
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
  judged: the design's own pairing is kept there. An article's writing follows its page when
  drawn, so it is not re-inked.
- **Locks**: a locked page takes no new fill, so nothing on it is re-inked. A locked element and an
  element on a locked layer are re-inked: a lock holds where an element is and how big, not how it
  looks, as with the tab's theme.
- **Going back**: the editor remembers, for the session, each colour re-inking replaced and what
  it wrote in its place. On the page's next fill change, a colour still as re-inking left it is
  judged from the author's own colour: restored when that reads on the new fill, else re-inked
  from it. So Midnight and back to the paper returns every colour as it was, and two fills in turn
  never drift. A colour changed since (by anyone) is the author's new choice, and its memory goes.
  The memory is not stored in the document: it would go stale the moment an element is recoloured,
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
  slide thumbnails and the minimap use the same adaptation (`chart-ink.ts`), so a chart exports as
  it shows. A page export also draws its charts in the tab theme's ramp, as the canvas does.
- The axis lines keep their fixed faint greys: they are guides, not data.

### Animated backgrounds

A slide's or a flashcard's Background has a fourth category, **Animated**, after Solid, Gradient and Image
(a card plays it on the card in front; the cards peeking out behind show its gradient still) (the
four tiles share the row, each a quarter, Animated's sheet a theme gradient under a sparkle). Its **Motion** carousel holds twenty-four
motions, six to a page across four pages (two rows of three) with the carousel's arrows and page dots, opening on
the page holding the slide's motion; each tile plays in the tab theme's colours, 16:9 like the
slide: **Aurora** (soft lights wandering, in the theme's colour and two companion hues turned
either way round the colour wheel), **Mesh** (the page's colours turning slowly into each other),
**Starfield** (stars twinkling on their own beats as the sky drifts), **Retro Grid** (a neon grid
rolling toward a glowing horizon), **Bokeh** (out-of-focus lights floating and breathing),
**Waves** (three layers rolling along the bottom), **Spotlight** (a stage light sweeping across,
answered by a softer one), **Beams** (shafts of light gliding past at a slant), **Flow**,
**Drift**, **Ripple** and **Ribbons** (with Aurora, the animated canvas styles' five, made for a
slide), **Sunburst** (rays turning slowly from below), **Fireflies** (small lights drifting and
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
carries to the next motion picked. The row ends in **Custom colours** (the rainbow swatch, shown while the slide has
a motion): it opens the Gradient category's custom editor (From, To, Angle, Swap) on the slide's
two colours; the motion and its speed ride along, a motion picked next keeps them, and as they are
not the theme's they stay put when the theme changes. Each motion starts in its own colouring. Then **Speed**, while
the slide has a motion: a slider from 25% to 300% in quarter steps (100% is each motion's own
pace), as the canvas's animated styles take one; dragging previews on the slide, letting go sets
it once (one undo step, `Tab · Changed · PageBackgroundAnimatedSpeed`), and the speed carries to
the next motion or colouring picked. Hovering a tile or a colouring previews it on the slide; a
press sets it (`Tab · Changed · PageBackgroundAnimated`).

- **Speed** is stored on the fill (`speed`, absent for 100%; a value outside 25% to 300% is
  dropped on reading) and divides every loop's length and start, so the whole motion runs faster
  or slower together.
- **What is stored**: the gradient (its two stops, at the presets' angle) with its `motion`. So
  everything that reads a gradient reads it unchanged: re-inking measures its tones, thumbnails
  draw the still gradient, AI tools see a gradient. A motion the editor does not know is dropped
  on reading, leaving the gradient.
- **Where it moves**: on the slide on screen and while presenting, its moving parts over the
  gradient and under everything on the slide. In an export, a thumbnail and with Reduce Motion on
  it is still: under Reduce Motion each part rests where it stands, a finished background in
  itself (a streak still points its way, a planet keeps its place on its orbit, each bar stands at
  its own height and the confetti hangs scattered down the slide).
- **In an export** (PDF, PNG and SVG, and the export's preview) the slide's background is its first
  frame: every part where it stands as the slide opens, never the bare gradient. The parts are
  described once (`motionParts`, `../packages/page-background/src/motion-parts.ts`), so the moving layer and the
  export draw the same ones; where each stands is its loop evaluated at its start
  (`openingPose`, `page-motion-frame.ts`, which restates `../packages/workbench/src/styles/motion-page.css`'s keyframes and
  matches the browser's own first frame). The PNG and PDF paint it onto the page
  (`paintMotionFrame`, `page-motion-canvas.ts`); the SVG embeds a picture of the gradient with the
  frame over it (a JPEG, 29 to 141 KiB for a 1920 x 1080 slide, about a fiftieth of a see-through
  PNG). The picture is opaque, so it takes the fill's place, under the pattern (`pageExportFrame`'s
  `overFill`): laid over the pattern, as the slide on screen and the PNG and PDF draw the motion, it would
  hide the pattern entirely. So a patterned animated slide's SVG shows the pattern over the motion. A deck repeats
  one background, so an export paints each background once (the PDF and a zip of pages keep the
  last two painted, as a 1920 x 1080 slide at 2x is 33 MB of pixels; the SVG keeps its last eight
  pictures).
- **Cost**: every part moves by transform and opacity alone, so the compositor runs it with no
  repaint; soft edges are radial gradients, never blur filters; each motion has at most about a
  hundred parts (Dot Wave's grid); loops run from 4 to 90 seconds, calm rather than busy. Positions come from fixed
  seeds, so a slide looks the same wherever it is opened.
- **Legibility**: the moving parts are faint on a light colouring (70% strength) and lights on a
  dark one; what sits on the slide is re-inked against the gradient as with any gradient.
- Infographic and article pages offer no Animated category.
- **Share roles**: as any background, an Editor's alone.

### Image backgrounds

An infographic, slide or article page can be painted with a picture:
`PageFill` `{ kind: 'image', imageId, tone?, overlay?, position?, credit? }`.

- **The Image category**, while the page has no picture: a search field and its results (the image
  picker's Search, [Image search](../009-elements/image-search.md), three tiles across), under
  them **Choose From My Images** (the person's own gallery, three tiles across, in a popover that
  opens beside the panel so the panel stays in view; one press picks and closes it; an offline
  document embeds the picture as the picker's Gallery does) and **Upload an Image** (a file, as
  the picker's Upload takes one: the same types and size limit). Once the page has a picture: the picture in a strip with **Remove** (back to the paper,
  one edit), its **Credit** line when it came from a search (the image element's Credit row: the
  text, **Source** and **Licence**), then **Overlay**, **Strength**, **Blur** and **Position**, then the
  search, Choose From My Images and Upload again under **Replace Image**.
- **The search suits a page.** It asks Openverse only for pictures of the page's shape
  (`aspect_ratio`: `tall` for a portrait page, `wide` for a landscape one and every slide,
  `square` for a square page), so a result covers the page without a lopsided crop. It does not
  ask for large ones (`size=large`): Openverse cannot render thumbnails for most of those, so every
  result drew broken. Everything else is the picker's search: the licences, no mature
  results, Load more, the loading, error and empty states, the footer credit.
- **Hover previews**: hovering or focusing a result paints its Openverse thumbnail on the page
  under the overlay a pick would get; leaving the results puts the page back. A press downloads
  and stores the picture as the picker's pick does (into the gallery, or embedded in an
  [Offline Mode](../006-document/offline-mode.md) document), with the same stages and failure
  copy, then commits **one edit**: the fill with its credit and tone, and the overlay. An upload
  commits the same way, with no credit.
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
  release, that softens the picture into a wash of its colours, so a photo becomes a backdrop words sit on. Stored
  on the fill as `blur` (0 to 1, absent for none; a value outside is clamped, a non-number dropped). Its strength is
  the page's: a Gaussian blur whose standard deviation is `blur` times 4% of the page's shorter side
  (`PAGE_IMAGE_BLUR_MAX`), so a 1920 x 1080 slide at 100% blurs by 43 px. The edges stay solid (no fade to the
  paper at the sheet's sides). The overlay, the pattern and the ink are worked out as for a sharp picture (the tone
  is the same). Replacing the picture keeps the blur, as it keeps the overlay.
  - **On the canvas** the sheet paints a blurred copy of the picture, made once in the browser per picture and
    blur (the picture drawn small, a three-pass box blur with its edges held, saved as a JPEG, or as a PNG when the picture is see-through, so the paper shows through it as it does sharp), never a CSS blur
    filter, so a pan or zoom never re-blurs. The copy is made off the main thread (in a worker), so letting go of
    a stronger Blur on a large picture never pauses the editor (no task over 50 ms); a browser that cannot (no
    OffscreenCanvas) or a picture the worker cannot fetch makes it on the page as before. The last eight copies are kept; the sheet shows the picture's tone
    until its copy is ready, never the sharp picture first. While Blur is dragged the last copy keeps showing and
    the next is made once the slider has rested 150 ms, so a drag makes one copy, not one per step.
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
  slide thumbnails and layout previews paint the page in its tone: a picture at their size is a
  smudge, and they draw without the image store.
- **Stored like an image element's picture**, never as a web address: `imageId` is a gallery id
  (1 to 128 letters, digits, `-` or `_`) or an Offline Mode document's base64 PNG, JPEG, GIF or WebP
  data URI. A fill with anything else, or an overlay or position it does not know, is dropped on
  read (the overlay's strength is clamped to 0 to 0.9). A page background counts as a reference in
  the image reference index ([Images](../009-elements/images.md) "Reference index"), so retention
  keeps its bytes and a share visitor can load it; Take Offline embeds it and Sync Document uploads
  it, as for image elements. A new page carries it over with the rest of the background.
- **The credit** stays on the fill while its picture does; replacing or removing the picture
  replaces or drops it. Exports do not print it, as for image elements.
- **Share roles**: an Editor sets, changes and removes it, as every background; a Participant or a
  Viewer sees the picture and no controls.
- **Agents** read it on `change_pages` as `image` with its overlay and blur ("image, light 60%, blur 40%") and can
  replace it with a colour, a gradient or the paper; they cannot set one (they have no way to put a
  picture in the gallery).
- **Telemetry**: `Tab · Changed · PageBackgroundImageBlur` when a blur is let go at a new value;
  `Tab · Changed · PageBackgroundImage` when a picked or uploaded picture lands
  (beside the background's own `PageBackground`); a search counts as the picker's
  `Element · Searched · Image`, and a failed search or pick as its `ImageSearch.*` warnings.

### Copying a background

A page's **format** is its background: its fill (a colour, a gradient, an animated background with
its speed, or a picture with its overlay, blur and position) and its pattern. Its size, orientation,
content, name and lock stay its own. A deck or a set of pages often wears one background, so it is
given in one go rather than page by page.

- **Apply to All**: at the foot of a page's **Background** (the button beside its cog, and the page
  only place it is), **Apply to All Slides** (on a slide;
  **Apply to All Infographic Pages** or **Article Pages** on the other kinds) gives
  every other page of the same kind this page's background, under a line saying how many it reaches
  and that a locked one keeps its own. Shown only while there is another page of the kind (an
  article's own pages already share one background). One edit, one undo, each page re-inked for
  its new fill ("Re-inking"). A notice says what it did: "Background applied to 35 slides.", adding
  "2 locked slides kept their own." when it skipped any. A locked page is skipped, never refused
  whole.
- **The Format tool paints pages**: with the [Format
  tool](../008-canvas/canvas-and-palette.md#format-painter), a press on a page's paper (anywhere on
  the page but on an element) arms that page's background as the brush, and each press on another
  page paints it there, one edit each, re-inked. The banner reads "Select a base element or page to
  copy its style", then "Tap pages to paint this background onto them". **Keep the brush** and
  **Paint once** work as for elements; the Format Panel's groups (Fill, Border, Text, Effects, Size)
  are an element's and do not narrow a page's paint. A press on the source page, an element pressed
  under a page brush, or a page pressed under an element's brush is a no-op that keeps the brush
  (as a shape's look onto an arrow is). Painting crosses kinds (a slide's background onto an
  infographic page); a locked target says so ("<Page> is locked. Unlock it to change its background.") and is left
  as it is. A refused paint keeps a Paint once brush (only a paint empties it), and a brush whose
  page has gone (deleted, undone) empties as the page goes (`useDeadPageBrush`), so the next press, on a page or an element, works at once. A press off every
  page still ends the tool.
- **Agents** give every page of a kind one background with `change_pages`'s
  `apply_background_to_all` ([Pages for agents](../024-agents/pages-for-agents.md)).
- **Share roles**: as any background, an Editor's alone. A Participant's or a Viewer's press on a
  page with the Format tool is an empty-canvas press, and they see no Apply to All.
- The pure edits are `pageBackgroundSpread` and `pageBackgroundCopied`
  (`packages/document/src/pages-background-copy.ts`), shared by the panel, the Format tool and
  the agents.

### Beside the cog

**One toolbar card.** A page's controls above its top-right corner sit together on one small card
(`PageTitleBar`, `packages/workbench/src/components/canvas/PageTitleBar.tsx`, shared by every editor
with pages) rather than loose on the canvas: a white card, a hairline border and a soft shadow, its
buttons 28 px tall, quiet until hovered and tinted while their popover is open or their tool is on.
They come in groups, a short hairline between, read left to right: **how the page looks** (on an article page
its own Style, leading with a Tab Style row; then an article's Text, Layout, **Design**; the tab's own **Style**
moved to the foot of Contents as **Design** on 2026-11-25, "Contents"), then **tools** (Notes, Tidy), last at the
corner. **Design** (a palette glyph) replaced the Background popover on 2026-11-25: it opens
Tab Style on Page Design, where a page's background and the art over it are one concept; on a phone the
Appearance sheet's **Design** row does the same, and Page Settings has no Background. The page's **lock** and
**cog** left the bar on 2026-11-25: Lock and Page Settings are in Contents' ⋯ menu
toolbar, and Page Settings' panel still hangs from the bar's top-right corner, where the cog was. A group with nothing to show is left out with
its hairline. The label beside it shows the page's name in the label's strong ink and the rest
(its size, its kind) muted, so the name reads first. **The label wears the same card** (`PageLabelCard`,
`packages/workbench/src/components/canvas/PageLabelCard.tsx`, shared by every editor with pages): its text on
the bar's near-solid white card (dark in dark mode), hairline border and soft shadow, as tall as the bar, so
it reads over whatever is behind it, the canvas, another page or a stack's pages fanned out behind the page
in front, and the two read as a pair. One press target inside it, quiet until hovered as the bar's buttons are;
a name too long for its room truncates and the label's hover card says it whole. No backdrop blur, as on the bar.

**On a phone, three buttons at most.** A phone (the mobile viewport) has no room for a row of small
controls, so its bar is simplified to **Appearance**, **Notes** (a slide in the deck) and the **cog**, each a 44 px
touch target:

- **Appearance** (a sparkles glyph, named **Appearance** beside it while the page on screen holds the named bar,
  `appearanceNamed`, its icon alone on a page too narrow; `APPEARANCE_LABELLED_ROOM` 108 px) gathers how the page looks. It
  opens a bottom sheet of rows, one per look control the page would show on a desktop for that person: **Text** (an
  article page), **Layout** (an infographic or slide page) and **Design** (Tab Style on Page Design, the page's
  background and the art over it). There is **no Style row** (owner, Work Tracker 1480, 2026-11-26): Design opens the
  very dialog Style did, so the two rows were one door twice. Tab Style's looks are one Back away from Design, and on
  an article page its **Article Style** row leads to the article's own Style (as does the article toolbar's ⋯ Style),
  so nothing left the phone. Each row has its icon, its name and a short line; a press closes the Appearance sheet and
  opens that control's own sheet, the very sheet its desktop button opens (one body, one place to change it); Design's
  dialog drops from the Appearance button. A locked page's Appearance holds Design alone (the tab's look, which a page
  lock does not reach); a page with no look controls at all shows no Appearance. Telemetry `UI / Opened / PageAppearance` as it opens; the control it then opens tracks as its own
  button does (`PageAppearanceRows`, `apps/editor/components/canvas/PageAppearanceButton.tsx`).
  While something on the page is selected that the Quick Style bar styles, the sheet goes on under a hairline and a
  **Selected Element** heading with one row per Quick Style button that applies (Stroke, Fill, Text, Width, Line,
  Align, Icon), each showing its value as its icon; a press closes Appearance and opens that row's choices in their
  own bottom sheet, named by the row's full name ([Quick Style bar](../008-canvas/quick-style-panel.md) "On a
  phone").
- **No Tidy** on a phone: it straightens a page by a few pixels, which is a desktop's precision job.
- **No lock button** on a phone. A lock is still honoured (a locked page's Appearance offers only Design, and its panel says it
  is locked), and the page's cog sheet holds **Lock** or **Unlock** in its actions row, so a phone can still lock
  and unlock a page.
- **No page label** above a page's top-left corner on a phone: its name is read in Contents, renamed in the cog
  sheet's name field, and a page moves with the cog sheet's Move Left and Move Right (or in Contents), so the
  label's rename is never the only way.
- A Participant or a Viewer sees no title-bar controls, on a phone as on a desktop.

**Named while there is room.** On a desktop the title bar's buttons (Layout, Background, Add
Notes, Tidy, the lock) name themselves beside their icons only while
the page is wide enough on screen to hold them named and still leave the label its least room
(40 px); zoomed out further, they all drop to their icons (with their tooltips), as on a phone.

An article page's title bar holds **Style** and **Text** before its Background
([Article pages](article-pages.md) "Article style").

An infographic, slide or article page's title bar holds a **Background** button before its lock and cog,
the cog's size with a tooltip, for someone who may edit (an Editor; a Participant or Viewer sees
no title-bar controls). It opens a popover anchored to it holding the **Background** and **Pattern** sections (a
page's panel has no Background: this is its one place), with the same hover previews; a press commits, one edit, and the
popover stays open for another pick. Leaving the popover, or closing it (an outside press, Escape,
the button again), drops any preview. It is tinted while its popover is open. On a desktop it
names itself beside its icon (**Background**); a phone shows the icon alone. A locked page shows
no Background button (its panel says it is locked). The page label truncates before it. Article
pages keep their background in the panel only. Opening it is tracked as
`UI / Opened / PageBackgroundButton`.

### Tidy

An infographic or slide page's title bar holds a **Tidy** button in its tools group (named
**Tidy** beside its broom while the bar is named, its icon alone otherwise), shown only while a
press would visibly change something: some block would move at least 1% of the page's short side, and never less
than 8 px (`pageTidyMinMove`: about 8 px on A4, 11 px on a slide). Below that a press looks like it did nothing, and a
designed layout's own small offsets (a template's 5 px nudges) are tidy, so a page fresh from a template or a layout
offers no Tidy. A page already tidy, empty, or only a nudge nobody would see from tidy
shows none, so the button is never offered for nothing, the cog's
size with a tooltip ("Tidy: align and space what is on this page"), its glyph a broom. A page has no graph to lay out from, so it keeps the author's layout and straightens it.

- **Decided beside the editor.** Whether a page would change is worked out in a worker each time what is on it
  changes, never on the main thread: a drop on a page of a thousand elements spent about a second there deciding
  its button (measured 2026-11-13, CPU throttled 3x). Until the answer comes back (a moment later) the button stays as
  it was. Where a worker cannot start, the page works it out itself.
- **Runs at once.** One tidier, so no popover: a press tidies the page, one edit, one undo. On a
  desktop pointer, hovering the button shows the tidied page in place (nothing written); leaving the button puts it back. A page already tidy says so in a
  toast ("<Page> is already tidy.") and writes nothing.
- **What it tidies**: the elements on the page (centre on the page, as everywhere else), as
  **blocks**: an element with others wholly inside it (a card and its text, a background and
  everything on it) carries them, and what is inside a block is tidied inside it the same way.
  Blocks of one size (the cards of a grid, the columns of a comparison) have what is inside them
  lined up together, so every card's icon, figure and caption sit in the same place in it.
- **What it does**, in order, each a small move that keeps the layout the author made:
  1. **Inside the margins**: a block poking out of the page's content box (the page less its
     margins) is nudged back in, never scaled. A block bigger than the box on a side (a full-bleed
     background, a banner) is left where it is on that side.
  2. **Shared lines**: left edges that nearly line up are put on one line, as are right edges and
     centres; across, tops, bottoms and middles. "Nearly" is within 2% of the page's short side
     (about 16 px on A4), or a run of many copies of one line each a little off. A line that near
     a margin, or the page's centre, goes on it; else the line most of them already share, else
     the middle one's, so the fewest things move. A block already on a shared line stays on it.
  3. **Even gaps**: three or more blocks of a similar size side by side in a row (or stacked in a
     column), on one line, whose gaps are already close (within a quarter of their mean) get one
     gap: the first and last stay, the ones between are spaced evenly.
     What lines up with nothing stays where the author put it, and no size changes: Tidy moves,
     it never resizes (an earlier fine grid snapped loose positions and sizes by up to 2 px, which
     offered Tidy on almost every page for changes nobody could see).
- **What it never does**: it never makes two blocks overlap that did not, never takes a block out
  of the block it sat in, never moves anything far (only within the nearly-lined-up distance, or
  back inside the margins), never changes the paint order, and never moves a locked element, a
  turned (rotated) one or anything on a locked layer ([Layout cleanup](../008-canvas/layout-cleanup.md#locked-elements-stay-put)),
  which stays where it is and is kept clear of like any other block, a turned one as it is drawn. Arrows pinned to what moves
  follow their ends; a free arrow end stays. Running it twice changes nothing the second time.
- **Where it never shows**: an article page or a card (their writing flows), and a locked page, like its Background.

| Role        | Tidy                                                                                    |
| ----------- | --------------------------------------------------------------------------------------- |
| Editor      | Sees the button and uses it.                                                            |
| Participant | No button: a tidy moves every element on the page, and a Participant never reshapes it. |
| Viewer      | No button.                                                                              |

Pressing it is tracked as `Tab / Aligned / PageTidyUp`.

## Layouts

A **layout** is placed onto one page from its panel's **Layouts** tab, by category.

The Layout popover keeps to its layouts: it has no **Change Theme** button (the Tab Style popover is
the dock's Theme button and the tab's Style button, and a layout is placed in the tab's theme either
way). On a phone the Layout sheet closes by a swipe, with no X.

- **No stray bars** (owner, Work Tracker 1481, 2026-11-26). A layout draws no short word-less accent bar: no
  "accent rule" under a title, over a statement, under a name or between a magazine's cover lines. Space and type
  set the rhythm instead. A line stays only where it does a job: a divider between rows or columns (a contents
  list, a scorecard's score and criteria, a price and its features), a full-width header rule on a cover, the
  connectors of an org chart, the hairlines either side of a book cover's ornament, a chart's axes, a
  timeline's track and a spectrum's track. A feature matrix marks a missing feature with a
  small cross icon beside the ticks, never a dash. A layout test holds every layout, infographic and slide, to it:
  no word-less horizontal bar thicker than a hairline and shorter than 18% of the page's short side
  (`apps/editor/lib/layout-accent-bars.test.ts`).
- **Soft boxes** (owner, Work Tracker 1481). A layout's boxes read as light panels, not solid blocks
  (`softenLayoutBoxes`, `packages/templates/src/layout-soft-boxes.ts`, run by `buildPageLayout`, so the editor, an
  agent's `change_pages` and the layout decks all place them the same). Every plain box at least 5% of the page's
  short side across is bound to the theme's **Soft** colour preset ([Style presets](../010-palette/style-presets.md):
  a pale tint of the accent, a lighter accent border, the thin border, words in a deep shade of the accent held to
  the text floor), with no colours written by the layout itself. Placing it fills those colours from the tab's
  theme and the page's half (`themedForTab` takes a preset-bound shape's colours from its preset), and a theme
  picked later re-derives them as for any preset-bound shape. On the Default scheme the box keeps the plain look,
  which is already a pale tint, on the thin border: Soft differs by half there, so its colours are left for the
  viewer's chrome to draw. A shape bound to a preset the Default scheme draws the same in both halves (Bold, Solid,
  Slate, Inked: a layout's accent pill, letter disc or marked part) does take that preset's colours on a Default tab,
  so the accent is solid there too (Work Tracker 1728). A preset applied to a shape drawn with no border (a filled
  bar) keeps it borderless. **The panel is part see-through** (owner, Work Tracker 1501,
  overturning the solid panel of 1481): a box with no words of its own is drawn at `SOFT_BOX_OPACITY` (0.6, the top
  of the asked-for 50 to 60%), so on a designed page it takes on the design rather than standing out as a solid
  block; a page design's bands now show through it, which is the point. The words a layout sets on it are their own
  text elements, drawn solid; a box that holds words of its own stays solid, and one that comes to carry a person's
  icon, sticker or words when a layout is placed over content turns solid (`solidWhenCarrying`). The opacity is the
  element's own, written as the layout is placed: documents placed before keep their solid boxes, and the person can
  change it in the box's style like any opacity. Its words keep reading in every theme on a plain page and a dark
  one (`apps/editor/lib/layout-soft-box-contrast.test.ts`). A box that says
  something by its own colour, icon, picture, opacity or border (a recommended option's heavy border, a frame's
  none) is left as it is. The preset is the element's own, so the person can restyle it like any other.
- **Stacks measured as the canvas sets them** (Work Tracker 1769). A layout part whose box is as tall as its words
  (a title, a lead, a paragraph, a row's note: `block` and `intro`, `page-layouts-set-content.ts`) counts its lines
  with the editor's own measure when it is placed in the editor (`layoutTextFace`, its hover preview the same): the
  canvas's 2D measure of the words, in the face, size and weight the canvas sets them in (`labelCssFont`,
  `labelWeight`: 500, 700 when bold), across the room the canvas and every export wrap in (the box less its padding
  and a pixel's reserve). So the stack holds the lines the canvas shows, with no spare blank line under a part on any
  page (A4, a square, 16:9), and the PNG, PDF and SVG exports, which set and wrap a label at those same weights,
  break it on the same words. Where nothing can measure (an agent's `change_pages`, the api's page drafts, a picker
  tile) or the face has not loaded yet, the cautious estimate (`textLinesAt`, Inter's advances plus a tenth) sizes it
  as before, so the words never outgrow their box.
- **Words that fit every page.** A layout is drawn for a few page shapes and lands on every size, either way up. Type
  set in units of the page's short side can be too large for a narrower column (US Letter turned landscape, a 5:4
  post), so a title, a lead or a role that would be cut off or break a word there steps down until its words fit
  (`fitWords`, `../packages/element-model/src/fit-words.ts`), to no less than 60% of its size; type that fits is
  untouched. A slide deck's own words are fitted the same way, a row of figures keeping one size. A test builds every
  layout on every size (`packages/templates/src/layout-every-page.test.ts`).
- **Quieter ink.** The second ink is the page's ink at 82% (`MUTED_INK`) and words on the accent are solid white, so
  both meet the 4.5:1 text floor in every theme, on a light page and a dark one (the same test).

There are **infographic layouts** and **slide layouts**, each a complete, editable starting point in the tab's theme: a layout is built without
colours where it means the theme's, and placing it (in the editor or by an agent) fills each of those from the
tab's built-in theme (`themedForTab`), keeping the colours it sets itself (a shape bound to a colour preset takes
that preset's colours for the theme); on a dark page (a dark fill), from the theme's dark half, so its words are
light there. Most open with
a title and a lead line. A **tall** page (not wider than 1.15 times its height) stacks; a
**wide** one sets things side by side:

1. **Title Page**: rebuilt for Work Tracker 1739, see [Intro infographics](#intro-infographics).
2. **Big Number**: rebuilt for Work Tracker 1744, see [Data infographics](#data-infographics).
3. **Process**: rebuilt for Work Tracker 1745, see [Steps infographics](#steps-infographics).
4. **Timeline**: rebuilt for Work Tracker 1746, see [Time infographics](#time-infographics).
5. **Chart Story**: rebuilt for Work Tracker 1744, see [Data infographics](#data-infographics).
6. **Top Tips**: rebuilt for Work Tracker 1741, see [Content infographics](#content-infographics).
7. **Quote**: rebuilt for Work Tracker 1742, see [Highlights infographics](#highlights-infographics).
8. **Team**: rebuilt for Work Tracker 1749, see [Closing infographics](#closing-infographics).
9. **Checklist**: rebuilt for Work Tracker 1745, see [Steps infographics](#steps-infographics).
10. **Event**: rebuilt for Work Tracker 1743, see [Media infographics](#media-infographics).
11. **Section Divider**: rebuilt for Work Tracker 1739, see [Intro infographics](#intro-infographics).
12. **Poster**: rebuilt for Work Tracker 1743, see [Media infographics](#media-infographics).
13. **Roadmap**: rebuilt for Work Tracker 1746, see [Time infographics](#time-infographics).
14. **Agenda**: rebuilt for Work Tracker 1740, see [Agenda infographics](#agenda-infographics).
15. **Questions and Answers**: rebuilt for Work Tracker 1741, see [Content infographics](#content-infographics).
16. **Pros and Cons**: rebuilt for Work Tracker 1748, see [Detail infographics](#detail-infographics).
17. **Feature Matrix**: rebuilt for Work Tracker 1748, see [Detail infographics](#detail-infographics).
18. **Announcement**: rebuilt for Work Tracker 1742, see [Highlights infographics](#highlights-infographics).
19. **Did You Know?**: rebuilt for Work Tracker 1742, see [Highlights infographics](#highlights-infographics).
20. **Pictogram**: rebuilt for Work Tracker 1744, see [Data infographics](#data-infographics).
21. **Ranking**: rebuilt for Work Tracker 1744, see [Data infographics](#data-infographics).
22. **Cycle**: rebuilt for Work Tracker 1745, see [Steps infographics](#steps-infographics).
23. **Funnel**: rebuilt for Work Tracker 1745, see [Steps infographics](#steps-infographics).
24. **Report Cover**: the organisation and "Annual report" in tracked capitals over an accent
    rule, the year set huge, a title, a lead, a picture where the page has room, three headline
    figures split by hairlines, and a footnote saying what period the figures cover. Tall:
    everything stacks, the year above the title. Wide: the title, lead and figures on the left;
    the year and picture on the right.
25. **Magazine Cover**: a tracked masthead, an issue strip between hairlines (issue and price),
    cover lines (a bold lead with room for two lines, and a line each) and the cover story. Tall: three
    cover lines beside the picture (two on a square), the cover story across the foot. Wide: the
    cover story on the left, the picture in the middle, the cover lines on the right.
26. **Big Question**: new for Work Tracker 1739, see [Intro infographics](#intro-infographics).
27. **Proposal Cover**: a logo placeholder, the studio's name and a Confidential badge; a
    "Proposal" kicker, the title and a lead beside an accent bar; and labelled details (Prepared
    for, Prepared by, Date, Reference), each a hairline, a label, a bold value and a note. Tall:
    the title block centred above the details set two by two; a page not much taller than wide
    keeps one row (Prepared for and Date). Wide: the title block on the left, the four details
    stacked in a tinted panel on the right.
28. **Foreword**: new for Work Tracker 1739, see [Intro infographics](#intro-infographics).
29. **Programme Cover**: new for Work Tracker 1739, see [Intro infographics](#intro-infographics).
30. **Contents**: rebuilt for Work Tracker 1740, see [Agenda infographics](#agenda-infographics).
31. **Certificate**: removed for Work Tracker 1747, see [Design infographics](#design-infographics).
32. **Coming Soon**: a key image, "This winter", the title huge over two lines, a tagline in
    italics, the release date set large, where to watch and a billing block of
    credits. Tall: the image on top. Square or wide: the image down the left, the words centred on
    the right.
33. **Travel**: "Visit", the destination set huge, a line on it, a big photo with a round "Fly
    from" fare stamp over its corner, three facts (an icon beside a figure and a caption) and a
    foot of where and by when to book. Tall: stacked. Square or wide: the name across the top, the
    photo down the left, the facts stacked down the right.
34. **Meeting Agenda**: new for Work Tracker 1740, see [Agenda infographics](#agenda-infographics).
35. **KPI Scorecard** (was KPI Dashboard): rebuilt for Work Tracker 1744, see [Data infographics](#data-infographics).
36. **Trend Story**: rebuilt for Work Tracker 1744, see [Data infographics](#data-infographics).
37. **Share of the Whole** (was Market Share): rebuilt for Work Tracker 1744, see [Data infographics](#data-infographics).
38. **Levels** (was Staircase): rebuilt for Work Tracker 1745, see [Steps infographics](#steps-infographics).
39. **Project Plan**: rebuilt for Work Tracker 1746, see [Time infographics](#time-infographics).
40. **Decision Flow**: rebuilt for Work Tracker 1745, see [Steps infographics](#steps-infographics).
41. **How-To**: rebuilt for Work Tracker 1745, see [Steps infographics](#steps-infographics).
42. **Versus**: rebuilt for Work Tracker 1748, see [Detail infographics](#detail-infographics).
43. **Pricing Plans** (was Pricing Tiers): rebuilt for Work Tracker 1748, see [Detail infographics](#detail-infographics).
44. **SWOT**: rebuilt for Work Tracker 1748, see [Detail infographics](#detail-infographics).
45. **Priority Matrix** (`effort-impact`): rebuilt for Work Tracker 1747, see [Design infographics](#design-infographics).
46. **Spectrum**: rebuilt for Work Tracker 1747, see [Design infographics](#design-infographics).
47. **Sweet Spot** (`venn`): rebuilt for Work Tracker 1747, see [Design infographics](#design-infographics).
48. **Org Chart**: rebuilt for Work Tracker 1747, see [Design infographics](#design-infographics).
49. **Testimonials**: rebuilt for Work Tracker 1742, see [Highlights infographics](#highlights-infographics).
50. **Meet the Speakers**: removed for Work Tracker 1749, see [Closing infographics](#closing-infographics).
51. **Spotlight**: rebuilt for Work Tracker 1742, see [Highlights infographics](#highlights-infographics).
52. **Our Values**: rebuilt for Work Tracker 1741, see [Content infographics](#content-infographics).
53. **Persona**: rebuilt for Work Tracker 1748, see [Detail infographics](#detail-infographics).
54. **Carousel Cover**: the account's handle and a "1 / 7" slide count, a "Save this for later"
    kicker, a hook stacked over four lines at one size (three lines on a page not much taller than
    wide), a teaser line and "Swipe for all 7" beside an arrow disc at the foot; a
    wide page sets the hook on the left and a large arrow disc with "Swipe" on the right.
55. **Photo Story**: rebuilt for Work Tracker 1743, see [Media infographics](#media-infographics).
56. **Objectives**: new for Work Tracker 1740, see [Agenda infographics](#agenda-infographics).
57. **Anatomy**: removed for Work Tracker 1747, see [Design infographics](#design-infographics).
58. **Glossary**: rebuilt for Work Tracker 1741, see [Content infographics](#content-infographics).
59. **Myths and Facts**: rebuilt for Work Tracker 1741, see [Content infographics](#content-infographics).
60. **Formula Explained**: removed for Work Tracker 1747, see [Design infographics](#design-infographics).
61. **Course Outline**: new for Work Tracker 1740, see [Agenda infographics](#agenda-infographics).
62. **In This Issue**: new for Work Tracker 1740, see [Agenda infographics](#agenda-infographics).
63. **Conference Schedule**: new for Work Tracker 1740, see [Agenda infographics](#agenda-infographics).
64. **Key Ideas**: new for Work Tracker 1741, see [Content infographics](#content-infographics).
65. **Explainer**: new for Work Tracker 1741, see [Content infographics](#content-infographics).
66. **Key Takeaway**: new for Work Tracker 1742, see [Highlights infographics](#highlights-infographics).
67. **Trusted By**: new for Work Tracker 1742, see [Highlights infographics](#highlights-infographics).
68. **Product Shot**: new for Work Tracker 1743, see [Media infographics](#media-infographics).
69. **Photo Gallery**: new for Work Tracker 1743, see [Media infographics](#media-infographics).
70. **Captioned Photo**: new for Work Tracker 1743, see [Media infographics](#media-infographics).
71. **Watch the Video**: new for Work Tracker 1743, see [Media infographics](#media-infographics).
72. **Countdown**: new for Work Tracker 1746, see [Time infographics](#time-infographics).
73. **Key Dates**: new for Work Tracker 1746, see [Time infographics](#time-infographics).
74. **Month Calendar**: new for Work Tracker 1746, see [Time infographics](#time-infographics).
75. **Phases**: new for Work Tracker 1746, see [Time infographics](#time-infographics).
76. **Spec Sheet**: new for Work Tracker 1748, see [Detail infographics](#detail-infographics).
77. **Hub and Spokes** (`hub-spokes`): new for Work Tracker 1747, see [Design infographics](#design-infographics).
78. **Pillars**: new for Work Tracker 1747, see [Design infographics](#design-infographics).
79. **Pyramid**: new for Work Tracker 1747, see [Design infographics](#design-infographics).
80. **In Summary**: new for Work Tracker 1749, see [Closing infographics](#closing-infographics).
81. **Next Steps**: new for Work Tracker 1749, see [Closing infographics](#closing-infographics).
82. **Call to Action**: new for Work Tracker 1749, see [Closing infographics](#closing-infographics).
83. **Thank You**: new for Work Tracker 1749, see [Closing infographics](#closing-infographics).
84. **Get in Touch**: new for Work Tracker 1749, see [Closing infographics](#closing-infographics).
85. **Resources**: new for Work Tracker 1749, see [Closing infographics](#closing-infographics).

- **Categories** (Work Tracker 1728): both catalogues, the infographic layouts here and the slide layouts
  ([Slide layouts](#slide-layouts)), file their layouts under the same eleven categories, each named for the job its
  layouts do, in this order: **Intro** (open a document or a part of it: covers, title pages, dividers), **Agenda**
  (what is coming and in what order), **Content** (say a few points: lists, tips, ideas), **Highlights** (make one
  thing stand out: a quote, an announcement, a statement), **Media** (lead with pictures: posters and photo layouts),
  **Data** (show the numbers: figures, charts and dashboards), **Steps** (how something is done, one step after
  another), **Time** (when things happen: timelines, roadmaps and plans), **Design** (how ideas relate: frameworks
  and diagrams such as a Venn or a matrix), **Detail** (detail to read up close: comparisons, tables and decisions)
  and **Closing** (end well: thanks, next steps, who to contact). The infographic layouts are filed:
  **Intro** (`title`, `section-divider`, `report-cover`, `magazine-cover`, `proposal-cover`, `question-cover`, `foreword`, `programme-cover`, `carousel-cover`); **Agenda** (`agenda`, `contents`, `meeting-agenda`, `objectives`, `course-outline`, `in-this-issue`, `event-schedule`); **Content** (`top-tips`, `questions`, `explain-myths-facts`, `explain-glossary`, `values`, `key-ideas`, `explainer`); **Highlights** (`quote`, `did-you-know`, `testimonials`, `key-takeaway`, `announcement`, `trusted-by`, `employee-spotlight`); **Media** (`poster`, `behind-the-scenes`, `event`, `product-shot`, `photo-gallery`, `captioned-photo`, `video-feature`, `coming-soon`, `travel-poster`); **Data** (`big-number`, `chart-story`, `trend-story`, `ranking`, `market-share`, `pictogram`, `kpi-dashboard`); **Steps** (`process`, `how-to`, `checklist`, `cycle`, `funnel`, `decision-flow`, `staircase`); **Time** (`timeline`, `roadmap`, `project-plan`, `days-to-go`, `key-dates`, `month-calendar`, `phases`); **Design** (`effort-impact`, `venn`, `spectrum`, `org-chart`, `hub-spokes`, `pillars`, `pyramid`); **Detail** (`pricing-tiers`, `feature-matrix`, `versus`, `swot`, `persona`, `spec-sheet`, `pros-cons`); **Closing** (`in-summary`, `next-steps`, `call-to-action`, `thank-you`, `contact`, `resources`, `team`). Every layout carries a **whenToUse** line beside its description: when to reach for it, when not to and what to
  fill in, which an agent reads one category at a time (`list_layouts`) and the AI page draft reads for the one
  category it picked (Work Tracker 1767; [Pages for agents](../024-agents/pages-for-agents.md) "Layouts",
  [Describe a Page](./describe-a-page.md) "AI picks the layout"). Each category's **job** line
  (`LAYOUT_CATEGORIES`) is what both read to pick a category first. A category with no layouts is not offered. Every
  picker browses them in the **layout gallery** (below).
- **Body type** is the page-sized medium and large text sizes, never the small one. Headlines
  are large text scaled to their box (`textScale`), so they read the same on the canvas and in
  every export.
- **Numbers cite a source**: every Data layout ends in a source line at the page's foot, and each chart carries a
  line naming what it shows ([Data infographics](#data-infographics)).
- **Nothing floats in empty space**: Quote sets its words as large as the room above its signature takes; Versus
  spreads its points down to the verdict.
- **Fitted to the page**: a layout is laid out in proportions of the page's content box (the page
  less margins of 7% of its short side), so it fits any size and orientation.
- **A press places the layout straight away**, never asking first, empty page or not: onto a page
  with content it removes every element whose centre is on the page (and arrows pinned to one,
  and in turn arrows riding a removed arrow), then places the layout with **what was written
  there carried into it** (below). It is one change, one undo step, so Undo brings the page's
  content back.
- **Content carries over** (`carryPageContent`): the words, pictures and figures a person put on
  the page move into the new layout's matching places, each taking its new place's position, size
  and look, so changing a page's layout never means retyping it. The same holds on slide pages.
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
    A text that is only a mark, with no letter or digit (Quote Card's huge quote mark), is the layout's
    ornament, not a place for words: it keeps its mark and takes no role, so a carried title never lands
    in it.
  - **Pictures go to pictures**, the largest first into the largest place, taking that place's fit: filling it
    (cropped), or shown whole where the place shows its picture whole (Product Shot's frame, `objectFit: 'contain'`).
  - **The same element carries its data**: a stat row's stats, a chart's figures, a callout's
    title and words, a progress bar's value, a checklist's items, an icon's icon, each into the
    next element of the same kind in reading order. A shape's words go only into a shape that holds words (a
    labelled box), never onto a plain one of the same kind such as a word-less card: a shape with only
    words waits for the next one that holds words, and one with data too leaves its words behind.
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
- **The layout gallery** is how every picker offers a page's layouts (the title bar's Layout popover), one
  category at a time, as the automation builder's Add an Action offers its actions
  (`liveplanner/docs/specs/026-plan/automations.md` "The rule builder"), Work Tracker 1801:
  - Along the top, a **search** ("Search n layouts") and **Surprise Me**.
  - **The categories down the side**, in a list beside the tiles: each category's name and its count, in
    the catalogue's order (an empty category left out), the chosen one marked with a brand wash
    (`aria-current`). Beside the list, **the chosen category's layouts alone**. There is no All: every
    layout is one category away, and the gallery opens on the category the page most likely wants
    (below). Pressing a category shows its layouts from the top.
  - **The category it opens on** follows the page's place among its tab's pages, the first rule that
    matches winning: the tab's **first page opens on Intro**; its **last page** (in a tab of two or more
    pages) **on Closing**; its **second page on Agenda**; **every other page on Content**. So a one-page
    tab opens on Intro, a two-page tab's second page on Closing, and a three-page tab's middle page on
    Agenda. The same rules hold for slide decks and infographics, which share the eleven categories. Nothing
    is remembered: a category the person chose last time does not carry over, and each opening follows the
    rules again. A rule whose category the catalogue holds no layout in falls to Content, then to the first
    category it has.
  - **The search looks in every category at once**: each word typed must appear in a layout's name, its
    description or its category's name. While words are typed the matches show in sections, one per
    category in the catalogue's order, each headed by the category's name and its count of matches, the
    heading held at the top while its layouts scroll past; the side list steps back (dimmed, not pressable)
    until the search is cleared, which brings back the chosen category. Nothing matches: "No layouts match"
    with Clear Search.
  - **The keyboard and a screen reader** move through both: the side list is a navigation landmark named
    "Layout categories", its categories buttons; Up and Down move between them (Home and End to its ends)
    and Enter or Space chooses one; Right moves into the tiles. In the tiles the arrow keys walk the grid,
    Up and Down keeping to the column across a search's sections (a shorter row gives its last tile),
    Left from a row's first tile goes back to the chosen category, and Up from the top row goes to the
    search. Focusing a tile previews it on the page as hovering does.
  - **On a phone** the side list would take the tiles' width, so it becomes a row of category chips
    across the top under the search, one chosen, that scrolls sideways (a mouse wheel scrolls it too, and
    an edge with more chips past it fades out, so none is hidden without a sign), the chosen one in
    view however far along the row it is.
  - The layouts in **large tiles**, as many columns as the gallery's width holds at 156 px each (a
    tall page's at 112 px), never fewer than two: each tile is the layout's preview, its name and,
    where the gallery is wide (the card from 520 px, the popover and the dialog), its one-line
    description. A tile's states (one shared card, `LayoutCard` in `@liveworkspace/workbench`):
    - **Rest**: the preview on a soft surface with a hairline edge and a faint shadow.
    - **Hover** (a mouse or pen; a touch screen never keeps one) and **keyboard focus** alike: the
      tile's backing warms to a faint brand wash, the preview lifts 2 px over a soft shadow that
      fades in under it, its edge takes a thin brand-tinted line (never a solid coloured border), a
      faint brand glow rises from its foot and a **Use** pill slides up at its corner. Keyboard
      focus adds the focus ring round the whole tile, offset from it.
    - **Pressed**: the preview settles back and shrinks a touch, so the press is felt.
    - **Placed**: the layout last placed from this gallery while it stays open (Surprise Me's
      roll, or a press where the gallery stays) keeps a brand backing, a 2 px brand edge and a
      **Placed** badge with a tick at the preview's corner in place of Use, and is scrolled into
      view; it carries `aria-current`. An undo that takes the layout off the page takes the mark
      with it, and a redo brings it back.
    - Under reduced motion nothing moves (no lift, no slide, no press shrink), and the changes
      are instant. The lift, shadow, edge and glow move by transform and opacity alone (the shadow
      is drawn once and faded, never animated), so pointing across the grid stays cheap. Dark mode
      keeps the same states on the dark surface, the wash and glow fainter.
  - Tiles cascade in as a view opens, and draw their preview once they scroll near view (a soft placeholder of
    the page's shape until then), so dozens of layouts open without drawing them all.
  - **Surprise Me** places a random layout from those shown, the chosen category's or the search's
    matches (never the one it last landed on while
    there is another), and its dice tumble. In the Layout popover it keeps the popover open, so
    pressing it again rolls again with the page changing behind it; elsewhere it places and
    closes as a press does. Tracked as `Tab / Changed / PageLayoutSurprise`.
  - A picture a layout leaves for the author shows in its tile as a **sample picture** (a soft
    drawn landscape, the palettes taken in turn), so a picture-led layout reads as one; what lands
    is the ordinary picture placeholder.
- **The Layout button**: an infographic or slide page's title bar always holds a **Layout**
  button (an icon and its name on a desktop, the icon alone on a phone, tooltip **Layout**) before
  its Background button, for an Editor, on any page that is not locked, empty or not. It opens the
  page's layout gallery (a slide page's the slide layouts) in a popover anchored to it (680 px, wide enough for three slide tiles beside the categories,
  headed **Layouts**, the search taking the keyboard); on a phone it opens as a bottom sheet, its
  search and category chips fixed at the top and the tiles alone scrolling below them (one scroll, never the sheet's
  and the gallery's at once), filling the sheet as it is dragged taller.
  Hovering a tile previews it on the page; pressing one places it (over anything there, at once)
  and closes the popover; closing it takes any preview away. Opening it is tracked as
  `UI / Opened / PageLayoutsButton`. These pages' panels hold no Layouts tab: the button is their
  one way in.
- **An empty page offers a layout, quietly**: an empty infographic or slide page (nothing on
  it) shows a small **Use a Layout** invite in its middle, for an Editor: a soft white card (a
  hairline border, a gentle shadow, dark in dark mode) holding a brand tile with the layouts glyph,
  **Use a Layout**, and under it, muted, "Start from a ready-made slide" (a page on an infographic, "Words for a page"). It is held at one screen
  size whatever the zoom, rises in as the page appears (a fade alone under reduced motion), and
  lifts a little on hover. A press opens that page's title-bar **Layout** popover, anchored to the
  button as a press on it would (a bottom sheet on a phone), so there is one gallery and one place
  it lives; it is tracked as `UI / Opened / EmptyPageInvite`. Under it, the same card again for
  someone who may style the tab: **Change Design** (a palette glyph, "Background and art behind your
  slides", or pages, in the tab's kind word), which opens Tab Style on Page Design as a centred modal (a bottom sheet on a phone),
  tracked as `UI / Opened / EmptyPageDesign` (owner, 2026-11-25). The two are an invite, never in the way:
  it steps aside the moment anything is on the page, while a palette tool is armed (tap to drop or
  drag to draw: the page is where it lands), while a layout is previewed on the page, on the first
  page while it still offers its kind, on a locked page, in zen, and when the page is too small on
  screen to hold it (under 240 by 160 px). A press anywhere else on the page is the canvas's, so
  starting blank is never harder. Not on article or flashcard pages, which flow their writing. A
  Participant or Viewer never sees it. (This replaces the earlier rule that an empty page offered
  nothing on itself, after the retired Start From a Layout card of Work Tracker #172: the owner asked
  for a simple invite back, 2026-11-04; the card's size and its search stay retired.)
- **Hover previews the layout on the page, exactly as it lands** (Work Tracker 1502): while a tile is hovered (or
  focused) the canvas draws the page with that layout placed, through the one path a press takes (`layoutPlacedTab`,
  `apps/editor/hooks/editor/page-layout-place.ts`: built for the page, the page's words and pictures carried in,
  coloured from the tab's theme for the page's half, in place of everything on the page), and draws it as it draws
  any element, on the page's own background and design, in the viewer's half, in the tab's font and finish. So the
  preview and the placed page cannot differ: a press on the layout being shown commits the very elements shown. It
  is a preview only (the canvas's local preview, as Tidy Up's hover is): nothing is written and nothing enters the
  history; leaving the tiles (or closing the panel) puts the page back.
- **It swaps in place**: moving from tile to tile redraws the page with the next layout, as Tidy Up's hover does.
  (The earlier crossfade drew a separate picture over the sheet, which hid the page's design and missed the tab's
  theme, so the preview and the placed page differed; exactness won over the fade.)
- **It draws the tile the pointer settles on**: each preview places the layout and redraws the page, so a pointer
  sweeping across the tiles draws nothing until it rests on one for `LAYOUT_PREVIEW_SETTLE_MS` (70 ms, under the
  ~100 ms a hover reads as immediate, over the ~50 ms a sweep spends on a tile); a tile reached by the keyboard is
  drawn on the next frame, with no wait; and at most one preview is drawn a frame. Putting the page back waits a
  frame too, so focus moving tile to tile never flashes the page bare. A press lands what the hover shows at once,
  whatever the popover does as it closes.
- **Tiles are the real layout**: each tile draws the layout as built for this page's size and
  orientation and rendered as it lands, as the viewer sees it: placed in the tab's theme as a
  press places it, drawn in the viewer's half on the page's own background, and on a plain page
  in dark chrome on the dark paper the canvas shows (not an export's white), through the same
  renderer the exports use. Only
  outside the editor (no tab to paint with) is a tile a sketch (text as bars, images shaded,
  icons as dots).

### Intro infographics

The pages that open a document or a part of it (Work Tracker 1739). An infographic is a tall page first (A4, US Letter,
A3, a 4:5 post, a story), so each is built for a tall page and given its own arrangement on a square and on a page
turned landscape. Each does one opening job, led by one thing, with words in the theme's ink, a quieter second ink (the
theme's own at `MUTED_INK`, 82% strength: the least that keeps a coloured ink, such as Olive's green, to the 4.5:1 text
floor on white, on a dark page and on the Soft tint), hairlines doing a job (under a header line, over a row of facts, between listed
parts) and the accent carried by a shape in the theme's Bold colour, never by a word-less bar. Display type is set in
units of the page's short side, held to the top of a box with room for a second line, so a longer title wraps and then
shrinks to fit. The new and rebuilt layouts were picked from three designs each
([design options](https://claude.ai/artifact/48W3ShJiy4s5rEHNo1Hh2Z)); every Intro layout scored 8/10 or more in the real
renderer, light and dark, on the Default scheme and Ocean, on A4 and a square (and checked on a 4:5 post, a story and
A4 landscape).

- **Title Page** (`title`). _Purpose_: the front of a guide, handout or one-page report. _Leads the eye_: the title,
  set huge over up to three lines. _Parts_: a header line (who and the edition) over a hairline; the title; a lead in
  the quieter ink; a picture; a hairline over three labelled facts (Written by, For, Read time). A square or landscape
  page sets the picture beside the words. _When_: the front of a document; not a yearly report (Report Cover).
- **Section Divider** (`section-divider`). _Purpose_: open each part of a longer document so readers see where they
  are. _Leads the eye_: the part's number, set huge (larger on a taller page), then its title. _Parts_: a header line
  (the document, "Part 2 of 4") over a hairline; the number; the title and a quiet line; "In this guide" over every
  part, each its number, name and page, hairlines between, the current one marked by an accent dot and its name in
  bold. A landscape page sets the parts beside the number. _When_: between parts, repeated with the next one marked;
  not the front page (Title Page).
- **Big Question** (`question-cover`). _Purpose_: the front of an explainer that opens on the question it answers.
  _Leads the eye_: the question, set as large as the page allows. _Parts_: an eyebrow (who it is from); the question;
  "Inside" over three parts, each a numbered accent disc, a name in bold and a quiet line, hairlines between; a source
  line. A landscape page sets the parts beside the question. _When_: an explainer or guide that answers one question;
  not a quiz or poll.
- **Foreword** (`foreword`). _Purpose_: a chair's, founder's or editor's note that opens a report. _Leads the eye_:
  the letter's one line, set large. _Parts_: a "Foreword" eyebrow; the line; the letter of two short paragraphs; a
  hairline over the signature (a round photo, the name in bold and the role, quieter). A square or landscape page sets
  the line and signature down the left and the letter beside them. _When_: the opening note of a report or guide; not a
  quote alone (Quote).
- **Programme Cover** (`programme-cover`). _Purpose_: the front of a conference or event programme. _Leads the eye_:
  the event's theme, set huge (as large as the room above the rest allows, so smaller on a US Letter page or a 4:5
  post). _Parts_: the event's name in an accent pill; the theme; a lead; "What's on" over its parts (each its day in
  bold and a line on it, hairlines between); a hairline over the opening keynote (a round photo, the time in tracked
  capitals, the speaker in bold and the talk); a hairline over When, Where and Programme as labelled facts. A
  landscape page keeps the theme, lead and keynote down the left and what is on down the right, the facts across the
  foot. _When_: a programme or event guide; not an invitation (Event).
- **Report Cover**, **Magazine Cover** and **Proposal Cover** (listed above) and **Carousel Cover** (`carousel-cover`)
  stay, re-rated at 8: the report cover's lead now has room for three lines above its picture, and the magazine's
  cover lines keep two on a square. A square page is the largest in pixels for its units, so there the report cover's
  lead, captions and footer and the magazine's cover lines are set in units, as large as an A4 page shows them.

They replace Book Cover, Case Study and Newsletter (`book-cover`, `case-study-cover`, `newsletter-front`), which scored
6 to 7 (small type, and a square page lost the book's artwork and the newsletter's list), and the old Title Page (5)
and Section Divider (4), rebuilt under their ids. An infographic page stores no layout, so a page placed from a removed
one keeps its elements as they are; an agent or a draft asking for one by id is refused (`layout_unknown`) naming the
closest.

### Agenda infographics

The pages that say what is coming (Work Tracker 1740): a day's running order, a report's contents, a meeting's items,
what a session leaves people able to do, a course week by week, a newsletter's issue and a conference's rooms. Each is
built for a tall page (A4, US Letter, A3, a 4:5 post, a story) and given its own arrangement on a square and on a page
turned landscape, in the Intro set's parts (`page-layout-tall-kit.ts`): words in the theme's ink, a quieter second ink,
hairlines doing a job (between rows, over a row of facts), a vertical hairline as the spine a list of times or weeks
hangs on, the accent carried by a shape in the theme's Bold colour and tints by the Soft one. Each marks one thing in the
accent: the keynote, the chapter to start with, the decision, the course's last week. Every tall page holds the same
texts, so words written for an A4 page fit a 4:5 post; a shorter page (US Letter, a 4:5 post) sets the title a step
smaller and its rows closer. The layouts were picked from three designs each
([design options](https://claude.ai/artifact/QxybhuCEKXDtqPJbZGt22m)); each scored 8/10 or more in the real renderer,
light and dark, on the Default scheme and Ocean, on A4, a square and A4 landscape (checked on a 4:5 post, a story and
US Letter).

- **Agenda** (`agenda`). _Purpose_: one day's timed running order: a conference day, a training day, an away day.
  _Leads the eye_: the title, then the time rail, its keynote on a soft panel. _Parts_: a header line (event and day,
  the date) over a hairline; the title set large over two lines; a quiet lead; eight slots down a rail, each its time in
  bold and the session in bold with who and where under it, a dot on the rail for each session (the keynote's larger, in
  the accent, its row on a soft panel), a break one quiet line with no dot; a hairline over three labelled facts (Wifi,
  Help desk, Your ticket). A square drops the facts; a landscape page sets the title, lead and facts down the left and
  the rail down the right. _When_: one track of timed sessions; not rooms side by side (Conference Schedule) or a
  working meeting (Meeting Agenda).
- **Contents** (`contents`). _Purpose_: a report's or guide's chapters, so a reader finds their way and knows where to
  start. _Leads the eye_: the word Contents, set huge. _Parts_: a header line (organisation and report, how many
  chapters and pages); the word; a quiet lead; six chapters, each under a hairline: its number large in the quieter
  ink, its name in bold, a quiet line and its page on the right, the chapter to start with numbered in an accent disc.
  A square sets the lead beside the word; a landscape page sets the word, lead and a picture down the left and the
  chapters down the right. _When_: a report, handbook or guide; not a newsletter (In This Issue).
- **Meeting Agenda** (`meeting-agenda`). _Purpose_: a working meeting's agenda, sent ahead or printed for the room.
  _Leads the eye_: the meeting's purpose, set large as its title. _Parts_: a header line (team, date); the purpose; a
  hairline over When, Where and Chair as labelled facts; "Where the 45 minutes go": one bar of blocks as wide as each
  item's minutes, numbered as the items are, the decision's block solid in the accent and the rest tinted; the items
  under quiet column names (Item, Lead, Needs, Min), each a hairline, its number, the item in bold, the lead's initials
  in a tinted disc and name, what it needs as a pill (Decide solid in the accent, the rest outlined, so only the decision stands out) and
  its minutes; "Before you come" over what to read or bring. A square drops the pre-read; a landscape page sets the
  purpose and facts down the left and the bar, items and pre-read down the right. The bar's blocks are drawn for the
  sample's minutes (5, 5, 20, 10 and 5): resize them for another split. _When_: a meeting with owners and an outcome;
  not an event (Agenda).
- **Objectives** (`objectives`). _Purpose_: what a class, workshop or course will leave people able to do. _Leads the
  eye_: the lead-in ("By the end of this workshop you will be able to"), set large. _Parts_: an eyebrow (what and its
  name); the lead-in; three outcomes, hairlines between, each a tick in an accent disc, the outcome in bold (a verb
  first) and a quiet line on it; a hairline over For, Bring and Length as labelled facts. A landscape page sets the
  lead-in and facts down the left and the outcomes down the right. _When_: the opening of training; not its timings
  (Agenda).
- **Course Outline** (`course-outline`). _Purpose_: a course or programme week by week. _Leads the eye_: the course's
  title, then the weeks on their rail. _Parts_: a header line (who runs it and what kind, when it starts); the title;
  a quiet lead; six weeks down a rail, each a numbered disc (tinted, the last week's in the accent: where the course
  lands), the week's theme in bold and what you make that week, quieter; a hairline over Length, Format and Cost. A
  landscape page sets the title, lead and facts down the left and the rail down the right. _When_: a course,
  onboarding or programme over weeks; not one day (Agenda) or dated milestones (Timeline).
- **In This Issue** (`in-this-issue`). _Purpose_: a newsletter's or magazine's contents, led by its cover story.
  _Leads the eye_: the cover story's picture and headline. _Parts_: a header line (the title and what it is, the issue
  and date); the cover story's picture; its kicker (Cover story and its page), headline set large and a quiet
  standfirst; "Also in this issue" over four stories, each a hairline, its page set large, its section in tracked
  capitals and its headline in bold. A tall page is laid out from the foot up, the picture filling what is left above;
  a square, a 4:5 post or a landscape page sets the cover story down the left and the stories down the right. _When_:
  a newsletter, staff magazine or zine; not a report (Contents).
- **Conference Schedule** (`event-schedule`). _Purpose_: a day of parallel sessions, room by room. _Leads the eye_:
  the title, then the grid of sessions. _Parts_: a header line (event and day, the date); the title; a quiet lead; the
  sessions as a real table an author edits (times down the left in bold, a room to each column under a quiet header
  row, a hairline between rows and no frame, `tableRules: 'rows'`), the main room's column picked out (`highlightColumn`) over a soft panel, as the Agenda's keynote row is, so it reads on a dark page too; a hairline over three labelled facts (Lunch, Workshops, Wifi). A square or landscape page sets the
  lead beside the title. _When_: sessions running at once in several rooms; not one track (Agenda).

They replace the old Agenda (6: six timed items in plain type) and Contents (7: small notes and no place to start),
rebuilt under their ids, and the Workshop flyer (6.5: its tear-off strip unreadable) and Webinar invitation (7: an
invitation, not what is coming), whose ids are gone (`workshop`, `webinar`). An infographic page stores no layout, so a
page placed from a removed one keeps its elements as they are; an agent or a draft asking for one by id is refused
(`layout_unknown`) with the layouts that remain.

### Content infographics

The pages that say a few things well (Work Tracker 1741): advice to act on, the questions people ask, beliefs put
right, words explained, a team's values, the ideas a talk left behind and a change explained in prose. Each is built
for a tall page (A4, US Letter, A3, a 4:5 post, a story) and given its own arrangement on a square and on a page turned
landscape, from the same parts as the Intro and Agenda sets (`page-layout-tall-kit.ts`, imported, never shared with a
slide): words in the theme's ink, a quieter second ink, hairlines between rows, tints from the Soft colour and the
accent from the Bold one, on one thing only (the top tip, the most asked question, the term to learn first; the five
facts that correct the myths). Every tall page holds the same texts, so words written for an A4 page fit a 4:5 post; a
shorter page sets the title and rows a step smaller, and rows shrink together (never one alone) until every line ends
inside its row. A square keeps the job and drops the least needed words (the lead or the facts at the foot). The
layouts were picked from three designs each
([design options](https://claude.ai/artifact/PbhHWiKCp18MRL6gchmzqL)); each scored 8/10 or more in the real renderer,
light and dark, on the Default scheme and Ocean, on A4, a square and A4 landscape (checked on a 4:5 post, a story and
US Letter).

- **Top Tips** (`top-tips`). _Purpose_: advice to act on, a handful of tips in no set order. _Leads the eye_: the
  title, then the top tip on a soft panel. _Parts_: a header line (who and what, "Six tips"); the title over two lines;
  a quiet lead; the top tip on a panel: its number in an accent disc, "If you do one thing" as a kicker, the tip in
  bold and why it matters; five more tips under hairlines, each its number in the quieter ink, the tip in bold and a
  quiet line on why; a hairline over three labelled facts (when, where, what to borrow). A square drops the whys and
  the facts and sets the tips larger; a landscape page sets the title, lead and facts down the left and the tips down
  the right. _When_: tips in any order; not steps that must be followed in turn (Steps) or one tip alone.
- **Questions and Answers** (`questions`). _Purpose_: an FAQ: the questions people really ask, each answered. _Leads
  the eye_: the title, then the most asked question on a soft panel. _Parts_: a header line; the title; a quiet lead;
  the most asked question on a panel under an accent "Most asked" pill, its answer under it; four more questions in
  bold under hairlines, each with its answer quieter; a hairline over where to ask (phone, online, opening hours). A
  square sets the four in a grid two by two and drops the facts; a landscape page sets the title, lead and facts down
  the left. _When_: questions with short answers; not one question set large (Big Question).
- **Myths and Facts** (`explain-myths-facts`). _Purpose_: put common beliefs right. _Leads the eye_: the title, then
  the facts in bold. _Parts_: a header line (who, what kind of leaflet); the title; a quiet lead; two column heads
  ("What people say", "What the research says"); five rows under hairlines, the myth struck through in the quieter ink
  on the left and the fact in bold on the right with an accent tick; the source at the foot. A landscape page sets the
  title and lead down the left, the source at that column's foot, and the rows down the right. _When_: correcting what people believe; not pros
  and cons (Detail) or before and after.
- **Glossary** (`explain-glossary`). _Purpose_: the jargon of one subject in plain words. _Leads the eye_: the title,
  then the term to learn first. _Parts_: a header line ("Eight words to know"); the title; a quiet lead; eight terms A
  to Z under hairlines, each under its letter set large in the quieter ink (a letter shown once for terms that share
  it), the term in bold and its meaning; the term to learn first on a soft panel, its letter in an accent disc and a
  "Start here" kicker. A tall page sets each meaning beside its term in one column; a square or landscape page sets the
  title across the top and the terms in two columns of four, each meaning under its term. _When_: terms a reader will
  meet; not one idea explained (Key Ideas, Explainer).
- **Our Values** (`values`). _Purpose_: a team's values, each made concrete. _Leads the eye_: the title, then the We
  Do column on its soft panel. _Parts_: a header line (the team, who agreed them); the title; a quiet lead; column heads
  ("We do", "We never"); five values under hairlines, each its number and name in bold, what we do on the panel and
  what we never do quieter. A square drops the lead; a landscape page sets the title over the rows. _When_: values,
  principles or a code of conduct; not tips (Top Tips).
- **Key Ideas** (`key-ideas`). _Purpose_: the ideas worth keeping from a talk, a book or a course. _Leads the eye_:
  the title, then three numbers set large. _Parts_: an eyebrow (where the notes are from); the title; a quiet lead;
  three ideas under hairlines, each a number set large in the quieter ink, the idea in bold and a line explaining it;
  "In one line" on a soft panel at the foot with the gist in bold. A square drops the lead; a landscape page sets the
  three ideas side by side. _When_: a few ideas to remember; not advice to act on (Top Tips).
- **Explainer** (`explainer`). _Purpose_: one change or question explained in prose, like a short article. _Leads the
  eye_: the headline, then the pull quote. _Parts_: a header line; the headline (a claim, over two lines); a standfirst;
  a hairline; three paragraphs down the first column and, beside them, a pull quote in bold and "In short" on a soft
  panel with three labelled facts; the source at the foot. A landscape page sets the headline, standfirst and quote
  down the left and the paragraphs and In Short beside them. _When_: a change or a decision explained in sentences;
  not a list of points (Top Tips) or figures (Data).

They replace the old Top Tips (5: five icon lines), Questions and Answers (5: four bold questions in a plain stack),
Myths and Facts (6: dashed cards joined by arrows), Glossary (6.5: letter tiles all the same weight) and Our Values
(6: icon grid with no behaviour), rebuilt under their ids, and the Key Concepts (6: a hub of six small notes), Cheat
Sheet (6: a slide-like grid of keycaps), Fact File (5.5), Lesson Summary (5.5), Idea Board (6: small sticky notes),
Notice (5.5: its rule wrapped badly) and Tip of the Day (7: a social post's job, not a page's), whose ids are gone
(`explain-key-concepts`, `explain-cheat-sheet`, `explain-fact-file`, `explain-lesson-summary`, `idea-board`, `notice`,
`tip-of-the-day`). An infographic page stores no layout, so a page placed from a removed one keeps its elements as they
are; an agent or a draft asking for one by id is refused (`layout_unknown`) with the layouts that remain.

### Highlights infographics

The pages that make one thing stand out (Work Tracker 1742): someone's words, a surprising figure, customers' words, the
takeaway from a review, news, who backs you and a colleague worth thanking. Each is built for a tall page (A4, US
Letter, A3, a 4:5 post, a story) and given its own arrangement on a square and on a page turned landscape, from the same
parts as the Intro, Agenda and Content sets (`page-layout-tall-kit.ts` and the Content set's stacking parts, imported,
never shared with a slide): words in the theme's ink, a quieter second ink, hairlines doing a job, tints from the Soft
colour and the accent from the Bold one, on one shape only (a quote disc or a pill naming what the page is). The one
thing is set as large as the page allows: a figure as large as one line of it fits the width (`figureTextScale`), a
quote, statement or headline at the largest size at which everything under it still ends above the parts held to the
page's foot, so a longer one written in is set smaller rather than pushed off the page. Every tall page holds the same
texts, so words written for an A4 page fit a 4:5 post; a square keeps the job and drops the least needed words (a lead,
the facts at the foot). A quote mark fills its accent disc, centred on it by eye: a text of its own over the disc, since
a shape's own label stops at 48 px (`quoteMarkDisc`, shared with the Quote slide). The header line's right-hand fact is
as wide as its words, so the left one takes the rest of the line and holds one line beside a year. The layouts were
picked from three designs each ([design options](https://claude.ai/artifact/GzeeXq8oBj7tQAfdb7X19N)); each scored 8/10
or more in the real renderer, light and dark, on the Default scheme and Ocean, on A4, a square and A4 landscape (checked
on a 4:5 post, a story and US Letter).

- **Quote** (`quote`). _Purpose_: someone's words carry the message: a volunteer, a founder, a patient. _Leads the eye_:
  the words, set huge over up to five lines. _Parts_: a header line (who and the occasion, when); a quote mark in an
  accent disc; the quote in bold; a quiet lead on why it matters; a hairline over the signature (a round photo, the name
  in bold, the role quieter); a hairline over three labelled facts. A square drops the facts, its quote centred in the
  room over the lead; a landscape page sets the disc and quote down the left and the lead, signature and facts down the
  right. _When_: one person's words; not customers' reviews (Testimonials) or a quote beside a large photo (Media).
- **Did You Know?** (`did-you-know`). _Purpose_: one surprising figure that makes people stop and think. _Leads the
  eye_: the figure, set as wide as the page. _Parts_: a header line; an accent "Did you know?" pill; the figure; what it
  means in bold, straight under it; a quiet lead on what to do about it; "Around your home" (a kicker) over three rows
  under hairlines, each a thing in bold and its figure quieter, set right; the source at the foot. A square drops the
  lead; a landscape page sets the pill, figure, fact and lead down the left, the source at its foot, and the rows down
  the right. _When_: one fact to remember; not several figures of equal weight (Data) or a headline KPI with how it
  moved (Big Number).
- **Testimonials** (`testimonials`). _Purpose_: social proof in customers' own words. _Leads the eye_: the title, then
  the strongest quote on a soft panel. _Parts_: a header line; the title; a quiet lead (how many reviewed); the lead
  quote on a panel: a quote mark in an accent disc, the words in bold, a round photo, the name in bold and who they are
  quieter; two shorter quotes under hairlines, each its words, the name in bold and who they are; a hairline over three
  labelled facts (the rating, an inspection, how to visit). A square drops the lead and the facts and sets the two
  quotes side by side, sharing the room left above and below them; a landscape page sets the title, lead and facts down
  the left. _When_: customers' words; not one person's quote (Quote) or numbers and names (Trusted By).
- **Key Takeaway** (`key-takeaway`). _Purpose_: the one thing to remember from a report or a review, and what follows
  from it. _Leads the eye_: the statement, set huge. _Parts_: a header line; an accent "Key takeaway" pill; the
  statement in bold; "So what" (a kicker) over the consequence in bold; at the foot, "The evidence" over a hairline and
  three figures, each in bold over a quiet line saying what it counts; the source. A square drops the So what kicker,
  keeping the consequence; a landscape page sets the pill, statement and so what down the left and the evidence down the
  right, a figure to a row. _When_: a finding with its evidence; not a list of points (Content) or one figure alone (Did
  You Know?).
- **Announcement** (`announcement`). _Purpose_: news, said once and loud: an opening, a launch, a change. _Leads the
  eye_: the news, set huge over up to two lines. _Parts_: a header line; an accent "New" pill; the news; a quiet lead
  (from when, and why); "What's new" on a soft panel, three things under hairlines, each its name in bold and a line on
  it, quieter; a hairline over three labelled facts (from, where, cost). A square drops the lead and the line under each
  thing; a landscape page sets the pill, news and lead down the left, the panel down the right and the facts across the
  foot. _When_: something new people should know about; not an invitation to an event (Event) or a poster (Media).
- **Trusted By** (`trusted-by`). _Purpose_: social proof by numbers and names: how many use it, how they rate it and
  who. _Leads the eye_: the count, set as wide as the page. _Parts_: a header line; a "Trusted by" kicker; the count;
  what they do with it, in bold; the rating in an accent pill beside how many rated it, quieter; "Among them" over six
  customers' names as quiet bold wordmarks, two columns of three under hairlines (names are words, so an agent writes
  them); a hairline over three labelled facts. A square drops the facts and sets the names three across; a landscape
  page sets the count, what, rating down the left and the names and facts down the right. _When_: who backs you, by name
  and number; not their words (Testimonials).
- **Spotlight** (`employee-spotlight`). _Purpose_: thank one person: a colleague of the month, a volunteer, a team
  member. _Leads the eye_: their photo and name, set large. _Parts_: a header line; an accent pill naming the honour
  ("Colleague of the month"); a round photo beside the name in bold and the role quieter; why they are in the spotlight,
  quoted in bold; who nominated them, quieter; "Three things about Joy" over three rows under hairlines, each a quiet
  label and its answer in bold. A square drops who nominated them; a landscape page sets the pill and photo down the
  left, the name and role at its foot, and the rest down the right. _When_: recognising one person; not a team (Team) or
  a new joiner's facts alone.

They replace the old Quote (5: a small quote floating mid-page), Did You Know? (5: an icon leading, the fact a
sentence), Testimonials (6: three equal cards), Announcement (6: a placeholder picture leading) and Spotlight (6.5:
three equal interview answers, nothing saying why), rebuilt under their ids, and Save the Date (6), Motivational (7: a
poster's job), Shout-outs (6: four notes competing), Milestone (6), Countdown (6.5), Product Spotlight (6.5) and Welcome
Aboard (6) (social posts' jobs), whose ids are gone (`save-the-date`, `motivational`, `shout-outs`, `milestone`,
`countdown`, `product-spotlight`, `welcome`). An infographic page stores no layout, so a page placed from a removed one
keeps its elements as they are; an agent or a draft asking for one by id is refused (`layout_unknown`) with the layouts
that remain.

### Media infographics

The pages a picture or a video leads (Work Tracker 1743): a poster, a story told in photos, an invitation, a product, a
gallery, a photo explained and a video. Each is built for a tall page (A4, US Letter, A3, a 4:5 post, a story) and given
its own arrangement on a square and on a page turned landscape, from the same parts as the Intro, Agenda, Content and
Highlights sets (`page-layout-tall-kit.ts` and the Content set's stacking parts, imported, never shared with a slide or
with the Media slides' posters): words in the theme's ink, a quieter second ink, hairlines doing a job, tints from the
Soft colour and the accent from the Bold one. The picture is the largest thing on the page, an image frame the author
fills (the gallery tile draws its sample landscapes in it); the words are sized to their lines, laid out from the foot
up, and the picture takes the room that is left, so a longer title written in takes room from the picture rather than
running off the page. Words set over a picture carry their own near-white ink (`#fbfcfd`) on a dark scrim of their own,
so they read on any photo in any theme, light or dark, and the frame's empty face (No image yet and Select Image) sits
in the part of the frame the words leave clear. Every tall page holds the same texts; a square keeps the job and drops
the least needed words. The new and rebuilt layouts were picked from three designs each
([design options](https://claude.ai/artifact/XYT1HX223wbNLWu3E2dU41)); each scored 8/10 or more in the real renderer,
light and dark, on the Default scheme and Ocean, on A4, a square and A4 landscape (checked on a 4:5 post, a story and
US Letter).

Two parts are new to the kit (`page-layouts-set-media.ts`): a **marker**, a numbered disc in the accent with a
near-white ring, set on a picture to point at a part of it and keyed to a numbered list beside it; and a **play
button**, an accent disc holding a near-white triangle, set in the middle of a video's still.

- **Poster** (`poster`). _Purpose_: one photo carries the page, read across a room: a campaign, a cause, a season.
  _Leads the eye_: the photo, to the page's edges, then the headline. _Parts_: the picture to every edge of the page; a
  dark scrim card across its foot, inside the page's margins (so the page's Tidy leaves it where it is), holding a
  kicker (who), the headline set huge over up to two lines, a line under it and, over a faint rule, the web address
  and a hashtag. A square sets the headline a step smaller and drops the line; a landscape page sets the card down the
  left third, the margins' full height, and drops the hashtag, which the narrow column has no room beside the address
  for. _When_: one picture and one message; not
  an event with a date and place (Event) or a picture explained (Captioned Photo).
- **Photo Story** (`behind-the-scenes`). _Purpose_: what happened, in photos, in order: how something is made, a day,
  a build. _Leads the eye_: the opening photo, then the numbered steps. _Parts_: a header line (who, how many steps);
  the title; a quiet lead; the first step's photo large, its number and name on a scrim chip; three more steps in a
  row, each a photo, its number in a tinted pill (the last one's in the accent: where the story ends), its name in bold
  and a quiet line. A square drops the lead and each step's line; a landscape page sets the header, title, lead and
  first photo down the left and the three steps down the right, a photo beside each. _When_: steps shown in photos; not
  steps without pictures (Steps) or photos of equal standing (Photo Gallery).
- **Event** (`event`). _Purpose_: an invitation to one event. _Leads the eye_: the picture, then the date, set in an
  accent tile. _Parts_: the picture across the top; a date tile in the accent (day, date, month) beside a "You're
  invited" kicker and the title; a quiet lead; a hairline over When, Where and Tickets as labelled facts; how to reply,
  in bold, at the foot. A square and a landscape page set the picture down the left half and the words down the
  right, the facts stacked and held to the foot over the reply. _When_: one event people should come to; not a programme of sessions (Agenda) or news
  (Announcement).
- **Product Shot** (`product-shot`, new). _Purpose_: one product sold by its picture: a launch, a shop window, a
  catalogue page. _Leads the eye_: the product's photo. _Parts_: a header line (the shop and the range, "New in"); the
  product's photo in a frame shaped to a product photo (about square, between 3:4 and 4:3), filling it (`cover`): a
  normal photo fills the frame edge to edge with no white bands (the canvas draws white under any picture that is not
  a cut-out, so `contain` would band it), and a cut-out (Remove Background) shows on the page's own surface; the
  product's name set large beside its price in an accent pill; a quiet line on it; a hairline over three labelled
  specs; where to buy, in bold, at the foot. A square sets the photo square at the top left with the name, price and
  line beside it, and the specs across the page under them; a landscape page sets the photo down the left and the
  words down the right, the specs and where to buy held to the foot, the line dropped where it would meet the specs.
  _When_: one thing for sale; not a sale across a shop or several products.
- **Photo Gallery** (`photo-gallery`, new). _Purpose_: a set of photos of equal standing with one picked: competition
  winners, a portfolio, a year in pictures. _Leads the eye_: the picked photo, larger, with an accent pill on it.
  _Parts_: a header line; the title; the picked photo across the page with its pill ("Overall winner"), its title in
  bold and who took it, quieter; three more photos in a row, each its category on a scrim chip at its corner, its title
  in bold and who took it under it. A square and a landscape page set the title and picked photo down the left and the
  three down the right, each photo beside its category (a kicker), title and who took it. _When_: several photos that each matter; not photos in order
  (Photo Story) or one photo explained (Captioned Photo).
- **Captioned Photo** (`captioned-photo`, new). _Purpose_: one photo explained up close, as a magazine or a museum
  label would. _Leads the eye_: the photo, its numbered markers keyed to the words. _Parts_: a header line; the photo
  large with three markers on it; the credit under it, quieter; the title; a caption; "What you are looking at" over
  three rows under hairlines, each its marker's number in an accent disc, the part in bold and a quiet line. The markers
  are ordinary shapes: the author moves each onto the part it names. A square and a landscape page set the photo down
  the left and the words down the right, the key held to the foot; a square drops the caption and spreads the key's
  rows over the room it leaves, so no gap opens under the title. _When_: a photo with parts worth naming; not a poster read from across a room
  (Poster).
- **Watch the Video** (`video-feature`, new). _Purpose_: send people to a video: a how-to, a recorded talk, a film.
  _Leads the eye_: the still with a play button in the accent, then the chapters. _Parts_: a header line (who, how
  long); the still at 16:9 with the play button in its middle; the title; a quiet lead; "In this video" over four
  chapters under hairlines, each its time in bold and what happens; a hairline over where to watch, in bold. A square
  sets the still across the top and, under it, the title and where to watch on the left and the chapters on the right,
  dropping the lead; a landscape page sets the still, title and lead down the left and the chapters and where to watch
  down the right. _When_: a video to watch; not a still photo (Poster) or a talk's agenda (Agenda).
- **Travel** (`travel-poster`) and **Coming Soon** (`coming-soon`) (listed above) stay, re-rated at 8. Coming Soon
  sets its title as one block, its two lines at one size and tight together; Travel holds its empty picture's face
  (No image yet, Select Image) above its fare stamp.

They replace the old Poster (6: a framed placeholder and a small footer), Behind the Scenes (7: a mosaic with nothing
leading and its handle line wrapping) and Event (6: icon rows under a placeholder), rebuilt under their ids, and Gig
Poster (7.5: its stub row small and its photo a sliver on a square), Exhibition (7: "and" in a disc), We're Hiring (6:
not a picture's job), Big Sale (6.5: small type on a square) and Giveaway (6: its lead overlapping the photo on a square;
a social post's job), whose ids are gone (`gig-poster`, `exhibition`, `hiring`, `big-sale`, `giveaway`). An infographic
page stores no layout, so a page placed from a removed one keeps its elements as they are; an agent or a draft asking
for one by id is refused (`layout_unknown`) with the layouts that remain.

### Data infographics

The pages that show numbers (Work Tracker 1744): one headline figure, a chart that proves one point, a trend against a
benchmark, a league table, the parts of a whole, a share of people and a monthly scorecard. Each is built for a tall page
(A4, US Letter, A3, a 4:5 post, a story) and given its own arrangement on a square and on a page turned landscape, from
the same parts as the Intro to Highlights sets (`page-layout-tall-kit.ts`, the Content set's stacking parts and the
Highlights figure, imported, never shared with a slide). Every chart is a real chart element an author edits (a bar,
line or pie chart with its data), never a picture of one: the mark that matters takes the theme's colour and the context
a slate (`chartHighlight`, `CHART_CONTEXT` in `layout-chart-kit.ts`, the helpers the Data slides use too). The accent,
from the Bold colour, is on one shape only (a pill naming the page or the move, or a status), except Pictogram, whose
people in the share are the accent. Figures are set as large as one line of them fits their width (`figureTextScale`),
never broken inside a number. Every page ends in its source at the foot. Every tall page holds the same texts, so words
written for an A4 page fit a 4:5 post; a square keeps the job and drops the least needed words (a lead, the facts, the
notes under moments). The layouts were picked from three designs each
([design options](https://claude.ai/artifact/EXYspjm2RoNA8Bi5SBe1nU)); each scored 8/10 or more in the real renderer,
light and dark, on the Default scheme and Ocean, on A4, a square and A4 landscape (checked on a 4:5 post, a story and US
Letter).

- **Big Number** (`big-number`). _Purpose_: one headline KPI and how its year went. _Leads the eye_: the figure, set as
  wide as the page. _Parts_: a header line (who and the report, the year); a kicker naming the measure; the figure; what
  it counts in bold, with room for three lines; the move in an accent pill ("▲ 34% on last year"); what the chart shows,
  quieter, over an area chart of the twelve months; a hairline over three labelled facts; the source. A square sets the
  pill level with the kicker and drops the facts; a landscape page sets the kicker, figure, what, pill and facts down the
  left and the chart down the right. _When_: one KPI and its trend; not a fun fact (Did You Know?) or four measures (KPI
  Scorecard).
- **Chart Story** (`chart-story`). _Purpose_: one chart that proves one point. _Leads the eye_: the headline, then the
  key column in the theme's colour among slate ones. _Parts_: a header line; an accent pill naming the story; the
  headline in bold; a quiet lead saying what the chart shows; a column chart with its values, the key column
  highlighted; a hairline over the sum: a figure in bold ("2.2×") beside what it means; the source. A square drops the
  lead; a landscape page sets the pill, headline, lead and sum down the left and the chart down the right. _When_: one
  chart and its point; not a trend against a benchmark (Trend Story) or a ranking (Ranking).
- **Trend Story** (`trend-story`). _Purpose_: a measure against last year or a plan, and what moved it. _Leads the
  eye_: the headline and the change, set large at the right. _Parts_: a header line; the headline in bold; a quiet lead;
  a tag ("Since January") over the change; a line chart of this year in the theme's colour against last year in slate,
  its axis read from the data, its key under it; "What moved it" over three moments under hairlines, each a month, a name
  in bold and a note, quieter; the source. A square sets the chart beside the moments, each without its note; a
  landscape page sets the headline, lead and change down the left and the chart and moments down the right. _When_: a
  trend against a benchmark; not one series (Chart Story).
- **Ranking** (`ranking`). _Purpose_: up to eight things ranked on one measure, and who leads. _Leads the eye_: the
  headline naming the leader, then the leader's bar in the theme's colour. _Parts_: a header line; an accent "League
  table" pill; the headline in bold; a quiet lead on why the leader leads; a kicker naming the measure over a bar chart
  of the eight, largest first, its values at the bars' ends; a hairline over three labelled facts (the average, the goal,
  the best mover); the source. A square drops the lead and the facts; a landscape page sets the pill, headline, lead and
  facts down the left and the chart down the right. _When_: a league table on one measure; not a trend over time (Trend
  Story).
- **Share of the Whole** (`market-share`). _Purpose_: up to five parts of one whole, and how each moved. _Leads the
  eye_: the doughnut, the leading share in the theme's colour and its figure in the hole. _Parts_: a header line; an
  accent pill naming the leader ("Best seller"); the headline in bold; a quiet lead; a doughnut with its key at its
  right, the leader's share and its name in the hole; a table of each part, its share and its change on last year (signed,
  in the page's ink so it reads on a light page and a dark one, the leader's row bold); the source. A square sets the
  doughnut, its key under it so the ring takes its column's width, and the table side by side straight under the
  headline, and drops the lead; a landscape page sets the doughnut down the left and the headline, table and source down the right. _When_: a
  whole in up to five parts; not more parts (Ranking).
- **Pictogram** (`pictogram`). _Purpose_: a share of people made human: "7 in 10". _Leads the eye_: the ratio, set as
  wide as the page, then ten people, the share of them in the accent. _Parts_: a header line; a kicker naming the
  measure; the ratio; what it counts in bold; ten people (each a head and a body), two rows of five; "By year group"
  over three rows under hairlines, each a group in bold, a progress bar and its share; the source. A square sets the ten
  people in one row; a landscape page sets the ratio and what down the left and the people and groups down the right.
  _When_: a share of people; not a money or count KPI (Big Number).
- **KPI Scorecard** (`kpi-dashboard`). _Purpose_: a monthly check of four measures against their targets. _Leads the
  eye_: the headline saying how many are on track, then the one Behind status in the accent. _Parts_: a header line; the
  headline in bold; a quiet lead (what against what); column heads (Measure, Now, Last six months); four rows under
  hairlines, each the measure in bold, its target quieter, its status in a pill (On track tinted, Behind in the accent),
  the figure in bold, its move (its ▲ or ▼ in the page's ink, so it reads on a dark page too) and a sparkline of six months read over its own range; the source.
  A square drops the lead; a landscape page sets each status in a column of its own at the right. _When_: four measures
  with targets; not one KPI (Big Number).

They replace the old Big Number (4: a figure, a paragraph and a progress bar with nothing proving it), Chart Story (5:
a chart, a ring and three takeaways competing), Pictogram (6: icons that did not read on dark), Ranking (6: numbered
rows of equal weight), KPI Dashboard (6.5: four equal cards), Trend Story (6.5: its moments over the chart) and Market
Share (6.5: a small doughnut beside a callout), rebuilt under their ids, and Key Stats (4.5: six equal figures), Facts
Grid (5.5: six icon cards, the slide's job), Survey Results (5.5: a pie beside three figures saying the same), Progress
Report (5.5: four bars without targets, a scorecard's job) and Stat Mosaic (6.5: six tiles of mixed kinds, no one
thing), whose ids are gone (`key-stats`, `facts-grid`, `survey-results`, `progress-report`, `stat-mosaic`). An
infographic page stores no layout, so a page placed from a removed one keeps its elements as they are; an agent or a
draft asking for one by id is refused (`layout_unknown`) with the layouts that remain.

### Steps infographics

The pages that show how something is done (Work Tracker 1745): what happens after you apply, instructions to follow
with your hands, a list to tick off, a loop that repeats, where people drop out, a choice made by yes or no, and a
ladder of growing skill. Each is built for a tall page (A4, US Letter, A3, a 4:5 post, a story) and given its own
arrangement on a square and on a page turned landscape, from the same parts as the Intro, Agenda, Content and
Highlights sets (`page-layout-tall-kit.ts` and the Content set's stacking parts, imported, never shared with a slide):
a header line, the title and a quiet lead, words in the theme's ink, a quieter second ink, hairlines doing a job (a
process's rail, between a checklist's items, over the facts at the foot), tints from the Soft colour and the accent
from the Bold one on one thing only: the step that ends the process, the tip, the item most often forgotten, where
the loop starts, the biggest drop, the answer the flow leads to and the level to aim for. Connectors are the canvas's
pinned arrows, so they follow the cards they join when an author moves one. Rows share their room and shrink together
(`fitRows`) until every line ends inside its row, so longer words written in are set smaller rather than spilling.
Each title's and lead's box holds two lines at least, so a longer one written in keeps its type. Every tall page holds the same texts, so words written for an A4 page fit a 4:5 post; a square keeps the job and drops
the least needed words (a lead or the facts at the foot), its parts spread to fill the room they leave. Every part sits inside the page's margins. The layouts were
picked from three designs each ([design options](https://claude.ai/artifact/ECwwL6nsLpXjMZAvA6wA2F)); each scored 8/10
or more in the real renderer, light and dark, on the Default scheme and Ocean, on A4, a square and A4 landscape
(checked on a 4:5 post, a story and US Letter).

- **Process** (`process`). _Purpose_: what happens, in order, and how long each part takes: an application, an
  onboarding, a complaint. _Leads the eye_: the title, then the numbered steps down their rail. _Parts_: a header line
  (who and what, the kind of case); the title over two lines; a quiet lead; five steps down an upright hairline, each a
  numbered disc on the rail (tinted, the last one, where the process ends, in the accent), its name in bold (room for two
  lines, so a longer name keeps the others' type), a quiet line on it and how long it takes in bold, set right in a column as wide as the longest time; a hairline over three
  labelled facts (the fee, how long in all, who to ask). A square drops the facts, so the steps keep their room; a landscape page sets
  the title, lead and facts down the left and the rail down the right. _When_: steps that happen in a set order, each
  with a time; not instructions with pictures (How-To) or a loop (Cycle).
- **How-To** (`how-to`). _Purpose_: instructions to follow with your hands: a recipe, a repair, a craft. _Leads the
  eye_: the title, then the six step photos. _Parts_: a header line; the title; a quiet lead; a hairline over what it
  takes as three labelled facts (time, what it makes, skill); six steps three across, each a photo frame (between 6:5
  and 17:10, so a normal photo fills it, nothing set over it), its number in the quieter ink beside the step's name in
  bold and a quiet line; a tip on a soft panel at the foot, an accent "Tip" pill beside it. A square and a landscape
  page set the title, lead and tip (its pill over the words) down the left and the facts and the steps three by two
  down the right. _When_: a short task done by hand, best shown; not a process an organisation runs (Process) or tips in no
  order (Top Tips).
- **Checklist** (`checklist`). _Purpose_: things to tick off, grouped by when: a move, a launch, a trip. _Leads the
  eye_: the title, then the boxes to tick. _Parts_: a header line ("Print and tick"); the title; a quiet lead; three
  groups, each a kicker naming when (Two weeks before, The day before, On the day) over three items under hairlines,
  each an empty box to tick (a rounded square outlined by a hairline), the item in bold (its column as wide as the
  longest item) and a quiet line on it beside it, the item most often forgotten marked by an accent "Most forgotten"
  pill at its row's end; a hairline over three labelled facts. A square and a landscape page set the title and lead
  across the top and the three groups side by side, each item's line under it and the pill under the marked item's
  line, its row (and the rows level with it) taller to hold it; both drop the facts. _When_: a list people print and tick, grouped by when; not progress against goals (Data) or advice (Top Tips).
- **Cycle** (`cycle`). _Purpose_: a loop that repeats, the end feeding the start: a sprint, a growing season, a review
  cycle. _Leads the eye_: the ring, with how long one turn takes set large in its middle. _Parts_: a header line; the
  title; a quiet lead; a ring (a hairline circle) with four numbered discs on it, clockwise from the top, the first (where
  the loop starts) in the accent and the rest tinted, and in its middle the turn's length in bold over a quiet "then
  round again"; a key of the four stages two by two under it, each under a hairline: its number and name in bold, when
  it happens and a quiet line; a hairline over three labelled facts. A square sets the title and lead across the top,
  the ring on the left and the key down the right, and drops the facts; a landscape page sets the title, lead and ring
  down the left and the key down the right, the facts at its foot. _When_: stages that repeat; not a process
  with an end (Process).
- **Funnel** (`funnel`). _Purpose_: how many stay at each stage and where they leave: visitors to buyers, applicants to
  hires. _Leads the eye_: the bands narrowing down the page. _Parts_: a header line (who, the period); the title; a
  quiet lead saying the outcome in words; four bands centred on the page, each narrower than the last and tinted, each
  its stage's name in bold and its count in bold, set right; between the bands, the share that goes on, quieter, and at
  the biggest drop an accent pill naming it (each gap at least the pill and a clear margin either side); a hairline over three labelled facts. A square drops the facts, so its
  bands keep their height; a landscape page sets the title, lead and facts down the left and the bands down the right. The bands' widths
  are drawn for the sample (each 14% of the full width narrower than the last): they show order, not scale. _When_: counts that fall stage by
  stage; not figures that rise and fall (Data).
- **Decision Flow** (`decision-flow`). _Purpose_: yes or no questions that lead someone to the right answer: can it be
  recycled, which form to fill in, who to call. _Leads the eye_: the first question, then the path down to the answer.
  _Parts_: a header line; the title (the question the page answers); a quiet lead; three numbered questions in bold on
  outlined cards down the left (each room for three lines, the question in its middle, so a long question keeps close to the others' type), joined by arrows labelled Yes; from each, an arrow labelled No to its own outcome on a
  soft panel on the right; the answer the flow leads to on a card in the accent, its name in bold and a line in near
  white (room for a line fewer than a question); a hairline over three labelled facts. A square drops the lead and the facts, so the questions keep their type;
  a landscape page sets the title, lead and facts down the left and the flow down the right. _When_: a choice made by a few yes or no
  questions; not options weighed side by side (Detail).
- **Levels** (`staircase`). _Purpose_: a ladder of growing skill or maturity, so readers find where they are and what
  is next. _Leads the eye_: the treads climbing up and to the right. _Parts_: a header line; the title; a quiet lead;
  five tinted treads, the first at the foot across the page and each above it shorter and further right, so they
  climb; each its level's number set large in the quieter ink, its name in bold and what it means, quieter; the level to
  aim for marked by an accent pill in its tread; a hairline over three labelled facts. A square drops the lead, so the
  treads keep their room; a landscape page sets the title, lead and facts down the left and the treads down the right. _When_: levels people move
  up through; not steps in order (Process) or a timeline (Time).

They replace the old Process (5.5: small notes beside plain discs), How-To (7.5: the older heading, small notes and a
number set over each photo), Checklist (5: rows of small words and a progress bar), Cycle (4: four discs lost in the
page), Funnel (6: boxes with their words inside and a number column), Decision Flow (7: questions squeezed beside small
diamonds) and Staircase (6: thin columns of small words), rebuilt under their ids, and Customer Journey (6: five lanes
of small words and emoji) and How It Works (6.5: small hotspot notes, a figure that is Data's job), whose ids are gone
(`customer-journey`, `explain-how-it-works`). An infographic page stores no layout, so a page placed from a removed one
keeps its elements as they are; an agent or a draft asking for one by id is refused (`layout_unknown`) with the layouts
that remain.

### Time infographics

The pages that show when things happen (Work Tracker 1746): a history, a plan with no dates, a project week by week, a
countdown to one date, dates for a diary, a month of events and a project's big stages. Each does one of those jobs,
led by one thing, built for a tall page (A4, US Letter, A3, a 4:5 post, a story) and given its own arrangement on a
square and on a page turned landscape, from the same parts as the other infographic sets (`page-layout-tall-kit.ts`
and the Content set's stacking parts, imported, never shared with a slide builder or the Time slides): words in the
theme's ink, a quieter second ink, hairlines doing a job, tints from the Soft colour and the accent from the Bold one.
Every date, span and figure is something an author edits: dates are text, a span is a progress bar they drag or
stretch, and how far a workstream has got is the bar's own figure. The words are sized to their lines (`block`), and
each layout sets its type as large as its rows allow and spreads its rows over the room that is left, so no band of
empty page opens on a square or a landscape page. Today's marker and We Are Here are the slate marker of the Time slides'
kit, which reads on a light page and a dark one alike; a milestone is the kit's diamond. Words over the solid accent
are near white (`#fffffe`). Picked from three designs each ([design options](https://claude.ai/artifact/XtUcDcziUqwLVVheWw2GiR)); each
scored 8/10 or more in the real renderer, light and dark, on the Default scheme and Ocean, on A4, a square and A4
landscape.

One part is new to the tall kit: the **date tile** (`dateTile`), a rounded tile holding a short line over a date set
large over its month, solid in the accent with near-white words, or tinted in the Soft colour in the theme's ink.
Event (Media) and Key Dates set their dates in it.

- **Timeline** (`timeline`). _Purpose_: a history: what happened when, up to now, for an anniversary, an about page or
  a track record. _Leads the eye_: the years down a rail, set large, the latest in full ink on an accent disc. _Parts_:
  a header line (who, the span of years); the title and a quiet lead; six milestones down an upright rail of hairline
  segments between outlined rings, each its year in bold display type (quieter, the latest in full ink), its name in
  bold and a quiet line. A square drops the lead so the rail keeps its size; a landscape page sets the title, lead and, over a
  hairline at the foot, one figure that sums the story up down the left, and the rail down the right. _When_: a
  history ending now; not plans (Roadmap, Phases) or photos in order (Photo Story).
- **Roadmap** (`roadmap`). _Purpose_: a plan in horizons with no fixed dates: what is being built now, next and later.
  _Leads the eye_: the Now horizon on a soft panel, its pill solid in the accent. _Parts_: a header line; the title
  (the order of the plan in words) and a quiet lead; Now on a soft panel (an accent pill, when it means, three items
  in bold with a quiet line each, over hairlines), Next (a tinted pill, items and lines) and Later (an outlined pill,
  items only, in the quieter ink), so certainty fades down the page. A 4:5 post and a landscape page set the three
  horizons as columns side by side, Now on its panel to the foot; a square drops the lead and sets Now on its panel
  beside Next, with Later across the foot, its pill and when on the left and its items in a row. _When_: a plan whose later parts are not dated; dated work week by
  week is a Project Plan, big dated stages Phases.
- **Project Plan** (`project-plan`). _Purpose_: one project week by week: who owns each part, how far it has got,
  today, the big date and what is late. _Leads the eye_: the workstreams' bars across the weeks, the late one flagged
  in an accent pill. _Parts_: a header line; the title (where the plan stands) and a quiet lead; six weeks across,
  each its date in quiet bold over an upright hairline; five workstreams between hairlines, each its name in bold over
  its owner (quieter) and a progress bar spanning its weeks, filled to how far it has got with no percentage (the
  Tinted preset's track, which the renderer holds off the page in every theme's light and dark halves: see
  [Progress](../009-elements/progress.md)); an accent pill after the late one's bar; an opening row with an accent diamond on its date;
  today's slate line through the rows and its pill under them; a hairline over three labelled facts. A square drops
  the lead and the facts so the chart keeps its rows; a landscape page drops the lead and sets the facts stacked down
  the right of the chart. _When_: one project's weeks with owners and progress; quarters across teams or a plan with no dates is a
  Roadmap.
- **Countdown** (`days-to-go`, new). _Purpose_: how long is left until one date, and what must happen first. _Leads the
  eye_: the number of days, set as large as the room and the page's width allow. _Parts_: a header line; the days in
  display type; what they count down to in bold; the date and place, quieter; a hairline and a kicker over three
  gates, each its date in a pill (the next one solid in the accent, the rest tinted), its name in bold and a quiet line;
  where to sign up, in bold, at the foot. A square and a landscape page set the days, title, date and foot down the left half
  and the gates down the right, a square's pill over its gate's name. _When_: one date days or weeks away; several dates of equal weight are Key
  Dates.
- **Key Dates** (`key-dates`, new). _Purpose_: dates to keep in a diary: a school term, a season, an event's key days.
  _Leads the eye_: the next date's tile, solid in the accent. _Parts_: a header line; the title and a quiet lead; six
  rows over hairlines, each a date tile (weekday, the day set large, the month) tinted in the Soft colour, the next
  one's in the accent, beside the event in bold (its box holds two lines, the words at its foot, so a longer name wraps into room of its
  own) and a quiet line; where to find every date, in bold, at the foot. A
  square sets the rows in two columns of three, a landscape page in three columns of two. _When_: a handful of dates spread over weeks or
  months; one date to count down to is a Countdown, a month of events a Month Calendar, one day's times an Agenda.
- **Month Calendar** (`month-calendar`, new). _Purpose_: what is on in one month, day by day: a library, a club, a
  venue. _Leads the eye_: the month's grid, its big day solid in the accent. _Parts_: a header line; the title and a
  quiet lead; the weekdays as quiet capitals over seven columns, each week a row over a hairline, each day its number
  (the days with something on tinted in the Soft colour and their numbers bold, the big day's tile in the accent, its
  number near white); five events over hairlines, each its date in bold, its name in bold and when, quieter. A square
  and a landscape page set the grid down the left and the events down the right. The grid is a real month: placed by
  hand, the coming month (its sample events on their weekdays in it, the header and title naming it); placed by an AI
  draft or an MCP fill whose words name a month (its full name or first three letters, with a year if one is written,
  else its next turn), that month, its tinted days the dates the events are written on where they fall in it. Either
  way it starts on the right weekday, has the right number of days (four to six rows, every one fitting A4, a square
  and a landscape page) and keeps its accent on one real day. The grid does not re-flow as the title is retyped: for
  another month the layout is placed again, as its whenToUse says. A grid that re-flows live needs a calendar element,
  its own card. _When_: many events in one month; dates across a term are Key Dates.
- **Phases** (`phases`, new). _Purpose_: a project in four big stages: what is done, where we are, what is still to
  come. _Leads the eye_: the current phase, solid in the accent with its We Are Here pill. _Parts_: a header line; the
  title (where the project is) and a quiet lead; four phase blocks down the page, each "Phase n" over its name in bold
  (the done ones tinted, the current one solid in the accent with near-white words, the one to come outlined), beside
  each its dates in bold and a quiet line, and the slate We Are Here pill under the current one's; a diamond between
  blocks (slate for a gate passed, outlined for one to come); a hairline over three labelled facts. Every phase's
  name is set at one size, the largest at which each fits its block with its longest word on one line. A square and a
  landscape page set the four blocks as a band across the page, the pill over the current one, each block's dates and
  line under it; a square drops the lead. _When_: a project of a few big stages; weekly detail is a Project Plan, a plan with no dates a Roadmap.

They replace the old Timeline (6: year discs and arrows, small notes), Roadmap (4: three columns of equal cards) and
Project Plan (7: a dense chart with small type on A4), rebuilt under their ids. Countdown (8) and Save the Date (6)
had already left in Highlights (Work Tracker 1742, ids `countdown` and `save-the-date`); Countdown returns here as a
Time layout under a new id (`days-to-go`), its job now led by the number.

### Design infographics

The pages that show how ideas relate (Work Tracker 1747): frameworks whose shape is the point, the picture a reader
remembers after the words have gone. The category keeps the job both catalogues share (`LAYOUT_CATEGORIES`, the
Design slides): how ideas relate, in frameworks and diagrams. A poster whose look is the message is Media, a statement
set large is Highlights. Each layout does one job, led by one thing, built for a tall page (A4, US Letter, A3, a 4:5
post, a story) and given its own arrangement on a square and on a page turned landscape, from the same parts as the
other infographic sets (`page-layout-tall-kit.ts`, the Content set's stacking parts and the Time set's `spread` and
`wordsFit`, imported, never shared with a slide builder or the Design slides): words in the theme's ink, a quieter
second ink, hairlines doing a job, tints from the Soft colour and one part solid in the accent from the Bold one, its
words near white (`#fffffe`). A framework's parts are drawn three ways: solid in the accent (the part the page is
about), tinted in the Soft colour, or outlined by a hairline (the part to avoid, or the ground under the rest). Where
We Sit Here marks a place it is the Time slides' slate marker pill, which reads on a light page and a dark one alike.
The words are sized to their lines (`block`), each layout sets its type as large as its parts allow with every word
whole on its line, a title, its lead and its captions (with Pillars' aim, Pyramid's lines, Sweet Spot's names, lines
and figure) never end on a word alone, as the export wraps them and as the editor's canvas does (with the canvas's own
measure where the editor places the layout, else Inter's advances, the face it sets them in), the export's from 95% to
115% of its width where a width holds that, else as drawn, and the canvas's always to a tenth wider than measured too,
as the browser sets display sizes tighter than any measure says (a line the measure set 9% too wide for its box fitted
whole in the editor): its box narrows until the last line keeps two (a lead or caption into no more lines, so what
sits around it keeps its place), a title a step smaller (to 75%) where narrowing alone cannot, and Sweet Spot's circles
take the largest words that keep two on each last line. Where no width or size clears even the width as drawn, a text
takes the one it tried that strands a word in the fewest wraps (each wrap that does counts one, the export's and the
canvas's as drawn ten), the widest or largest of equals: never its full width or first size merely for being first. A guard in the editor's tests (`layout-lone-words.test.ts`) checks every Design and Detail title, lead and caption on A4, a
square and A4 landscape, in both wraps. It spreads what is left of the page between its parts. Picked from three designs each
([design options](https://claude.ai/artifact/17BHXhg61HNSbYSEUUPZWm)); each scored 8/10 or more in the real renderer,
light and dark, on the Default scheme and Ocean, on A4, a square and A4 landscape.

- **Priority Matrix** (`effort-impact`). _Purpose_: ideas sorted by the good they do and the work they take, so a team
  starts with the quick wins. _Leads the eye_: the Quick Wins quadrant, solid in the accent at the top left. _Parts_:
  a header line (who, what was sorted); the title (what to do first) and a quiet lead; "Less work" and "More work"
  over the columns and "More good" and "Less good" beside the rows in quiet tracked capitals; four quadrants, each its
  name in bold capitals, a quiet hint and two ideas under it in bold (Quick Wins in the accent, Big Bets and
  Fill-ins tinted, Money Pits outlined); a hairline over three labelled facts. A square drops the lead and the facts
  so the grid keeps its size; a landscape page sets the title, lead and facts down the left and the grid beside them.
  _When_: ideas weighed on two measures; ideas in order of one measure are a Ranking, options scored on several a
  Scorecard.
- **Sweet Spot** (`venn`). _Purpose_: where three qualities meet: the work, the product or the place that has all three.
  _Leads the eye_: the accent pill where the three circles cross. _Parts_: a header line; the title and a quiet lead;
  three tinted circles that overlap, two above and one below, each its quality in bold and a quiet line set in the
  part of the circle no other covers, every corner of their box a margin clear of the other outlines (the circles'
  centres 1.2 radii apart, so each such part is wide enough for words at a readable size); the accent pill naming
  what has all three at their meeting point; a
  hairline over one figure set large beside its line. A square drops the lead and the figure so the circles keep their
  size; a landscape page sets the title, lead and figure down the left and the circles beside them. _When_: three
  qualities that only together make the thing; two options compared side by side are Versus or Pros and Cons.
- **Spectrum** (`spectrum`). _Purpose_: options on one scale between two poles, and where we sit on it. _Leads the
  eye_: our stop, a solid accent disc with its name larger in full ink and the We Sit Here pill beside it. _Parts_: a
  header line; the title (where we sit, in words) and a quiet lead; one pole in quiet tracked capitals above a tinted
  track down the page and the other below it; five stops at even steps, each a tinted disc on the track (ours the
  accent disc) beside its name in bold (quieter, ours larger in full ink) and a quiet line; a hairline over the next
  step, labelled. A square drops the lead and the next step; a landscape page sets the title, lead and next step
  down the left and the scale down the right. _When_: a choice of degree
  between two extremes; scores against criteria are a Scorecard, stages over time Phases.
- **Org Chart** (`org-chart`). _Purpose_: who sits under whom: a lead, the teams under them and the people in each.
  _Leads the eye_: the lead's card, solid in the accent at the top. _Parts_: a header line; the title and a quiet lead;
  the lead's card (name in bold, role, near white); hairlines down from it, across over the teams and down into
  each; three team cards tinted in the Soft colour, each its name in bold and who leads it, one height; under each,
  its people over hairlines, each a name in bold and a quiet job; a hairline over three labelled facts. A square drops
  the lead and the facts; a landscape page sets the title, lead and facts down the left and the chart beside them.
  _When_: reporting lines; faces and roles with no structure are a Team page.
- **Hub and Spokes** (`hub-spokes`, new). _Purpose_: one thing at the centre and what relies on it: a service and its
  partners, a product and its uses. _Leads the eye_: the hub, a solid accent disc with its name in near white.
  _Parts_: a header line; the title and a quiet lead; the hub in the middle; six spokes, three either side, each a
  hairline from the hub to a small outlined ring beside its name in bold and a quiet line (set towards the hub on the
  left, away from it on the right); a hairline over three labelled facts. A square drops the lead; a landscape page
  sets the title, lead and facts down the left and the hub beside them. _When_: one centre and its links; steps in
  order are a Process, a cycle that repeats a Cycle.
- **Pillars** (`pillars`, new). _Purpose_: a strategy: the aim, the few pillars that hold it up and the ground they
  stand on. _Leads the eye_: the roof, a pediment and band solid in the accent with the aim set large in near white.
  _Parts_: a header line; the title and a quiet lead; the roof (the aim's kicker in tracked capitals and the aim);
  three tinted pillars, each its name in bold at the top (its box room for two lines where the pillars hold that at some
  size, so a longer name written in through the MCP wraps rather than shrinks; one on a landscape page's short pillars)
  and two points over hairlines spread evenly down its shaft; the
  foundation on an outlined band (its label in tracked capitals over what it all rests on, in bold). A square drops
  the lead, the roof's kicker and each pillar's second point; a landscape page sets the title and lead down the left
  and the building beside them. _When_: an aim and the few things that carry it; a list of ideas with no aim is Key
  Ideas, levels that rest on each other a Pyramid.
- **Pyramid** (`pyramid`, new). _Purpose_: levels that each rest on the one below: needs, a hierarchy, what to fix
  first. _Leads the eye_: the peak, solid in the accent. _Parts_: a header line; the title and a quiet lead; five tiers
  stepped wider towards the base, centred (the peak in the accent, the rest tinted), each its name
  in bold at one size; a key beside the tiers, each level's line beside its tier over hairlines; a hairline over the
  foot (where to start, in bold, and the source, quieter). A square drops the lead; a landscape page sets the title
  and lead down the left and the pyramid and key beside them. _When_: levels where each needs the one below; a list
  that narrows by count is a Funnel, steps up in order a Staircase.

Priority Matrix, Sweet Spot, Spectrum and Org Chart replace the old Effort vs Impact (6: numbered dots with a key to
read back and forth), Venn (6: two circles, a comparison), Spectrum (5.5: words overlapping on the rail) and Org Chart
(6: photo placeholders and small type), rebuilt under their ids and moved
into the Design set's own files. Certificate (7, `certificate`), Anatomy (6, `explain-anatomy`, a
Captioned Photo's job) and Formula Explained (6, `explain-formula`) are removed; a document that still holds one keeps
its page, and choosing one by id is refused as `layout_unknown`. With How It Works already gone to Steps (Work Tracker 1745),
the old Explainers set's files (`page-layouts-set-explainers*.ts`) go with them. No Design infographic layout shares a builder with
a slide.

### Detail infographics

The pages read up close (Work Tracker 1748): plans to choose from, features across plans, two things head to head, a
SWOT, the one person a product is for, one product's specifications and one decision's case for and against. Each does
one of those jobs, led by one thing, its title saying what the detail decides or shows (never only "Comparison"), built
for a tall page (A4, US Letter, A3, a 4:5 post, a story) and given its own arrangement on a square and on a page turned
landscape, from the same parts as the other infographic sets (`page-layout-tall-kit.ts`, the Content set's stacking
parts and the Time set's spreading, imported, never shared with a slide builder): words in the theme's ink, a quieter
second ink, hairlines doing a job, tints from the Soft colour and the accent from the Bold one. Every value is text an
author edits; the feature grid is one real table (`featureTable`, `layout-table-kit.ts`, the part the Feature Matrix
slide sets too) an author edits cell by cell; a persona's numbers are one stat row. Words over the solid accent are near
white (`#fffffe`), so a dark page never re-inks them. Each layout sets its type as large as its rows allow and spreads
its rows over the room left. A square drops the lead so the detail keeps its size (SWOT's square also its Helpful and Harmful); every tall page
holds the same texts. The title and lead are the Design set's (`designIntro`, `designTitle`), so neither ends on a word
alone in the export or the editor, and nor do the Spec Sheet's figure line or the persona's role (`balancedBlock`), as
the Design infographics above describe.
Picked from three designs each ([design options](https://claude.ai/artifact/7KRxdtqHcfSy1iNM37J9Bk)); each scored
8/10 or more in the real renderer, light and dark, on the Default scheme and Ocean, on A4, a square and A4 landscape.

- **Pricing Plans** (`pricing-tiers`). _Purpose_: plans or packages to choose from, each a price, who it suits and what
  it includes. _Leads the eye_: the plan most pick, a wide card solid in the accent across the page, its price in
  display type. _Parts_: a header line (who, what the prices count); the title (the plan most pick) and a quiet lead;
  the pick's card (its name in bold, the price set large, who it suits, and three things it includes beside ticks, down
  the card's right half from who it suits), its words near white, with a tinted Most Picked tab on its top edge (outside
  the card, so Describe a Page reads the card as the plan: its name over its price, who it suits under it); the other two plans side by side
  under it, tinted, each the same parts stacked; a hairline over the small print at the foot. A square and a landscape
  page set the three as columns, the pick in the middle, raised. _When_: two or three plans with prices; features in
  ticks across plans are a Feature Matrix.
- **Feature Matrix** (`feature-matrix`). _Purpose_: what each plan or product includes, feature by feature. _Leads the
  eye_: the picked column's soft wash and the accent Our Pick pill over it. _Parts_: a header line; the title (which
  plan and why) and a quiet lead; the pill centred over the picked column; one table: a quiet header row naming the
  plans, six features down the left, tick and cross cells, the price row last in bold, read as rows, the picked column
  washed with its words in bold; a hairline over the small print. A landscape page sets the title, lead and small print
  down the left and the pill and table down the right. _When_: up to six features across three or four plans; plans
  chosen by price and who they suit are Pricing Plans.
- **Versus** (`versus`). _Purpose_: two things set against each other point by point, who wins each and the score.
  _Leads the eye_: the score set large between the two names, then the accent dots down the winning side. _Parts_: a
  header line; the title (who wins and the catch) and a quiet lead; the two names in bold either side of the score
  ("1 : 4"); five points over hairlines, each named in the middle (bold, quieter), the left value set right and the right
  value set left, the winner's in bold with an accent dot on its side of the spine, the loser's quieter; the verdict in
  bold over a hairline at the foot. The winners are drawn, not read from the words: the left side wins point 1 and the
  right side points 2 to 5, which the whenToUse says. A landscape page sets the title, lead and verdict down the left
  and the score and points down the right; a square stacks them like a tall page, so each value and name keeps to a
  line. _When_: two products, options or ways of working on a few points; one decision's
  case for and against is Pros and Cons, three or more options a Feature Matrix.
- **SWOT** (`swot`). _Purpose_: strengths, weaknesses, opportunities and threats: where a plan starts. _Leads the eye_:
  the quadrant the title names (Opportunities in the sample), solid in the accent. _Parts_: a header line; the title
  (the call the SWOT leads to) and a quiet lead; Helpful and Harmful as kickers over the two columns; four quadrants,
  each its letter in display type with Inside or Outside level with it at the right, its name in bold and three points
  (quieter, over hairlines, spread down the quadrant); Strengths tinted, the named one solid with near-white words, the
  other two outlined. A landscape page sets the title and lead down the left and the quadrants down the right; there and
  on a square each letter sits beside Inside or Outside over the name, and the points run the quadrant's full width
  under them, each quadrant's spread to its foot. A square keeps the two by two with two points in each and drops the
  lead and Helpful and Harmful, so its type stays as large as a landscape page's. The letters stay smaller than the
  title, so the title is the page's heading. _When_: a strategy review or a plan's starting
  point; effort against impact is Effort vs Impact (Design).
- **Persona** (`persona`). _Purpose_: the one person a product or service is for: who they are, in their own words,
  what they want and what gets in their way. _Leads the eye_: their words, set large beside the accent quote disc.
  _Parts_: a header line; a round portrait beside the name in display type and their role (quieter); the quote disc and
  their words in bold; Goals and Frustrations side by side, each a kicker over three items in bold over hairlines; a
  hairline over a stat row of their numbers (age, hours of admin, players), borderless in the theme's ink (the brand
  accent on a dark page, [Stat row](../009-elements/stat-row.md) "On a dark page"). A square and
  a landscape page set the portrait, name and role down the left and the words and lists down the right, with the
  numbers across the page's full width at the foot (under the right side only where the role runs down to them), so
  every caption keeps its words whole.
  _When_: a user
  persona or a customer profile; a team of people is Team (Closing).
- **Spec Sheet** (`spec-sheet`, new). _Purpose_: one product or thing read up close: what it is, the figure that sells
  it and its specifications. _Leads the eye_: the headline figure set in display type under its accent pill. _Parts_: a
  header line (maker and product, model year); the name as the title and a quiet lead; a picture of the thing; eight
  specifications in two columns, row by row so the columns' rules line up, each over a hairline, its label in quiet
  capitals over its value in bold, kept to a line where any size allows; and at the
  foot, over a hairline, the accent pill naming the figure (Range), the figure ("80 km") and what it measures beside it,
  quieter (at the foot, so no specification reads as the figure's caption). A square sets
  the picture and the figure down the left and the specifications as one list down the right, each row its label at the
  left and its value beside it; a landscape page sets
  the title, lead and figure down the left and the picture and specifications down the right. _When_: a product, a
  vehicle, a venue or a plan's terms with up to eight facts; options compared are Versus or a Feature Matrix.
- **Pros and Cons** (`pros-cons`). _Purpose_: one decision weighed: the case for, the case against and the call.
  _Leads the eye_: the call, in an accent pill under the question, with why in bold. _Parts_: a header line (who, by
  when); the question as the title and a quiet lead; the call's pill and one bold line on why; the case for and the case
  against side by side, each its tally in bold display type ("4 for"; "3 against", quieter) over its points, each over a
  hairline with a tick or a cross beside its name in bold and a quiet line; what happens next over a hairline at the
  foot. Each tally keeps to one line (a step smaller where its column is narrow), so both sides' points start level. A
  landscape page sets the question, call and foot down the left and the two sides down the right; a square sets the
  question and the call side by side across the top and the two sides under them across the page.
  _When_: one
  decision to make; two things compared point by point are Versus.

They replace the Detail infographics that scored 5 to 7 out of 10 in the real renderer: Pricing Tiers (7: three narrow
cards of equal weight), Feature Matrix (6: faint ticks in loose shapes), Versus (6: bars without a winner), SWOT (6:
four boxes of small print), Persona (7: a speech bubble and two progress bars) and Pros and Cons (6: two lists and a
verdict last), rebuilt under their ids; Spec Sheet is new. Comparison (5), Profile (6), Before and After (7), Scorecard
(7, a Data job), Three Options (7) and Research Poster (6) left the catalogue (ids `comparison`, `profile`,
`before-after`, `scorecard`, `three-options`, `research-poster`). An infographic page stores no layout, so a page
placed from a removed one keeps its elements as they are; an agent or a draft asking for one by id is refused
(`layout_unknown`) with the layouts that remain. Anatomy (`explain-anatomy`, 8) is filed under Design and is that
card's (Work Tracker 1747).

### Closing infographics

The pages a document ends on (Work Tracker 1749): the bottom line and what to remember, what happens next and who owns
it, the one thing to do now, thanks for what people gave, how to reach you, where to go next, and the people to ask.
Each does one of those jobs, led by one thing, its title saying what the page asks or tells (never only "Next steps"
or "Contact us"), built for a tall page (A4, US Letter, A3, a 4:5 post, a story) and given its own arrangement on a
square and on a page turned landscape, from the same parts as the other infographic sets (`page-layout-tall-kit.ts`,
the Content set's stacking parts, the Design set's intro and the Time set's spreading, imported, never shared with a
slide builder): a header line over a hairline, words in the theme's ink and a quieter second ink, hairlines doing a
job, tints from the Soft colour and the accent from the Bold one on one thing only. Words over the solid accent are near
white (`#fffffe`), so a dark page never re-inks them. Every word is text an agent fills; only Team leaves picture frames,
round, since its job is its people's faces. Each layout sets its rows as large as the page allows and spreads them over
the room left. A square drops the lead so the rest keeps its size; every tall page holds the same texts. The title and
lead are the Design set's (`designIntro`, `designTitle`), so neither ends on a word alone.
Designed first ([design canvas](https://claude.ai/artifact/RP6LhMFNkP4q2d1S4J7FWi), the runners-up beside them); each
scored 8/10 or more in the real renderer, light and dark, on A4, a square and A4 landscape.

- **In Summary** (`in-summary`). _Purpose_: sum a report, a review or a guide up: the bottom line and three things to
  remember. _Leads the eye_: the bottom line, set in display type under an accent In Summary pill. _Parts_: a header line
  (who, what was reviewed; when); the pill; the bottom line; a quiet lead (what was looked at); three takeaways over
  hairlines, each its number (01, 02, 03) in display type in the quieter ink, the takeaway in bold and a line on it
  (quieter), spread down the page; where to read the rest at the foot over a hairline. A square and a landscape page
  set the pill, bottom line and foot down the left and the takeaways down the right, each number over its takeaway. _When_: the last page of a report,
  a review or a course handout; one fact to remember is Key Takeaway (Highlights), several figures a KPI Scorecard
  (Data).
- **Next Steps** (`next-steps`). _Purpose_: what happens next: each action, who owns it and by when. _Leads the eye_:
  the title, then the first date in a solid accent pill. _Parts_: a header line (who met, when it was agreed); the title
  (what the steps add up to) and a quiet lead; By and Action kickers over the columns; four rows over hairlines, each
  its date in a pill (the first solid in the accent, the rest outlined), the action in bold and its owner (quieter),
  spread down the page; when the group meets again at the foot. A square and a landscape page set the title, lead and foot
  down the left and the rows down the right. _When_: the end of a meeting, a plan or a project update; dates along a track are a
  Timeline or Key Dates (Time), how to do one thing a How-To (Steps).
- **Call to Action** (`call-to-action`). _Purpose_: end on the one thing to do now: sign up, book, give, apply. _Leads
  the eye_: the ask, set in display type, then the accent button under it naming where to do it. _Parts_: a header line
  (who asks, when it starts); the ask; a quiet lead; the button, a solid accent pill with the address in near white;
  the deadline (quieter); How It Works over three short steps across the foot, each over a hairline its number in
  display type (quieter), its name in bold and a line (quieter). A square and a landscape page set the ask, lead, button
  and deadline down the left and the three steps down the right. _When_: a flyer's or a report's last page that asks
  for one action; an event's date and place is Event (Media), plans to choose from Pricing Plans (Detail).
- **Thank You** (`thank-you`). _Purpose_: thank the people who gave or helped, show what it made possible and name the
  partners. _Leads the eye_: Thank you, set huge. _Parts_: a header line (who, which appeal or project; when); the
  thanks; one line on who it thanks (bold); three figures over a hairline, each in display type over a quiet caption;
  With Special Thanks To over six names in two columns, each over a hairline; at the foot over a hairline the sender's
  initials in a solid accent disc beside their name in bold and their role (quieter). A square and a landscape page set
  the thanks, its line, the three figures stacked under a hairline and the sender down the left, and the six names in
  one column down the right. _When_: the end of an
  appeal, an event or a year: thanks with what it achieved; one person thanked is Spotlight (Highlights).
- **Get in Touch** (`contact`). _Purpose_: how to reach you: the one main way, and the others. _Leads the eye_: the main
  way, a card solid in the accent: an icon and a kicker (Call us), the number in display type and the hours, in near
  white. _Parts_: a header line; the title (what they can talk to you about) and a quiet lead; the main card; four more
  ways down the page, each over a hairline an icon on a tinted disc, a kicker (Email, Online, Visit, Text), the value in
  bold and a line (quieter, to the right of the value on a tall page, under it beside the card); the urgent line in bold over a hairline at the foot, its number first so no line breaks inside it. A landscape page sets the title, lead
  and main card down the left and the four ways and foot down the right; a square sets the main card down the left and
  the four ways down the right. _When_: the back page of a leaflet, a service guide or a report; the people to ask are
  Team.
- **Resources** (`resources`). _Purpose_: where to go next: one thing to start with and four more to read, watch, use or
  join. _Leads the eye_: the first resource on a tinted panel under an accent Start Here pill. _Parts_: a header line;
  the title (what the resources help them do) and a quiet lead; the panel: the pill, the resource's kind (quieter
  capitals, beside the pill, under it when the panel is narrow), its title in bold display type, why (a line) and its address in bold; four more over hairlines, each its
  kind in an outlined pill, its title in bold and its address (quieter), spread down the page; where to ask at the foot.
  A square and a landscape page set the title and the panel down the left and the four down the right. _When_: the end
  of a course, an onboarding pack or a guide; one link to act on is Call to Action.
- **Team** (`team`, rebuilt). _Purpose_: the people behind the work and who to ask about what. _Leads the eye_: the
  title, then the faces. _Parts_: a header line; the title (what the team does) and a quiet lead; six people, two by
  three, each over a hairline a round photo frame beside their name in bold, their role (quieter), Ask About (quiet
  capitals) and what to ask them in bold, spread down the page; where to find them at the foot. A square keeps them two
  by three under the title; a landscape page sets them three by two. _When_: a team, the staff of a place or who to go
  to; the one person a product is for is a Persona (Detail), one person thanked a Spotlight (Highlights).

Every text sits in a box as tall as its words, and each sample fits its box on every tall page, a square and a
landscape page, with no text over another or over a picture frame. No title, lead, line in display type (the bottom
line, the ask) or caption (a figure's, a step's) ends on a word alone, and no number (a phone number, an amount) is
broken across lines, in the export's wrap or the editor's: a display line steps a size smaller where
only that keeps two words on its last line.

They replace the Closing infographics that scored under 8 out of 10 in the real renderer: Team (6: six faces centred in
a grid with only a name and a role, a third of a tall page left empty, rebuilt under its id) and Meet the Speakers (5.5:
an event's programme rather than an ending, its names running over their roles on a landscape page and its words too
small on a square; id `meet-the-speakers`). The Hiring, Webinar and Event layouts the card named had already left
Closing (Event is Media's, Work Tracker 1743; Hiring and Webinar were removed by Work Tracker 1743 and 1740). An
infographic page stores no layout, so a page placed from Meet the Speakers keeps its elements as they are; an agent or a
draft asking for it by id is refused (`layout_unknown`) with the layouts that remain. A Questions page was designed and
not built: on paper questions come with their answers (Questions and Answers, Content) and how to ask is Get in Touch.

## Contents

**Contents** is every page of the Pages tab in one list, in every Pages tab and for every role:
finding your way round a long document is everyone's. It has two homes on a desktop, and the person
chooses between them. Each row's picture is the page as the canvas shows it: a page with no fill on
the canvas's own paper (white, or slate `#0f172a` in dark mode, as the Map draws it) in the
canvas's ink.

- **Docked as a sidebar** (the default): a filmstrip pinned flush against the canvas's left edge,
  the way a slide editor shows its slides. It starts below the Toolbar strip and runs down to the
  canvas's foot, 236 px wide (at the panels' UI scale) up to a 1,439 px window and wider on wider windows (272, 296
  and 320 px from 1,440, 1,520 and 1,600 px), resizable by dragging its right edge (double-click resets; the width is
  kept per browser; the shared rule is liveworkspace/docs/specs/011-workbench/sidebar-width.md), its pictures and
  names filling its width and a name still cut off shown whole in a tooltip, opaque, with no gap at its edge, so no page
  shows round or through it; only its inner top corner is rounded, and a border and a soft shadow
  part it from the canvas. It has no header of its own: the list starts at its top, and its foot
  holds an Editor's **Add Page** and, after it, **Describe a Page**'s AI button ([Describe a Page](describe-a-page.md)
  "The button"), with **Contents Options** to their right. A foot too narrow for Add Page's whole name (a tablet's
  narrower sidebar beside a deck's menu chevron) shows **+ Add** alone, never a name cut short ("Add ..."); its
  accessible name and tooltip still say the kind (Add Slide) (a square button the height of Add Page, a
  cog glyph; tooltip "Contents Options"; tinted while its menu is open). It opens a small menu above it
  (`ContentsOptions`, `../packages/workbench/src/components/canvas/ContentsOptions.tsx`): **Stack Pages** (**Stack
  Slides** in a deck, **Stack Cards** in flashcards: the tab's kind word, "Words for a page"), a switch
  for the tab ("Stacked or side by side"; an Editor's, on a tab not locked and not an article's), then, under a
  separator, **Collapse Contents** (tuck Contents into its button, bottom right; was the foot's own Minimise button
  before 2026-11-04). A Viewer or Participant, who has no Add Page, finds the cog alone at the foot's right, holding
  Collapse Contents alone. It is
  always on the left: it cannot be moved to the other side. It stays open while the person works;
  the cluster has no Contents button while it shows, and the corner panels on the left start past
  it. The bottom-right cluster stops 16px short of the sidebar and, in a window too narrow for it in one row, wraps upward from the right rather than
  run under Design (`contentsClusterLeft`).
- **Joined to the menu box**: the sidebar rises to the canvas's top and the menu box
  (the menu button and the tab's name, top left) becomes its top row, so the two read as one panel
  rather than a card floating over a sidebar. The box's own border, fill and shadow fade away
  (200 ms, none under reduced motion) and the sidebar's surface carries it; the box reaches across
  the sidebar (8 px short of its inner edge), the tab's name cut short to fit, then a hairline, then
  the list exactly where it starts without the join. The menu button itself never moves or
  changes: the same glyph, size, hover and pressed look, and the Explorer still hangs under it. A
  workspace frame's Back takes the row the same way. The palette strip keeps clear of the whole row
  and centres in what shows beside the sidebar, as a page is framed beside it, so a laptop's strip
  keeps its category names. Minimised, and on a phone (which has no sidebar), the box is its
  usual card. It is the same for every role: a Viewer's box
  joins as an Editor's does.
- **Minimised to its button**: the bottom-right cluster holds **Contents** (a list glyph, named
  beside it on a desktop), left of the Theme & canvas button: a tool in Tools (Canvas), pinnable, pinned by default
  while Contents is minimised, so its button sits in the pinned bar until someone unpins it (Work Tracker 1845, [The
  corner's buttons are tools](../../../../liveworkspace/docs/specs/004-index/footer-tools-menu.md#defaults-and-what-stays-fixed)); unpinned, it opens from Tools. It opens the **Contents** popover
  above it, whose header adds **Dock as Sidebar** (a panel-open glyph; HoverCard "Dock as Sidebar",
  "Keep Contents open beside the canvas."), which closes the popover and docks the sidebar.

Which home is the person's own, kept in their synced preferences (`contentsPlacement`,
[User preferences](user-preferences.md)), so it follows them across devices and documents; Settings
› Editor's Pages section › **Contents** (Sidebar or Button) sets it too. The sidebar docks from the
tab's first page: it is where pages are added, named and reordered, so it is there from the start
rather than appearing with a second page and shifting the canvas. A phone never has the sidebar, whatever the
choice: there Contents is always the button, opening a bottom sheet. Zen mode and presenting hide
both. The sidebar slides in from the left as it docks (a 200 ms fade and 12 px slide), with none
under reduced motion.

**Framing beside it**: a page framed on screen (a press in the list, the pages row's arrows,
opening the tab) centres in what shows beside the sidebar, never under it. Docking it (from the
popover, opening the tab) frames the page in view again beside it,
measured where the sidebar comes to rest rather than mid-slide;
minimising it frames that page again across the whole canvas. **Fit** (the zoom cluster's, and
Shift+1) frames the page nearest the middle of what shows, not the whole tab.

Both show the same list:

- **Header**: the popover's reads "Contents" (no page count: the list says it), and Escape closes
  it. The sidebar has none. There is no Find box: the tab's own Find ([Find and replace](find-and-replace.md))
  searches the pages.
- **The list**: every page in row order, one row each: its number, a live thumbnail of the page as
  it is (its background, motion still, and everything on it, drawn by the same renderer as the
  exports' thumbnails, 16:9, A4 or square as the page is; in the sidebar a page narrower than a slide, such as
  a portrait A4, sits centred in the row's picture space), and its name: its own, else
  its title, else its place in the tab's kind word ("Slide 3", "Page 3", "Card 3"). A slide's or an infographic's title is the first line of
  its biggest words, the topmost (then leftmost) where two are as big, cut at 60 characters
  (`lib/page-title.ts`). Words are what name it: a text with no letter in it (a Section Opener's "02", a big "86%")
  is passed over while the page has text with letters, so a Section Opener slide is named by its section title, and
  a page of figures alone still goes by its biggest figure (Work Tracker 1660). It is read as the tab's words settle rather than on every frame of a drag or
  every key a peer types; an article's or a card deck's is its title (and its line then leaves the
  title out, unless the page has a name of its own, when the line says it). Nobody has to rename a
  page for its row to say what it is; renaming it still wins. A locked page's row carries the padlock. Nothing more: the picture says what the page is. The
  sidebar lays them out as a filmstrip: the number beside a picture as wide as the column, up to
  124 px tall for a portrait page, left-aligned with the name under it. The page in view is marked
  by its row's tint and its picture's accent ring (and, in the popover, an accent bar down the
  row's left edge).
- **Pictures in the thumbnails**: an image element and a page painted with a picture show the
  picture itself, as on the canvas, fetched from the image store with the same access the canvas
  has (an Editor's, or a share link's for a Participant or Viewer), once per picture and shared
  with the canvas's own copy. Only the rows drawn so far ask for theirs. Until a picture arrives,
  or where it can't be read, its place shows the image placeholder (a page picture, its tone).
- **A page's actions** (an Editor's), down the row's left, so the picture and its name keep the
  row's whole width:
  - **In the sidebar** the column beside the picture stacks, under the page's number, the **grip**
    (drag to reorder), **Delete** (a bin; not on a locked page) and **⋯** (the page's
    menu), each a glyph with its Tooltip. They show while the row is hovered, focused or marked, or
    while its menu is open, and always to a finger, where each keeps a 44 px tap area (the stack
    spaces itself out under a coarse pointer).
  - **In the popover** (a bottom sheet on a phone) the rows are compact, one line each: the **⋯**
    sits under the page's number, and the grip stays at the row's right edge, where a thumb finds
    it. Delete is in the menu.
  - **One reveal rule** for both homes: a row's grip and its ⋯ show and hide together. Under a mouse
    or pen they show while the row is hovered or holds focus (and in the sidebar while it is the page
    here), or while its menu is open; to a finger they always show. The pointer decides, never the
    window's width, so a desktop window about 450 px wide with a mouse, where Contents is the bottom
    sheet, reveals both on hover as a wide one does.
  - **The ⋯ menu** (also a right-click on the row, or a long press on it by a finger) is one menu for
    the whole list, with no header (the row it hangs from names the page; a screen reader hears the page's name in
    the menu's own name). It opens on a **toolbar** of icon buttons, each with its hover card (2026-11-25):
    **Duplicate** on the left (while the copy fits under the page limit), then on the right **Lock** or **Unlock**
    (tinted while locked), **Page Settings** (**Slide Settings** in a deck, **Card Settings** on a stack: the cog: glides to the page and opens its settings, where it is
    renamed and resized) and **Delete** (not on a locked page). Under it, in groups: the page's place in the
    show ("Slides" below): **Add to Slides** on any page the deck has no slide of, else **Present From
    Here** (while its slide is shown) and **Hide in Slides** or **Show in Slides**; **Insert Page Above** and **Insert
    Page Below** (**Insert Slide Above** and **Insert Slide Below** in a deck, which take a layout as Add Slide does,
    "A new slide's layout"; **Insert Card Above** and **Insert Card Below** on a stack) (while a page fits under the page limit: a new empty page like this one, its kind and shape, as Add
    Page makes one, placed straight above or below the page's unit, so beside a whole article; it glides into view and
    is marked as here; one undo step); **Move Up** and **Move Down** (while the page's unit has a neighbour that way:
    an article moves whole). Each does exactly what the page's title bar or cog does; none but Page
    Settings glides to the page. A Participant and a Viewer see no grip,
    no Delete and no ⋯, and a right-click or long press opens nothing.
    A row's tools keep its arrows their own, but a Cmd or Ctrl chord (undo, redo, search) still
    reaches the editor from them. **Delete** or **Backspace** on a row deletes its page as its bin and its
    menu's Delete do (an Editor's, not on a locked page; the last page too, emptying the tab as the menu does, and
    one undo step brings it back) One press deletes one page: holding the key down never deletes the pages after it. A press anywhere on a row, its picture and name included, gives the row focus
    (quietly, with no ring), so selecting a page in the sidebar and pressing the key deletes it. The keys act only
    while a row holds focus: never while typing in a field, renaming a page in its settings, or with focus on the
    canvas or another panel, and they stop at the list, so the canvas's selection is never deleted with it. A
    Participant and a Viewer have no Delete, so the keys do nothing for them. Deleting a page from its row (its
    bin, its menu or the keys) moves focus to the row after it (the one before, when the last goes), never to the
    page's body. The Keyboard settings list it under Edit.
  - A row's name carries the padlock on a locked page.
  - A page whose slide is hidden in the deck is set aside in its picture, so a skipped slide shows
    at a glance: the picture fades to grey behind a soft frosted veil with faint diagonal lines, a
    small dark pill in its middle reads **Hidden** with a crossed eye (the eye alone where the
    picture is too narrow for the word), and a dashed edge takes the place of the sheet's solid one.
    The page in view keeps its brand ring over that. A pointer resting on the row lifts the veil a
    little, to peek. Hiding or showing eases the veil in or out (150 ms, at once with reduced
    motion). Its name dims a step. A screen reader hears **Hidden in Slides** as the row's
    description. The name line carries no second mark.
- **Going there**: a press (or Enter) glides the canvas to the page, as the pages row's arrows do,
  and marks it as here. On a desktop the popover stays open, so a reader can hop from page to page;
  on a phone the sheet closes so the page shows. Up and Down move between rows, Home and End to
  the first and last; the list scrolls the marked page into view when it opens.
- **Following the view**: the sidebar keeps marking the page in view as the view moves (a pan, a
  zoom, the pages row's arrows), read once the view has rested 150 ms, and scrolls its row into view.
  The page in view is the one holding the middle of what shows beside the sidebar, else the nearest.
- **Reordering**: an Editor drags a row to move its page: a caret shows where it will land and
  the move commits on release, one edit (one undo); let go above the first row or below the last, in the list's
  column, it goes first or last, the page's content with it, as the cog panel's Move Left and Move Right do. A page moves with its unit, so an article's pages
  move together, and a drop beside any of an article's pages is a drop beside the whole article.
  A mouse or pen drags the whole row; a finger drags the row's grip (always shown to a finger, on
  hover to a mouse or pen, by the one reveal rule), so the list still scrolls by touch. The release is not a press of the row: it
  does not glide there, but marks the moved page as here. A Participant and a Viewer see no grip
  and cannot drag. The drag is the shared row drag (`useRowReorderDrag`).
- **For a screen reader** the rows are a list named Pages. Each row opens through one button stretched across it,
  named by the page and `aria-current="page"` on the one here; its toolbar (or ⋯ menu) and grip sit above that
  button as controls of their own. Rows that were listbox options held those buttons, controls nested in a
  control. Up, Down, Home and End move between the rows' buttons.
- **Adding**: an Editor's list ends, under the last page's row and scrolling with the rows, on the canvas's + after
  the last page ("Adding a page"), drawn as **the next page**: an empty page in the last page's shape, placed and
  sized as a row's picture, with a dashed edge, the add icon and what it adds (**Add Slide**, **Add Card**; in the
  popover's compact rows the name beside it), tinted on hover (`ContentsAddSlot`). It adds another page like the
  last (its kind and
  shape), always of the tab's kind ("One kind a tab"). A new page lands right after the page here ("Where a new page goes") (carrying the background, theme's Dusk for a new infographic), glides into view and the list scrolls to its new row, marked as here. At the page
  limit the button is disabled with the limit in
  its tooltip. In a deck, **Add Slide** carries a chevron at its right (tooltip "More ways to add a slide",
  `aria-haspopup="menu"`), opening a small menu above it: **Add Slide** (laid out, "A new slide's layout") and **Add Blank
  Slide** (an empty slide, its Use a Layout invite showing). An Editor's alone, as Add
  Slide is; disabled with it at the limit. A page's ⋯ menu adds one exactly where it is wanted (Insert Page Above, Insert Page Below).
- **The foot's AI button** (2026-11-27): **Describe a Page** sits right after Add Page in the foot, in the docked
  sidebar, the popover and the phone's sheet alike ([Describe a Page](describe-a-page.md)); Tab Style opens from Style
  by the zoom, not from the foot. A Participant and a Viewer see the list without Add Page or the AI button.
- **Cost**: thumbnails are drawn when the popover opens and redrawn only when the tab's elements
  or pages change while it is open, arrow labels laid out once for the tab rather than once a
  page; nothing is drawn while it is closed. The sidebar stays on screen while the person works, so
  its thumbnails redraw only once the tab has rested 250 ms, never on every frame of a drag or every
  key typed, and the page in view is read on the view's rest, never on every frame of a pan.
- **Telemetry**: `UI · Opened · PageContents` on opening; `UI · Used · PageContentsJump` on going
  to a page; `UI · Used · PageContentsReorder` on moving one; adding a page counts as the row's + does,
  and a page's actions as its title bar's. Minimising sends `UI · Changed · ContentsPlacementButton`,
  docking `UI · Changed · ContentsPlacementSidebar`, before the choice is kept.

## Slide layouts

A **slide** page's **Layout** button, and its in-page **Start From a Layout** card, offer the **slide
layouts** in place of the infographic ones, in the same layout gallery (placed at once, hover
previews and rendered tiles). They are
built for a landscape slide's content box (16:9 or 4:3), in the tab's theme, with type sized to
be read across a room:

The slide catalogue is its own (Work Tracker 1728): **no layout is in both catalogues**. The slide layouts that once
reused an infographic layout (Key Stats, Chart Story, Comparison, KPI Dashboard, Market Share, Process, Timeline,
Roadmap, Funnel, Cycle, Project Plan, Team; and Agenda, Quote and Big Number until Work Tracker 1729 and 1731 rebuilt
them) are copies the slides own, under ids of their own (`slide-key-stats`, `slide-chart-story` and so on), so
rebuilding an infographic never moves a slide, and each category's card rebuilds its copies for a slide. They are filed under the eleven categories of
[Layouts](#layouts), in the same order; a category with none is not offered (Design was, until Work Tracker 1736 gave it
its first slides).

### Intro

The slides that open a deck or a part of it. Each does one opening job, led by one thing, with words in the theme's
ink, a second quieter ink (the theme's own at `MUTED_INK`, 82% strength, so it follows every theme and both halves),
hairlines doing a job (under a header line, over a row of facts) and the accent carried by a shape in the theme's Bold
colour (solid on the Default scheme too), never by a word-less bar. A template deck that puts a person on a Speaker
Intro (Team Welcome) draws its frame as a sample portrait in its own colours, a head and shoulders on a sky backdrop,
since a template carries no picture bytes. Display type steps down a size on a 4:3 slide so a title keeps its lines, and a
title given longer words wraps and then shrinks to its box. Picked from three to five designs each
([design canvas](https://claude.ai/artifact/V42kfRXegf2mhnak1iCZGM)); each scored 8/10 or more in the real renderer,
light and dark, 16:9 and 4:3.

- **Cover** (`slide-cover`). _Purpose_: the first slide of a talk or report deck when there is no picture to lead
  with. _Leads the eye_: the title, set huge on the left over up to three lines. _Parts_: a header line (organisation
  and event on the left, the date on the right, quieter) over a full-width hairline; the title; a lead in the quieter
  ink; a hairline over three labelled facts (Presented by, Role, Length), each a small quiet label over its value in
  bold. _When_: opening a deck; not a section inside it (Section Opener).
- **Photo Cover** (`slide-cover-photo`). _Purpose_: the first slide when a photo of the place, product or people
  sets the scene. _Leads the eye_: the title, then the picture beside it. _Parts_: an eyebrow, the title and a lead
  down the left; who presents and the date as labelled facts at the foot; a tall rounded picture on the right
  two-fifths with a caption chip naming it (its own white words on a dark scrim, so it reads on any picture). _When_:
  there is a picture to add; without one, Cover.
- **Keynote Opener** (`slide-keynote-opener`). _Purpose_: the opening of a talk on a stage, read from the back of
  the room. _Leads the eye_: a very large title over two lines. _Parts_: the event in an accent pill; the title; a
  hairline over the speaker's round photo, name (bold) and role, with the venue and date set right. _When_: a
  conference or keynote; not an internal meeting (Why We're Here or Cover).
- **Speaker Intro** (`slide-speaker-intro`). _Purpose_: introduce the person speaking, or a guest: why the room
  should listen. _Leads the eye_: the speaker's face, then their name. _Parts_: a tall rounded portrait on the left
  third; an eyebrow, the name set large, the role (quieter), a bio of a sentence or two; a hairline over three
  credentials, each a figure in bold display type and a short quiet caption. _When_: early in a talk; not a team of
  several (Team, Closing).
- **Opening Question** (`slide-opening-question`). _Purpose_: open by asking the room something with three answers,
  to get hands up. _Leads the eye_: the question, set very large on the left. _Parts_: an eyebrow, the question, how
  to answer at the foot (quieter); down the right three soft cards, each a letter (A, B, C) in an accent disc and an
  answer in bold. _When_: a question with answers to choose from; a question alone is set as a Key Takeaway (Highlights).
- **Section Opener** (`slide-section-opener`). _Purpose_: open each part of a longer deck so the audience sees where
  they are. _Leads the eye_: the part's number, set huge, then its title. _Parts_: a header line (the deck, "Part 2
  of 4") over a hairline; the number; the part's title and a quiet line; along the foot every part, the current one
  marked by an accent bar and its name in bold, the others on hairlines in the quieter ink. _When_: between parts;
  not the first slide (Cover). It is repeated for each part with the next one marked.
- **Why We're Here** (`slide-meeting-purpose`). _Purpose_: open a working meeting by saying what it must achieve.
  _Leads the eye_: the goal, one sentence set large. _Parts_: an eyebrow, the goal, a line of context (quieter), and
  three soft cards across the foot: the decision needed, who decides and the time, each a quiet label over its value
  in bold. _When_: a meeting with a decision to make; not a talk to an audience (Cover or Keynote Opener).

They replace the Intro slides that scored 4 to 6 out of 10 (Title Slide, Section Header, Title and Image, Keynote
Title, Opening Question and About the Speaker, ids `slide-title`, `slide-section`, `slide-title-image`,
`slide-keynote`, `slide-question`, `slide-speaker`). A slide placed from one keeps its elements as they are; its
stored layout (`Page.layout`) names a layout no longer in the catalogue, so Add Slide after it starts on Title and
Bullets ([A new slide's layout](#a-new-slides-layout)), and an agent or a draft asking for one by id is refused
(`layout_unknown`) naming the closest. The Intro slides all count as title slides for Add Slide.

### Agenda

The slides that say what is coming (Work Tracker 1729): the running order, a day's timetable, a meeting's items, what
the room will be able to do, a long deck's chapters, how a session's time is split and a programme over weeks. Each
does one of those jobs, led by one thing, in the Intro slides' language: the theme's ink and its quieter ink,
hairlines over each row or part, the accent carried by a shape in the theme's Bold colour (a pill, a disc, the
longest block), tinted shapes in its Soft colour, display type a step smaller on 4:3. Sample words carry on the Intro
story (Fieldwork's 2027 product summit and Maya Okafor's talk "Onboarding that sells itself"). Picked from three or
four designs each ([design canvas](https://claude.ai/artifact/Tab5BDy8W2xKZA2uKkiWRt)); each scored 8/10 or more in
the real renderer, light and dark, 16:9 and 4:3. An Agenda slide counts as a title slide for Add Slide (the next
slide is Key Points).

- **Agenda** (`slide-agenda`). _Purpose_: the running order of a talk or meeting, four parts, what each covers and
  how long it takes. _Leads the eye_: the list of parts. _Parts_: down the left third an eyebrow, a short title set
  large and the total time at the foot in the quieter ink; down the right four parts, each over a hairline: its
  number in bold display type in the quieter ink, its name in bold, a quiet line on what it covers and its minutes
  set right. _When_: a talk or meeting of four parts; a timed day is a Schedule, a meeting's items with owners a
  Meeting Agenda, a long deck's chapters Contents.
- **Schedule** (`slide-schedule`). _Purpose_: the timetable of a day or an event. _Leads the eye_: the times, then
  the sessions. _Parts_: a header line (the event, the day) over a hairline; a short title; two columns headed
  Morning and Afternoon in the quieter ink, each four slots over hairlines: the time in bold, the session in bold and
  who leads it and where in the quieter ink; a break (the first slot of each column and the last of the afternoon in
  the sample) is one quiet line. _When_: clock times in one day; days or weeks are a Programme.
- **Meeting Agenda** (`slide-meeting-agenda`). _Purpose_: the items of a working meeting: what each is, who leads
  it, what it needs from the room and how long it has. _Leads the eye_: the items, the decision's solid pill first.
  _Parts_: a header line (the meeting and its date, its length) over a hairline; a title; a quiet header row (Item,
  Lead, Needs, Time); four rows over hairlines, each a quiet number, the item in bold, the lead's initials in a
  tinted disc and their name, what the item needs as a pill (the first solid in the accent, Decide; the second and
  fourth tinted, Discuss and Agree; the third outlined, Update) and its minutes. _When_: a meeting with owners and a
  decision; a talk's running order is an Agenda, the meeting's goal alone is Why We're Here (Intro).
- **Objectives** (`slide-objectives`). _Purpose_: what the audience will be able to do by the end. _Leads the eye_:
  the lead-in sentence set large, read straight into each outcome. _Parts_: an eyebrow; the lead-in ("By the end of
  this session you will be able to") in display type down the left; down the right three outcomes, each a tick in an
  accent disc, the outcome in bold starting with a verb and a quiet line on what it means, hairlines between. _When_:
  a course, workshop or training; not the running order (Agenda).
- **Contents** (`slide-contents`). _Purpose_: the chapters of a long deck or report, so a reader can find their way.
  _Leads the eye_: the word Contents, then the chapter numbers. _Parts_: the title set large at the top left and a
  quiet line naming the deck at the foot of the left column; six chapters in two columns of three to the right,
  each over a hairline: its number in bold display type, its name in bold and a quiet line on what it covers. On a
  4:3 slide the title and the line sit across the top and the chapters take the full width under them. _When_: a
  deck or report of five or six chapters, read rather than presented; a talk's timed parts are an Agenda.
- **Time Plan** (`slide-time-plan`). _Purpose_: how a session's time is spent, in proportion. _Leads the eye_: one
  bar across the slide, its longest block solid in the accent. _Parts_: a header line (the session and where, its
  length) over a hairline; a title; a bar of four blocks, each as wide as its minutes (drawn 15, 40, 20 and 15 of
  90), its minutes set in it, the longest solid and the rest tinted; under each block its name in bold and a quiet
  line. _When_: a workshop or session whose split of time matters; the blocks are drawn for the sample's minutes, so
  a different split resizes them by hand. A list of timed parts is an Agenda.
- **Programme** (`slide-programme`). _Purpose_: a programme over several days or weeks: each one's theme and
  sessions. _Leads the eye_: the three week pills, read across in order. _Parts_: an eyebrow and a title; three
  columns, each its week in an accent pill, its dates in the quieter ink, its theme in bold display type and three
  sessions over hairlines. _When_: a course, an onboarding or a launch plan over days or weeks; one day's hours are a
  Schedule, dated milestones a Timeline (Time).

They replace the Agenda slides that scored 3 to 5 out of 10 (Agenda Grid and Agenda and Image, ids
`slide-agenda-grid` and `slide-agenda-image`, and the old builds of Agenda and Objectives: six small timed items, and
three numbered cards). Agenda and Objectives keep their ids, since their jobs are the same; a slide placed from any
of the old ones keeps its elements as they are, and one placed from a removed id adds a Key Points slide after
it and is refused by id (`layout_unknown`) naming the closest, as the old Intro ones are.

### Content

The everyday explaining slides (Work Tracker 1730): points, ideas in columns, a statement with its support, questions
and answers, a term defined, tips and a picture explained part by part. Each does one explaining job, led by one
thing, in the Intro slides' parts: the theme's ink, the quieter ink, hairlines between rows, the accent on a shape (a
dot, a numbered disc, a marker), and display type that steps down on a 4:3 slide. The sample words tell one story,
Fieldwork's new first week for customers. Picked from three directions each
([design canvas](https://claude.ai/artifact/ENb5hWpR1aAkforYYG9srR)); each scored 8/10 or more in the real renderer,
light and dark, 16:9 and 4:3.

- **Key Points** (`slide-key-points`). _Purpose_: the everyday slide that makes a claim and gives the points behind
  it; the title-and-content layout Add Slide starts on after an Intro slide. _Leads the eye_: the claim, set large in a
  left column. _Parts_: an eyebrow (quieter), the claim, a lead (quieter) at the column's foot; down the right four points, each
  an accent dot, the point in bold and a line of why in the quieter ink, hairlines between them. _When_: two to four
  points that back one claim; not points that are steps (Steps), figures (Data) or two sides (Detail).
- **Three Ideas** (`slide-three-ideas`). _Purpose_: three ideas of equal weight, each explained in a sentence or two.
  _Leads the eye_: the title, then the three numbers along the foot. _Parts_: an eyebrow and a title across the top;
  three columns along the foot, each a large number in the quieter ink over a hairline, the idea in bold and a
  paragraph. _When_: three parallel ideas, principles or reasons; not a sequence (Steps).
- **Statement and Support** (`slide-statement-support`). _Purpose_: one sentence that matters, held up by three short
  reasons. _Leads the eye_: the statement, set very large on the left. _Parts_: an eyebrow, the statement and its source
  at the foot (quieter); on the right a soft card holding three supports, each a small label (The evidence, The cause,
  The change) over a sentence, hairlines between. _When_: a claim the room should believe, with its evidence; a
  sentence alone is a Key Takeaway (Highlights).
- **Questions and Answers** (`slide-questions-answers`). _Purpose_: answer the questions an audience asks, each in a
  sentence or two. _Leads the eye_: the title, then the questions. _Parts_: an eyebrow and a title; three rows under
  hairlines, each an accent dot and the question in bold on the left, its answer in the quieter ink on the right.
  _When_: objections or common questions; not a question put to the room to vote on (Opening Question).
- **Key Idea** (`slide-key-idea`). _Purpose_: define one term or concept the rest of the talk relies on. _Leads the
  eye_: the term, set huge. _Parts_: an eyebrow, the term and its definition as one large sentence on the left; a soft
  card on the right holding an example and why it matters, each a small label over a sentence, a hairline between.
  _When_: a word or idea the audience must share before going on; not a list of terms.
- **Tips** (`slide-tips`). _Purpose_: practical advice, four things to do and why. _Leads the eye_: the title on its
  panel, then the numbered tips. _Parts_: a panel in the theme's fill to the slide's left edge, full bleed, holding an
  eyebrow, the title and where the tips come from (quieter); four tips down the right, each a numbered accent disc,
  the tip in bold and a line of why in the quieter ink. _When_: advice, habits or dos; not steps in an order (Steps).
- **Walkthrough** (`slide-walkthrough`). _Purpose_: explain a screenshot, diagram or photo part by part. _Leads the
  eye_: the picture and its numbered markers. _Parts_: an eyebrow and a title over a picture on the left three-fifths,
  three numbered accent markers on it; down the right the three notes, each a numbered accent disc, the part's name in
  bold and a line on what it does. The markers start where the sample picture has room and are moved onto the parts of
  the real picture; empty, the frame's face sits below the top markers and left of the lower one. _When_: a product screen, a map or a diagram with three parts to point at; a picture that needs no
  pointing is a Media slide.

They replace the Content slides that scored 2 to 4 out of 10 (Title and Bullets, Two Columns, Image and Text, Three
Points, Four Ideas, Title Only and Sidebar Title, ids `slide-bullets`, `slide-two-columns`, `slide-image-text`,
`slide-three-points`, `slide-four-ideas`, `slide-title-only`, `slide-sidebar-title`). A slide placed from one keeps
its elements as they are; Add Slide after it starts on Key Points, and an agent or a draft asking for one by id is
refused (`layout_unknown`) naming the closest. The template decks that used Three Points (Product Launch) and Four
Ideas (Workshop) use Three Ideas and Tips.

### Highlights

The slides that make one thing land (Work Tracker 1731): a figure, a quote, a customer's proof, the takeaway, news,
who backs you, and a change from before to after. Each is led by one thing set as large as the slide takes, in the
Intro slides' parts: the theme's ink, the quieter ink, hairlines doing a job, the accent carried by a shape (a pill, a
disc), never by coloured words, which a theme cannot re-ink, and display type that steps down on a 4:3
slide. A figure is set as large as one line of it fits its box (`figureTextScale`: a bold figure's widest mean advance,
0.72 of its size, and the room the canvas keeps inside the box), so a longer one is set smaller rather than broken
across lines; at a headline's 0.6, Big Number's £4.2m lost its m on a 4:3 slide. No layout draws sample data as shapes a text fill cannot change (bars, rings): every figure is words. The
sample words tell one story, Fieldwork's 2026 year and its customers. Picked from three directions each
([design canvas](https://claude.ai/artifact/JwRYr2xqgEWadBEKQ433o4)); each scored 8/10 or more in the real
renderer, light and dark, 16:9 and 4:3, on the Default scheme and Ocean.

- **Big Number** (`slide-hero-number`). _Purpose_: one figure that must land, how it moved and why. _Leads the eye_:
  the figure, set enormous at the top left. _Parts_: an eyebrow (what it counts and when, quieter); the figure; an
  accent pill with how it moved, beside where it came from (quieter); on the right, under a small label (Why it
  moved), the reason in bold and a line in the quieter ink; a hairline over the source at the foot. _When_: one
  headline figure; not several of equal weight (Data).
- **Quote** (`slide-pull-quote`). _Purpose_: someone else's words make the point. _Leads the eye_: the quote, set
  large in regular weight over up to four lines. _Parts_: a quote mark in an accent disc; the quote; a hairline over
  who said it (the name in bold over the role, quieter) and where it was said, set right (quieter).
  _When_: one person's words; a customer's words with results are a Customer Story, a quote beside a photo is Quote
  and Picture (Media).
- **Customer Story** (`slide-customer-story`). _Purpose_: proof from one customer, their words and what they got.
  _Leads the eye_: the two results, set large on a card, then the words. _Parts_: an eyebrow (Customer story and the
  customer); their words; at the foot who said it (name in bold over the role); on the right a soft card holding two
  results, each a figure in display type over a quiet caption, a hairline between. _When_: a testimonial with
  outcomes; words alone are a Quote. Neither carries a portrait: a layout with a picture frame is not offered to a
  drafted deck, and the words are what these slides are for.
- **Key Takeaway** (`slide-key-takeaway`). _Purpose_: the one thing to remember from a section, a statement, and
  what follows from it. _Leads the eye_: the takeaway, one sentence set very large across most of the slide.
  _Parts_: an accent pill naming it (Key takeaway); the takeaway; a hairline over one line of "So what" in bold, the
  consequence, and where in the deck set right (quieter), all three sharing its top. _When_: closing a part or making one sentence land; a statement with
  three reasons is Statement and Support (Content).
- **Announcement** (`slide-announcement`). _Purpose_: news (a launch, a change, a date), said once and loud. _Leads
  the eye_: the news, set huge and centred. _Parts_: an accent pill (New) centred at the top; the news; one centred
  line of what it is (quieter); a hairline over three centred facts (who it is for, the price, when), each a quiet
  label over its value in bold. _When_: telling the room something new; not opening the deck (Cover).
- **Trusted By** (`slide-trusted-by`). _Purpose_: social proof: how many use it, how they rate it, and who. _Leads
  the eye_: the count, set huge on the left. _Parts_: an eyebrow (Trusted by); the count; what they do, in bold; the
  rating in an accent pill and how many rated it (quieter) just under it; on the right six customer names as quiet
  bold wordmarks in two columns, each set just under its hairline. _When_: who backs you, by name; names are words, so an
  agent writes them, and a picture can replace any.
- **The Change** (`slide-change`). _Purpose_: one change that lands, where it was and where it is now. _Leads the
  eye_: the after figure on its card. _Parts_: an eyebrow and the change as a headline over two lines; then before (a
  small label naming the side and the unit, BEFORE · DAYS TO CLOSE, the figure in display type in the quieter ink,
  and a line of how), an accent arrow disc, and after (the same, in full ink) on a soft card, the band set midway
  down the room under the headline. The two sides are as wide as each other, and both figures take one size, set so
  five characters fill a side (`figureTextScale` of five), so the figures written in (`£1.2m` and `£300k`, `120` and
  `45`) keep the sample's size, and a longer one shrinks both sides together. _When_: one measure that moved;
  several are Data, two photos of before and after are Media's Before and After.

They replace the Highlights slides that scored 4 to 6 out of 10 (Statement, Key Takeaway, Quote, Testimonials, Logo
Strip, Big Number and Number and Picture, ids `slide-statement`, `slide-takeaway`, `slide-quote`, `slide-testimonial`,
`slide-logos`, `slide-big-number`, `slide-stat-image`). A slide placed from one keeps its elements as they are; Add
Slide after it starts on the title-and-content layout ([A new slide's layout](#a-new-slides-layout)), and an agent or
a draft asking for one by id is refused (`layout_unknown`) naming the closest. Template decks that used Key Takeaway
(Board Update, Workshop Kickoff and Class Lesson) now use the new Key Takeaway.

### Media

The slides a picture leads (Work Tracker 1732): a photo, a product, a screen, a set of photos, a change or a sequence of
moments. Each does one picture job, led by its picture, with the words in the theme's ink, the quieter ink, hairlines
and the accent on a shape, as the Intro slides are. A picture set to the slide's edges reaches exactly its bleed. Words
set over a picture (a headline, a caption) carry their own near-white ink on a dark scrim of their own, so they read
on any picture in any theme and on either half. Each picture frame starts empty when placed, ready for the author's
own (the gallery tile shows the sample landscapes of [Layouts](#layouts)), and the layout reads as
finished around an empty frame. Where the layout lays words over a frame, the frame names the part it leaves clear
(`emptyFaceArea`, [Images](../009-elements/images.md) "Placeholder rendering", set by the kit's `faceClear`), so the
empty frame's **No image yet** and **Select Image** sit there, seen and pressable, never under the words; a test
holds every slide layout to it on both page shapes. Display type steps down a size on a 4:3 slide. Picked from three designs each
([design canvas](https://claude.ai/artifact/2swwkZNTZpbqsg715QkyzA)); each scored 8/10 or more in the real renderer,
light and dark, 16:9 and 4:3. The sample words follow Fieldwork's site inspectors and their new tablet.

- **Full Bleed Photo** (`slide-full-bleed-photo`). _Purpose_: let one photo make the point: a place, a moment, a
  mood. _Leads the eye_: the picture, filling the slide to its edges, then the headline. _Parts_: the picture; a dark
  scrim panel from the lower left edge holding an eyebrow (place and date), the headline set large and a line under
  it, all in near white; a credit on a scrim chip at the top right. Empty, the frame's face sits beside the panel on
  a 16:9 slide and above it on a 4:3 one, below the credit. _When_: one strong photo and few words; not
  when the photo needs explaining (Photo and Words).
- **Photo and Words** (`slide-photo-words`). _Purpose_: say what a photo shows. _Leads the eye_: the picture, then
  the title beside it. _Parts_: the picture filling the left two-fifths to the slide's edges; beside it an eyebrow
  (quieter), the title, a paragraph (quieter) and, over a hairline at the foot, three labelled facts (Where, When,
  Who). _When_: a photo with a story to tell in a few sentences; not several photos (Photo Gallery).
- **Photo Gallery** (`slide-photo-gallery`). _Purpose_: show a set of related photos, each named. _Leads the eye_:
  the large picture, then the two beside it. _Parts_: an eyebrow and a one-line title; one large picture on the left
  and two stacked on the right, each with a numbered caption on a scrim strip along its foot; an empty frame's face
  sits above its strip. _When_: three photos of
  one subject; not photos in time order (Photo Story) or two states compared (Before and After).
- **Product Shot** (`slide-product-shot`). _Purpose_: present a physical product. _Leads the eye_: the product, then
  its name. _Parts_: an accent pill (what is new), the product's name set huge, a pitch (quieter) and, over a hairline
  at the foot, three labelled specs; on the right a soft panel holding the product's picture, fitted whole (contain)
  so a cut-out product sits on the panel. _When_: one product to launch or sell; not a software screen (Screenshot).
- **Screenshot** (`slide-screenshot`). _Purpose_: show a software screen or a page of the product. _Leads the eye_:
  the screen, rising from the slide's foot in a window frame. _Parts_: an eyebrow and the title, centred; a window
  frame in its own dark slate (three dots in its bar) holding the screenshot, its sides inside the margins and its
  foot running to the slide's bottom edge. _When_: a feature, a page or a release; not a physical product (Product
  Shot), and not a screen whose parts need notes (Walkthrough, Content).
- **Before and After** (`slide-before-after`). _Purpose_: compare two states of the same place or thing. _Leads the
  eye_: the two pictures side by side, then the After label. _Parts_: an eyebrow and the title; two pictures of equal
  size, a Before label on a scrim pill and an After label on an accent pill at their top left; over a hairline at
  the foot three results, each a figure in display type and a quiet caption (two lines' room on a 4:3 slide, where
  a caption wraps, the pictures a little shorter to make it). _When_: a change with a before and an
  after; not two options to choose between (Detail).
- **Photo Story** (`slide-photo-story`). _Purpose_: tell what happened in order, one picture per moment. _Leads the
  eye_: the three pictures in a row, read left to right along the rail under them. _Parts_: an eyebrow and the title;
  three pictures; a hairline rail across the slide with an accent dot under each picture; under each dot its time in
  bold and a caption (quieter). _When_: a day, a visit or a process told in photos; not photos with no order (Photo
  Gallery).

They replace the Media slides that scored 4.5 to 6 out of 10 (Text and Picture, Picture and Text, Hero Picture, Full
Image, Picture Band, Picture and Card, Quote and Picture, Two Pictures, Three Pictures and Picture Mosaic, ids
`slide-split-image-right`, `slide-split-image-left`, `slide-hero-image`, `slide-full-image`, `slide-image-band`,
`slide-image-side-card`, `slide-quote-image`, `slide-two-images`, `slide-three-images`, `slide-image-mosaic`). A
slide placed from one keeps its elements as they are; its stored layout names a layout no longer in the catalogue,
so Add Slide after it starts on the title-and-content layout ([A new slide's layout](#a-new-slides-layout)), and an
agent or a draft asking for one by id is refused (`layout_unknown`) naming the closest.

#### Posters and social graphics

Media also holds the slides where display type is the picture (Work Tracker 1765): a slide made to be printed, posted
or shown as one graphic rather than talked over. Each does a job no Highlights slide does: Highlights make one thing
land inside a talk (a figure explained, a quote cited, news told to the room), a poster is the thing itself, a page to
share. They follow the Media slides after the photo ones, in the same parts, plus two of their own from the slide kit:
**poster type** (`posterType`, display sizes past the slides' own, named in `POSTER_TYPE`: a headline set at 22 units,
a figure or a name as large as one line of it fits its column with a fifth to spare (`posterFigure`), each a step
smaller on a 4:3 slide) and the **accent field** (`accentField`:
a full-bleed panel in the theme's Bold colour, square-cornered, no border, its words in near white, `onAccent`), which
carries the accent where a photo layout carries a picture (its lesser words too, smaller and lighter in weight but never
faded: a theme's accent in its dark half holds white words to 4.5:1 with nothing to spare; and a rule over it near
white, `onAccentRule`). No poster draws a word-less bar or sample data as shapes; every
word is a text slot an agent can fill. Only Picture Poster has a picture frame, so the others are offered to a drafted
deck. Slide pages come in 16:9 and 4:3 only, so there is no square or 4:5 slide: each poster is judged on 4:3 as the
closest to a social post's shape, and Social Post lays its post in the square at the slide's middle, so a square crop
of the slide is the post. Picked from three designs each
([design canvas](https://claude.ai/artifact/Qk53rdogucbUNo7VaP9Fti)); each scored 8/10 or more in the real renderer,
light and dark, 16:9 and 4:3, on the Default scheme and Ocean. The sample words follow Fieldwork's spring campaign,
its tablet's launch and its Field Day.

- **Headline Poster** (`slide-poster-headline`). _Purpose_: one line as the whole page: a campaign line, a manifesto,
  a rallying cry. _Leads the eye_: the headline, set at poster size from edge to edge over up to three lines. _Parts_:
  a header line (who and the campaign on the left, an issue on the right, quieter) over a hairline; the headline; a
  hairline over a quiet sign-off line and where to find you in an accent pill. _When_: a line that needs no
  explaining; one to explain to a room is a Key Takeaway (Highlights).
- **Number Poster** (`slide-poster-number`). _Purpose_: one number and what it means, as a graphic. _Leads the eye_:
  the figure, in near white on an accent field from the left edge across most of the slide. _Parts_: on the field what
  it counts (quieter) and the figure, as large as one line of it fits; beside it, on the page, what it means in one
  bold sentence, and a hairline over its source. _When_: a figure to share or print; one to explain (how it moved,
  why) is a Big Number (Highlights).
- **Picture Poster** (`slide-poster-picture`). _Purpose_: a poster for an exhibition, an event or a campaign, a
  picture and display type together. _Leads the eye_: the picture across the top to the slide's edges, then the title
  under it. _Parts_: the picture; the title at poster size; a column beside it of two labelled facts (When, Where);
  a hairline over a quiet line. Empty, the frame's face sits in the picture's middle, clear of the words.
  _When_: a picture and a name to put up; a photo that speaks with a caption is a Full Bleed Photo.
- **Quote Card** (`slide-quote-card`). _Purpose_: someone's words as a graphic to share. _Leads the eye_: the words,
  in near white on an accent field to every edge, beside a huge quote mark. _Parts_: the field; the mark (a text, so a
  theme's font draws it), set at the kit's mark size (68 units, 50 on a 4:3 slide) and hanging in a column of its own
  at the left; the words in bold beside it; a thin near-white rule over who said it (name in bold, role quieter) and
  where to find you, set right. _When_: a quote to post or print; one cited inside a talk is a Quote (Highlights).
- **Launch Poster** (`slide-poster-launch`). _Purpose_: say something is out, when, and where to get it. _Leads the
  eye_: the name, set colossal at the foot. _Parts_: an Out Now accent pill, the date (quieter) and the address set
  right across the top over a hairline; a line on what it is (quieter); the name, held to the foot with the room above
  it open, two lines' room so a longer name wraps upward. _When_: a launch to post or print; news told to the room,
  with its facts, is an Announcement (Highlights).
- **Social Post** (`slide-social-post`). _Purpose_: one post of a series (a tip, a lesson, a fact) to share as a
  square. _Leads the eye_: the post, on an accent field filling the square at the slide's middle, top to bottom
  edge. _Parts_: in the square the series and its place (Tip 3 of 5, quieter), the post in bold display type and the
  address; outside it, quieter, the series' name and the account at the left, the count and what comes next at the
  right, so the slide reads as a post in context and a square crop is the post alone. On a 4:3 slide the sides hold
  less room, so their words are set smaller. _When_: a carousel or a social series; one point to make in a talk is a
  Key Takeaway.
- **Event Card** (`slide-event-card`). _Purpose_: save the date: what the event is, when and where, and how to book.
  _Leads the eye_: the day, set huge in near white on an accent field from the left edge, then the event's name.
  _Parts_: on the field Save the Date (quieter), the day, the month, the weekday and year (quieter); beside it an
  eyebrow, the event's name in poster type (two lines' room, the name and its year), two labelled facts (When, Where)
  between hairlines, a quiet line and how to book in an accent pill. _When_: an event or a deadline to announce; a day's timetable is a Schedule (Agenda).

### Data

The slides that show numbers (Work Tracker 1733): a chart that proves one point, a trend against its benchmark, three
headline figures, goals against their targets, a ranking, a share of a whole and a table of figures to read. Each does
one data job, its headline stating the insight (what the numbers say, never only what they are), in the Intro slides'
parts: the theme's ink, the quieter ink, hairlines, the accent on a shape (a pill) and display type that steps down on
a 4:3 slide. Charts are real chart elements an author edits in Data, never drawn shapes, with their text sized for the
room (the chart's Text Size set so its axis and category labels stand about three units of the slide tall). A chart is
**highlighted** by colour: the mark the headline is about keeps the theme's chart colour, and the marks that are context
take a quiet slate of their own (a per-datum colour, `#8a98ac`; a share's smaller parts step lighter, `#b4bfcd` and
`#d5dce5`), so the eye lands on the one that matters and a theme change still re-colours it; the chart draws the slate
adapted to the page as it draws any series ([Charts adapt as they are drawn](#charts-adapt-as-they-are-drawn)). Every
Data slide names its source in a quiet line at its foot. Picked from three directions each
([design canvas](https://claude.ai/artifact/8N1vscvHwYQGhZd76z2dzf)); each scored 8/10 or more in the real renderer,
light and dark, 16:9 and 4:3. The sample figures tell one story, Fieldwork's second quarter of 2027.

- **Chart and Headline** (`slide-chart-headline`). _Purpose_: one chart that proves one point. _Leads the eye_: the
  column in colour, then the headline. _Parts_: down the left third an eyebrow (quieter), the headline and, over a
  hairline at the foot, the figure that sums the chart up in display type and what it counts (quieter); a column chart
  filling the right, its value over each column, the last (the one the headline is about) in the theme's chart colour
  and the rest in the slate, the source under it. _When_: one series that makes one point; not a trend read against a
  benchmark (Trend and Benchmark) or things ranked (Ranked Bars).
- **Trend and Benchmark** (`slide-trend-benchmark`). _Purpose_: show how a measure moved over time against a
  benchmark: the same months last year, the plan or a target. _Leads the eye_: the coloured line pulling away from the
  slate one. _Parts_: an eyebrow and the headline; straight under them a line chart with its value axis over the data
  rather than from zero (`chartAxisFromData`, so the gap between the lines reads) and its key under it, the measure
  in the theme's chart colour and the benchmark in the slate; beside it, behind a thin upright rail, three labelled
  figures (a figure in display type over a quiet label saying what it counts: where the measure stands, its move
  against the benchmark in points, "−1.4 pts" / "On last June", and what that is worth); the source. _When_: a measure and what it is judged against;
  one series alone is a Chart and Headline.
- **Three Numbers** (`slide-three-numbers`). _Purpose_: three headline figures of equal weight and how each moved.
  _Leads the eye_: the three figures, set very large along the foot. _Parts_: an eyebrow and the headline; three
  columns, each over a hairline: the figure, what it counts in bold, how it moved in a tinted pill, in words (▲ 61% ON Q1, so it is a line to write, never a figure slot) and a note
  (quieter); the source. _When_: three figures that together make the headline's point; one figure is a Big Number
  (Highlights), goals with targets a Goal Scorecard.
- **Goal Scorecard** (`slide-goal-scorecard`). _Purpose_: a regular check of four goals against their targets.
  _Leads the eye_: the one goal off track, its status a solid accent pill among tinted ones. _Parts_: an eyebrow and the
  headline (how many are on track); a quiet header row (Goal, So far, Against the year's target, Status); four rows over
  hairlines, each the goal in bold, the figure so far in display type, a progress bar filled to its share of the target
  (the theme's own bar, its fill in the accent on a light page and a dark one, with no percentage of its own:
  `progressHidePercent`, the figure and the target beside it say how far) and the target in words (out of 60k, quieter), and its
  status in a pill: tinted when on track, solid in the accent when behind. The rows stop short of the slide's foot, so a
  deck's corner ornament there stays clear of the last pill. The solid pill is the last row's, so the goal behind goes last (a deck orders its goals so). _When_: goals with targets, read each month or
  quarter; figures with no target are Three Numbers.
- **Ranked Bars** (`slide-ranked-bars`). _Purpose_: things ranked by one measure, the leader named. _Leads the eye_: the
  leader's bar, in colour at the top. _Parts_: down the left an eyebrow naming the measure, the headline naming the
  leader, a lead saying why (quieter) and the source at the foot; a horizontal bar chart down the right, ranked, each bar
  named on its axis and its value at its end, the leader in the theme's chart colour and named in bold (the chart's
  highlighted mark, pie-chart.md), the rest in the slate. _When_:
  up to eight regions, products or teams compared on one measure; a change over time is a Chart and Headline.
- **Share of Total** (`slide-share-of-total`). _Purpose_: the parts of a whole, one part leading. _Leads the eye_: the
  share set large in the doughnut's hole, then its part in colour. _Parts_: a doughnut down the left, the leading part in
  the theme's chart colour and the others in stepping slates, the chart's own key under it, the share and its name set
  in the hole; down the right an eyebrow, the headline, a lead (quieter) and, over a hairline at the foot, three labelled
  facts and the source. _When_: up to five parts of one whole; more parts compare better as Ranked Bars.
- **Table of Figures** (`slide-figures-table`). _Purpose_: exact figures the room reads up close. _Leads the eye_: the
  headline, then the picked-out column. _Parts_: an eyebrow and the headline; a table under them read as rows: a hairline
  between rows and no column rules or frame (`tableRules: 'rows'`), a quiet header row (a step smaller, bold, no band),
  roomy cells (the large padding), its rules running margin to margin, names down the left and figures set right, in slide-sized type, the column the headline is about in a
  soft wash of the theme with its figures in bold (`highlightColumn`), and a figure below zero (the one that misses)
  in bold too; the source. _When_: a few rows of figures that must be read exactly;
  plans compared feature by feature are a Pricing Table (Detail).

They replace the Data slides that scored 3 to 6 out of 10 in the real renderer (Three Big Numbers, Key Stats, Chart
Story, Big Chart, Chart and Insights, Goals Progress, KPI Dashboard and Market Share, ids `slide-three-stats`,
`slide-key-stats`, `slide-chart-story`, `slide-big-chart`, `slide-chart-insights`, `slide-goals`,
`slide-kpi-dashboard`, `slide-market-share`): small type, charts the size of a thumbnail, titles that named a topic
rather than a finding, and on a dark page grey figures and rings that sank into it. A slide placed from one keeps its
elements as they are; its stored layout names a layout no longer in the catalogue, so Add Slide after it starts on the
title-and-content layout ([A new slide's layout](#a-new-slides-layout)), and an agent or a draft asking for one by id
is refused (`layout_unknown`) naming the closest. The template decks that used them (Board Update, Launch Keynote and
Quarterly Review) use Three Numbers, Trend and Benchmark, Chart and Headline and Goal Scorecard, their figures
written large and on one line, so none is clipped and no ring's percentage sits on a figure of its own.

### Steps

The slides that show how something is done (Work Tracker 1734): a process at a glance, instructions to follow, a
funnel, a cycle, a decision, a checklist and who does what. Each does one of those jobs, led by one thing, its headline
saying what the process achieves, in the Intro slides' parts: the theme's ink and its quieter ink, hairlines doing a
job, the accent carried by a shape (a numbered disc, a tick, a pill) and display type that steps down on a 4:3 slide.
Connectors are the canvas's own arrows, pinned to the shapes they join, so moving a card keeps its arrow. Every
figure and every word is text an agent fills; no layout draws sample data as shapes sized to it (a funnel's bands
taper by a fixed step, never by its counts). The sample words follow Fieldwork, the inspection app, through one
report. Picked from three directions each ([design canvas](https://claude.ai/artifact/LwcVzCamHJBwdS65rgS7Ye)); each
scored 8/10 or more in the real renderer, light and dark, 16:9 and 4:3. A Steps slide is never a title slide for Add
Slide.

- **Four Steps** (`slide-four-steps`). _Purpose_: a process at a glance, four stages from start to finish, what
  happens in each and how long it takes. _Leads the eye_: the row of numbered accent discs on their rail, read left
  to right. _Parts_: an eyebrow and the headline (what the process achieves) on the left, the total time set right as
  a quiet label over a figure in display type; a full-width hairline rail with four numbered accent discs on it; under
  each disc the step's name in bold, a line of what happens (quieter) and its time in a tinted pill. _When_: three to
  five stages someone needs to understand, not do; steps the audience follows themselves are a How-To.
- **How-To** (`slide-how-to`). _Purpose_: instructions the audience follows themselves. _Leads the eye_: the numbered
  steps down the right. _Parts_: down the left an eyebrow, the title, a lead (how long it takes, quieter) and a soft
  card of what to have ready (a small label, three items each beside an accent dot); down the right five steps over
  hairlines, each its number in bold display type in the quieter ink, the instruction in bold and a hint (quieter).
  _When_: a set-up, a how-to or a procedure people will do; an overview of stages is Four Steps, advice with no order
  is Tips (Content).
- **Funnel** (`slide-funnel-stages`). _Purpose_: stages that narrow, how many reach each one and where the most are
  lost. _Leads the eye_: the worst drop, its share in a solid accent pill between two bands. _Parts_: down the left
  four soft bands, centred, each narrower than the one above by a fixed step, holding the stage's name (small, bold,
  quieter) over its count in display type; between bands the share that goes on, quiet, the worst one in the accent
  pill; down the right an eyebrow, the headline naming where people are lost, a lead and, over a hairline at the foot,
  the overall rate in display type, what it counts (quieter) and the source. _When_: a sign-up, sales or hiring
  funnel of four stages; things ranked by one measure are Ranked Bars (Data).
- **Cycle** (`slide-cycle-ring`). _Purpose_: stages that repeat, a loop that runs round on a rhythm. _Leads the eye_:
  the ring and its four numbered discs. _Parts_: a ring (a circle in the hairline's slate, no fill) on the left with
  four numbered accent discs at its quarters, clockwise from the top, and the rhythm set in its middle (a figure in
  display type over a quiet line, "2 weeks" / "each turn of the loop"); down the right an eyebrow, the headline and the four stages over hairlines, each
  its number in bold (quieter), its name in bold and a line of what happens (quieter). _When_: a process that loops
  (a sprint, a review cycle, a habit); one that ends is Four Steps.
- **Decision Flow** (`slide-decision-flow`). _Purpose_: how to decide: two questions that branch to three outcomes.
  _Leads the eye_: the first question, then its Yes. _Parts_: an eyebrow and the headline; down the left two question
  cards (soft, each a quiet number over the question in bold); from each an arrow right to its outcome, a tinted Yes
  pill on it, and an arrow down from each question with an outlined No pill: the first's No leads to the second
  question, the second's No to the last outcome; the outcomes down the right on outlined cards (a thin border in the
  hairline's slate, no fill), each its name in bold and what it takes (quieter). _When_: a choice made by
  answering questions in turn; options weighed side by side are Detail.
- **Checklist** (`slide-checklist`). _Purpose_: what must be done before a date, done and still open, the open ones
  leading. _Leads the eye_: the open checks in full ink with their solid accent due pills, then the count. _Parts_:
  down the left an eyebrow, the title (the question the list answers) and, over a hairline at the foot, the count
  done in display type ("5 of 7") and a quiet line; down the right seven checks over hairlines, each done one an accent
  tick disc, its words and when it was done in the quieter ink, each open one an outlined circle, its words in bold
  and its due date in an accent pill. _When_: a launch, go-live or event readiness check; actions with owners after a
  meeting are Actions and Owners (Closing).
- **Who Does What** (`slide-who-does-what`). _Purpose_: a process across the people or teams it passes between.
  _Leads the eye_: the cards stepping down through the lanes, joined by arrows. _Parts_: an eyebrow and the headline;
  four lanes across the slide between hairlines, each named on the left (the role in bold over where they work,
  quieter); four step cards (soft), one in each owner's lane, stepping down and to the right, each half as wide again as
  the step between them so the next card starts clear of the middle where its arrow leaves; each a numbered accent
  disc, the step in bold and when (quieter), joined in order by angled pinned arrows drawn unbroken over the lane hairlines (they don't route behind them). _When_: a handover between roles; one person's steps are Four
  Steps.

Every text of a Steps slide sits in a box more than 15% wider than its sample's words, so longer words typed in it wrap
or shrink inside its column instead of widening across a neighbour (canvas "Text sized to its words"). Each sample,
and a two-word name typed over a step's or a lane's name, fits its box at the layout's size on a 16:9 and a 4:3 slide:
the name boxes hold two lines, set to their foot, so a two-word name wraps rather than shrinking and a row stays one
size.

They replace the Steps slides that scored 3 to 4 out of 10 in the real renderer (Process, Process Flow, Funnel and
Cycle, ids `slide-process`, `slide-process-flow`, `slide-funnel`, `slide-cycle`): type too small to read across a room,
headings that named a topic, and a loop whose words were a footnote to its icons. A slide placed from one keeps its
elements as they are; its stored layout names a layout no longer in the catalogue, so Add Slide after it starts on the
title-and-content layout ([A new slide's layout](#a-new-slides-layout)), and an agent or a draft asking for one by id
is refused (`layout_unknown`) naming the closest. The template decks that used Process Flow use Four Steps (Launch
Keynote's Launch Plan, Workshop Kickoff's How It Runs) and Cycle (Class Lesson's water cycle).

### Time

The slides that show when things happen (Work Tracker 1735): a roadmap across quarters, a history of milestones, a
plan in horizons, a dated project plan, a countdown, key dates and a project's phases. Each does one of those jobs, led
by one thing, its headline saying what the dates mean (never only "Roadmap"), in the Intro slides' parts: the theme's
ink and its quieter ink, hairlines doing a job, the accent carried by a shape and display type that steps down on a 4:3
slide. Every date, span and figure is something an author edits: dates and times are text, a span is a bar they drag or
stretch, how far a workstream has got is a real progress bar's figure (`progressHidePercent`, the status beside it
says how it stands), and no shape is sized to a sample count. Two markers belong to these slides (slide kit,
`slide-layout-kit.ts`): **today** (or **we are here**), an upright line and a pill in the neutral slate preset, which
reads on a light page and a dark one alike, and a **milestone**, a diamond: solid in the accent for the big date,
slate for a gate passed, outlined for one to come. The sample words follow Fieldwork, the inspection app, through 2027. Picked from three directions each ([design canvas](https://claude.ai/artifact/S4VqTQnQvsBD84qs1E5gku)); each
scored 8/10 or more in the real renderer, light and dark, 16:9 and 4:3. A Time slide is never a title slide for Add
Slide.

- **Roadmap** (`slide-roadmap-lanes`). _Purpose_: what a team will deliver over the coming quarters, in parallel
  lanes, with today and the big date marked. _Leads the eye_: the solid accent bars of committed work, then the launch
  diamond. _Parts_: an eyebrow and the headline on the left, a key on the right (Committed, a solid accent swatch;
  Exploring, the dashed Outline preset; Shipped, a hairline outline); the quarters across (each its name in bold over
  its months, quieter) with an upright hairline at each quarter's start; three lanes between full-width hairlines, each
  named on the left (in bold over what it covers, quieter); in each lane its pieces of work as bars spanning their
  months, labelled, drawn by their state; today's marker through the lanes, its pill at their foot; the launch as an
  accent diamond under the lanes on an upright hairline, its name in bold and its date (quieter) set to its left.
  _When_: work in lanes over quarters or months; a plan with no dates is Now, Next, Later, one project's weekly
  schedule a Project Plan.
- **Milestones** (`slide-milestone-story`). _Purpose_: what has happened, a history in five dated milestones ending
  where we are now. _Leads the eye_: the headline, then the latest milestone's accent disc. _Parts_: down the left an
  eyebrow, the headline and, over a hairline at the foot, a figure that sums the story up in display type and what it
  counts (quieter); down the right the five milestones on an upright rail of hairline segments between outlined
  rings, each its year in bold (quieter), its name in bold and a line on it (quieter); the latest's year in full ink
  and its ring a solid accent disc. _When_: a history, an origin story or a track record; what is still to come is a
  Roadmap or Phases, photos in time order a Photo Story (Media).
- **Now, Next, Later** (`slide-horizons`). _Purpose_: a plan in horizons with no fixed dates. _Leads the eye_: the Now
  column on its soft card, its pill solid in the accent. _Parts_: an eyebrow and the headline (the order of the plan
  in words); three columns, each a pill naming the horizon (Now solid, Next tinted, Later outlined) over when it
  means (quieter), and three items in bold over hairlines; Now on a soft card, Later's items in the quieter ink, so
  certainty fades left to right. _When_: a roadmap whose later parts are not yet dated; dated work is a Roadmap.
- **Project Plan** (`slide-gantt-plan`). _Purpose_: a dated schedule of workstreams over weeks: how far each has got,
  today, the launch and what is late. _Leads the eye_: the late workstream's solid accent pill, then today's line.
  _Parts_: an eyebrow and the headline (where the plan stands); the weeks across, each its date (bold, quieter) over
  an upright hairline; five workstreams over hairlines, each its name in bold over its owner (quieter), a progress bar
  spanning its weeks filled to how far it has got, and its status at the right (quieter, or a solid accent pill when
  late); a launch row with an accent diamond on its date; today's marker through the rows, its pill at their foot.
  _When_: one project's weeks, with owners and progress; quarters across teams are a Roadmap, a project's few big
  stages Phases.
- **Countdown** (`slide-countdown`). _Purpose_: how long is left until one date, and what must happen first. _Leads
  the eye_: the number of days, set enormous. _Parts_: down the left an eyebrow, the days in display type, what they
  count down to as the headline, and over a hairline the date in bold and a line on it (quieter); down the right three
  gates over hairlines, each its date in a pill (the next one solid in the accent, the rest tinted), its name in bold and a line on it (quieter; the next one's can say how soon it is). _When_: a launch, an event or a deadline days or
  weeks away; several dates of equal weight are Key Dates.
- **Key Dates** (`slide-key-dates`). _Purpose_: a handful of dates the audience must remember, the next one first in
  the eye. _Leads the eye_: the next date's tile, solid in the accent. _Parts_: an eyebrow and the headline (what the
  next date means for them); four date tiles in a row, each the day in display type over its month in bold capitals,
  on a soft card or, for the next one, the accent (its words in near white, `ON_ACCENT`); under each the event in bold
  and a line on it (quieter). _When_: dates for a diary, deadlines or an event's key days; the timetable of one day is
  a Schedule (Agenda), one date to count down to a Countdown.
- **Phases** (`slide-phase-band`). _Purpose_: a project in four phases, their dates, the gates between them and the
  phase we are in. _Leads the eye_: the current phase, solid in the accent with its We Are Here marker. _Parts_: an
  eyebrow and the headline (where the project is); one band of four phases across the slide, each named on it, the
  ones done soft, the current one solid in the accent and the ones to come outlined; a gate diamond at each phase's
  end (slate when passed, outlined when to come); the We Are Here marker over the current phase; under each phase its
  dates in bold (quieter unless current) and what it delivers (quieter); a quiet line at the foot on what a gate is.
  _When_: a project's few big stages with dates; its weekly detail is a Project Plan, a process with no calendar Four
  Steps.

Every text of a Time slide sits in a box more than 15% wider than its sample's words, so longer words typed in it wrap
or shrink inside its column instead of widening across a neighbour, and each sample fits its box at the layout's size
on a 16:9 and a 4:3 slide.

They replace the Time slides that scored 3 to 5 out of 10 in the real renderer (Timeline, Milestones, Roadmap, Now,
Next, Later and Project Plan, ids `slide-timeline`, `slide-milestones`, `slide-roadmap`, `slide-now-next-later`,
`slide-project-plan`): type far too small to read across a room, headings that named a topic ("Roadmap", "How we got
here"), a roadmap of equal grey boxes and a plan whose bars carried their percentages in print a room cannot read. A
slide placed from one keeps its elements as they are; its stored layout names a layout no longer in the catalogue, so
Add Slide after it starts on the title-and-content layout ([A new slide's layout](#a-new-slides-layout)), and an agent
or a draft asking for one by id is refused (`layout_unknown`) naming the closest. The template decks that used them use
Now, Next, Later (Quarterly Review's Next Quarter) and Milestones (Team Welcome's Our Story).

### Design

The slides that show how ideas relate (Work Tracker 1736): a framework drawn as one big picture whose look is the point,
a priority matrix, three qualities meeting, a hub and its spokes, a scale between two poles, a strategy's pillars, a
formula and a structure. The category keeps the job both catalogues give it (how ideas relate: frameworks and diagrams),
so an assistant picking Design for a slide and for an infographic page means one thing; posters and bold statements are
Media and Highlights slides. Each does one of those jobs, led by one thing, its headline saying what the diagram means,
in the Intro slides' parts: the theme's ink and its quieter ink, hairlines doing a job, display type that steps down on a
4:3 slide and the accent carried by a shape, here always the one part the diagram is about. Words set over the solid
accent are near white (`ON_ACCENT`, slide kit `onAccent`); a Venn's circles are the theme's Soft preset (`tinted`), its
tint and thin border holding their edges on a dark page; and every line is a **link**, the canvas's own line pinned to
the shapes it joins with no heads (`link`, in the hairline's slate), so moving a box keeps its line. Every word is text
an agent fills; no layout draws a picture frame. The sample words follow Fieldwork, the inspection app. Picked from
three directions each ([design canvas](https://claude.ai/artifact/A4rgnP7UBzxGDyemBNBdbL)); each scored 8/10 or more in the real renderer, light and dark,
16:9 and 4:3, on the Default scheme and Ocean. A Design slide is never a title slide for Add Slide.

- **Priority Matrix** (`slide-priority-matrix`). _Purpose_: ideas sorted by two measures (the good they do and the work
  they take) into four quadrants, the ones to do first leading. _Leads the eye_: Quick Wins, solid in the accent.
  _Parts_: down the left an eyebrow, the headline (what to do first), a lead level with the lower row of quadrants and,
  over a hairline at the foot, where the ideas came from (a small label over a line in bold); on the right the effort
  across the top of the columns and the impact beside the rows, both small quiet labels; four quadrants, each its name in
  bold capitals, what to do with it (quieter) and two ideas in bold at its foot: Quick Wins solid in the accent, its
  words near white, Big Bets and Fill-ins on cards, Money Pits outlined and quieter. _When_: a prioritisation (effort and
  impact, urgency and importance); a ranking by one measure is Ranked Bars (Data).
- **Sweet Spot** (`slide-sweet-spot`). _Purpose_: where three qualities meet, and that one thing alone has all three.
  _Leads the eye_: the solid accent pill where the circles meet. _Parts_: down the left an eyebrow, the headline, a lead
  held to the foot of its box and, over a hairline, a figure in display type and what it counts (quieter); on the right
  three tinted circles overlapping, each quality named in bold in the part of its circle the others leave, a line under
  it (quieter), and the one thing in an accent pill at their middle. _When_: a positioning or a value proposition of
  three qualities; two options weighed point by point are Detail.
- **Hub and Spokes** (`slide-hub-spokes`). _Purpose_: one thing at the centre and the parts or people that rely on it.
  _Leads the eye_: the hub, a large solid accent disc naming the one thing. _Parts_: an eyebrow and the headline; the hub
  on the left with a quiet line under it; down the right five spokes over hairlines, each an outlined ring on a link from
  the hub (each leaving the hub at its own point, so the five fan out), the spoke's name in bold and what it does with the
  hub (quieter). _When_: a platform and its users, a team and who it serves, a product and its parts; things in an order
  are Steps.
- **Spectrum** (`slide-spectrum-scale`). _Purpose_: where options sit on one scale between two extremes, and where we
  sit. _Leads the eye_: our stop, a solid accent disc under a solid accent pill (We Sit Here). _Parts_: an eyebrow and the
  headline (what our place on the scale means); the two poles as small quiet labels at the scale's ends; a tinted track
  across the slide with five stops at even steps, each an outlined ring, its name in bold (quieter) and a line under it
  (quieter); ours larger and in full ink; over a hairline at the foot, what the scale says (quieter). _When_: a market or an approach placed between two extremes; scores to compare
  are Data, a plan over time Time.
- **Pillars** (`slide-pillars`). _Purpose_: a strategy on one slide: the aim as a roof, the pillars that hold it up and
  the foundation under them. _Leads the eye_: the aim, in display type on a roof of the solid accent, near white.
  _Parts_: an eyebrow; the roof across the slide holding the aim (the title); three pillars on cards, each its name in
  display type and two points in bold over hairlines; the foundation on an outlined band across them, a small quiet label
  and what everything rests on in bold. _When_: a strategy, a vision and its themes, a set of values with what they serve;
  points with no aim over them are Key Points (Content).
- **Formula** (`slide-formula`). _Purpose_: parts that add up to a result: this plus this plus this equals that.
  _Leads the eye_: the result, a tile in the solid accent. _Parts_: an eyebrow and the headline; three terms on cards,
  each its word in display type held to the card's foot, a plus between them and an equals before the result tile (drawn
  in the hairline's slate as strokes of one weight, a plus of two crossed and an equals of two level, so they are never a
  text slot nor a stray accent bar), its word near white; under each tile a line on it (quieter; the result's in bold). _When_: a recipe for an
  outcome, a product's ingredients, a value equation; parts done one after another are Four Steps (Steps).
- **Structure** (`slide-structure`). _Purpose_: who or what sits under whom: one lead over three groups and their parts.
  _Leads the eye_: the lead, on a card in the solid accent at the top. _Parts_: an eyebrow and the headline; the lead's
  card centred, a name in bold and a role (near white, the role lighter); three team cards under it, each its name in bold
  and who leads it (quieter), joined to the lead by links from its foot; under each team its two parts in bold over
  hairlines. _When_: an organisation, a programme and its workstreams, a product family; the people behind a piece of work, with
  photos, are Team (Closing).

Every text of a Design slide sits in a box more than 15% wider than its sample's words, or wraps within it, so longer
words typed in it wrap or shrink inside its column instead of widening across a neighbour, and each sample fits its box
at the layout's size on a 16:9 and a 4:3 slide.

### Detail

The slides that lay out detail to read up close (Work Tracker 1737): options weighed against criteria, two things head
to head, features in ticks and crosses, plans to choose from, a SWOT, a persona and a spec sheet. Each does one of those
jobs, led by one thing, its headline saying what the detail decides or shows (never only "Comparison"), in the Intro
slides' parts: the theme's ink and its quieter ink, hairlines doing a job, the accent carried by a shape (a pill, a
card, a tile, a dot) and display type that steps down on a 4:3 slide. Every value is text an agent fills; the feature
grid is one real table (`highlightColumn`, `tableRules: 'rows'`, tick and cross cells,
[comparison-tables.md](../009-elements/comparison-tables.md)) an author edits cell by cell; words over the solid accent
are near white (`ON_ACCENT`), so a dark page never re-inks them. The sample words follow Fieldwork, the inspection app.
Picked from three directions each ([design canvas](https://claude.ai/artifact/1sYBphwmVLsckRDwDqsY3h)); each scored
8/10 or more in the real renderer, light and dark, 16:9 and 4:3. A Detail slide is never a title slide for Add Slide.

- **Options Compared** (`slide-options-compared`). _Purpose_: three options weighed against the same criteria, the
  recommended one picked out. _Leads the eye_: the recommended option's soft column and its solid accent
  Recommended pill. _Parts_: an eyebrow and the headline (the decision and why, in words); the criteria down the left
  (bold, quieter); three options across, each named in bold over its column; four rows over full-width hairlines, each
  option's value in its column, the recommended column on a soft card running to the foot, its values in bold and a
  step larger. Every option's name has room for three lines, so a long name typed into any column wraps the same way. _When_: a choice between three options on four or so criteria; two things point by point are Head to
  Head, plans with prices Pricing Plans.
- **Head to Head** (`slide-head-to-head`). _Purpose_: two things set against each other point by point, the winner of
  each point marked and the score kept. _Leads the eye_: the headline, then the column of accent dots on the winning
  side. _Parts_: an eyebrow and the headline (who wins and the catch); the two names in bold either side of a centre
  spine, each with its wins under it (quieter for the loser); five rows over full-width hairlines, the point named in the
  middle (bold, quieter), the left value set right and the right value set left, the winner's in bold and the loser's
  quieter, an accent dot beside each winning value. The winners are drawn, not read from the words: the right side wins
  points 1, 2, 4 and 5 and the left side point 3, which the description and whenToUse say, so an agent fills the
  points in that order (or moves a dot and swaps the bold). _When_: two products, ways of working or before and after compared
  on a few points; three or more options are Options Compared.
- **Feature Matrix** (`slide-feature-matrix`). _Purpose_: features down the side and plans or products across in ticks
  and crosses, one column picked out. _Leads the eye_: the picked-out column's soft wash, then the headline. _Parts_:
  down the left an eyebrow, the headline (which column and why), a lead (quieter) and, over a hairline at the foot, a
  note on the prices (quieter); down the right one table: a quiet header row naming the columns, features down the
  left, tick and cross cells, the last row the price, read as rows (`tableRules: 'rows'`), the picked-out column in a
  soft wash with its words in bold (`highlightColumn`). _When_: up to six features across three or four plans or
  products; plans chosen by price and who they suit are Pricing Plans, figures read exactly a Table of Figures (Data).
- **Pricing Plans** (`slide-pricing-plans`). _Purpose_: plans to choose from, each a price, who it is for and what it
  includes, the recommended one leading. _Leads the eye_: the recommended plan's card, solid in the accent and taller
  than the others, its price in display type. _Parts_: an eyebrow (what the price counts) and the headline (the plan most
  choose and why); three plan cards, the others soft, each its name in bold, its price in display type, who it is for
  (quieter) and three things it includes, each beside a tick; the recommended card in the accent, its words and ticks
  near white, a Most Popular pill in near white on it. _When_: two to three plans or packages with prices; features in
  ticks and crosses are a Feature Matrix.
- **SWOT** (`slide-swot`). _Purpose_: strengths, weaknesses, opportunities and threats, helpful and harmful, inside and
  out. _Leads the eye_: the headline, then the two accent letter tiles (Strengths and the quadrant the headline names).
  _Parts_: an eyebrow and the headline (the edge and the risk in words); Helpful and Harmful over the two columns and
  In and Out beside the two rows (small bold capitals, quieter); four quadrants on a hairline cross, each a letter tile
  (S, W, O, T: two solid in the accent, two outlined), its name in bold and two or three points (quieter). _When_: a
  strategy review or a plan's starting point; effort against impact is a Priority Matrix (Design).
- **Persona** (`slide-persona`). _Purpose_: the person a product or service is for: who they are, in their own words,
  what they want and what gets in their way. _Leads the eye_: the portrait, then their words set large. _Parts_: a tall
  picture frame down the left; down the right an eyebrow, the name in display type, their role (quieter), a quote in
  bold set large, and over a hairline three labelled facts across (Goals, Frustrations, Needs from us: a small label in
  bold capitals, quieter, over a line in bold), then over a hairline a quiet line of facts about them. _When_: a user
  persona, a customer profile or a case of one person; a team of people is Team (Closing).
- **Spec Sheet** (`slide-spec-sheet`). _Purpose_: a product or a thing read up close: its name, its headline figure and
  its specifications. _Leads the eye_: the headline figure in display type, then the name. _Parts_: down the left an
  eyebrow, the name as the headline, a lead (quieter) and, over a hairline at the foot, the headline figure in display
  type and what it measures (quieter); down the right eight specifications in two columns, each over a hairline, its
  label in small bold capitals (quieter) over its value in bold. _When_: a product, a vehicle, a venue or a plan's
  terms with up to eight facts; facts compared across options are Options Compared.

Every text of a Detail slide sits in a box more than 15% wider than its sample's words, so longer words typed in it wrap
or shrink inside its column instead of widening across a neighbour, and each sample fits its box at the layout's size
on a 16:9 and a 4:3 slide.

They replace the Detail slides that scored 3 to 4 out of 10 in the real renderer (Comparison, Compare Two and Pricing
Table, ids `slide-comparison`, `slide-compare-cards`, `slide-pricing-table`): type far too small to read across a room,
headings that named a topic ("Two ways forward", "Choose your plan"), two equal grey cards with nothing leading and a
table of tiny print. A slide placed from one keeps its elements as they are; its stored layout names a layout no longer
in the catalogue, so Add Slide after it starts on the title-and-content layout
([A new slide's layout](#a-new-slides-layout)), and an agent or a draft asking for one by id is refused
(`layout_unknown`) naming the closest. No template deck used them. Team and Team of Three stayed in Closing, whose job
names the team, for its own card to rate (Work Tracker 1738 replaced them with Team).

### Closing

The slides a deck ends on (Work Tracker 1738): the bottom line and what to remember, one ask of the room, what happens
next and who owns it, the people behind the work, the floor opened for questions, where to go next, and the last
thanks with who spoke and where to find them. Each does one of those jobs, led by one thing, in the Intro slides'
parts: the theme's ink and its quieter ink, hairlines doing a job, the accent carried by a shape (a numbered disc, a
pill, a disc with a question mark or the speaker's initials) and display type that steps down on a 4:3 slide; words on the solid accent are in the Bold preset's own ink (a colour of a shape's own would drop the preset's solid fill). Every word is text an agent fills; a picture frame is used only on Team, whose job is its people's faces, round, so an empty one shows its Select Image face. Thank You marks the speaker with their initials instead, so a whole deck an assistant drafts (which never offers a layout with an empty frame) can end on it. The sample words follow Fieldwork, the
inspection app, at the end of its pilot review. Picked from three directions each
([design canvas](https://claude.ai/artifact/1V3NoiiY3Fgnxkuee5YHLT)); each scored 8/10 or more in the real renderer,
light and dark, 16:9 and 4:3. A Closing slide is never a title slide for Add Slide.

- **Takeaways** (`slide-takeaways`). _Purpose_: sum a talk up: the bottom line and three things to remember. _Leads
  the eye_: the bottom line, set in display type down the left. _Parts_: an eyebrow (In summary) and the bottom line
  over up to four lines; at the foot, over a hairline, where it was said (quieter); down the right three takeaways,
  each over a hairline, a number in a solid accent disc, the takeaway in bold and a note under it (quieter). _When_:
  near the end, to restate what the audience should keep; actions with owners are Actions and Owners.
- **The Ask** (`slide-the-ask`). _Purpose_: end on one ask of the room: a decision or an action, what it costs and by
  when. _Leads the eye_: the ask, set in display type across the slide. _Parts_: a solid accent pill naming the kind of
  ask (Decision needed) beside an eyebrow (who and when, quieter); the ask over up to three lines; a line of why (quieter), one gap under the ask on both page shapes; over a hairline three labelled facts across (the cost, the payback, the date), each a small label in bold
  capitals (quieter) over its value in bold display type. _When_: a pitch, a board paper or a talk that ends on a
  call to action; several actions are Actions and Owners.
- **Actions and Owners** (`slide-actions-owners`). _Purpose_: end a meeting with what happens next: each action, who
  owns it and by when. _Leads the eye_: the headline, then the first action's date in a solid accent pill. _Parts_: an
  eyebrow (when they were agreed) and the headline (what the actions add up to); Action, Owner and By over the
  columns (small bold capitals, quieter); four rows over hairlines, each its number (quieter), the action in bold, its
  owner and its date in a pill (the first solid in the accent, the rest outlined). _When_: the end of a meeting,
  a retro or a plan's next steps; one ask of the room is The Ask, a readiness check a Checklist (Steps).
- **Team** (`slide-the-team`). _Purpose_: show who did the work and who to ask about what. _Leads the eye_: the
  headline down the left, then the four faces. _Parts_: an eyebrow, the headline (what the team did) and a lead (quieter, its first line level with the top of the second row's photos) down the left; down the right four people two by two, each over a hairline a round photo frame and under it the name in bold, the role (quieter) and, under Ask about (small bold capitals, quieter), what to ask them in bold. _When_: a
  team, the people behind a project or who to go to; one person a product is for is a Persona (Detail), the speaker
  alone is a Speaker Intro (Intro).
- **Questions** (`slide-open-questions`). _Purpose_: open the floor, seeded with the questions the room is likely to
  have. _Leads the eye_: Questions? set very large down the left, under a solid accent disc holding a question mark. _Parts_: the disc, the title, how and where to ask (quieter) and, over a hairline at the foot, how long there is (quieter), so the column has a base; down the right You might be wondering (small bold capitals, quieter) over three questions in bold, each over
  a hairline. _When_: the Q&A after a talk; questions with their answers are Questions and Answers (Content).
- **Resources** (`slide-resources-grid`). _Purpose_: where to go next: four things to read, watch, use or join.
  _Leads the eye_: the headline, then the first resource's solid accent pill. _Parts_: an eyebrow and the headline
  (what the resources let them do); four resources two by two, each over a hairline a pill naming its kind (Guide,
  Video, Template, Community: the first solid in the accent, the rest outlined), its title in bold and its link
  (quieter). _When_: the end of a training, an onboarding or a talk with further reading; one link to act on is The
  Ask.
- **Thank You** (`slide-thank-you`). _Purpose_: the last slide: thanks, who spoke and where to find them. _Leads the
  eye_: Thank you, set huge across the top. _Parts_: the thanks and a line under it (quieter); over a hairline at the
  foot the speaker's initials in a solid accent disc, their name in bold and role (quieter), and two labelled facts (Email, Slides), each a small label (quieter) over its value in bold. _When_: the very last slide; open questions with
  prompts are Questions.

Every text of a Closing slide sits in a box more than 15% wider than its sample's words, or wraps within it, so longer
words typed in it wrap or shrink inside its column instead of widening across a neighbour, and each sample fits its box
at the layout's size on a 16:9 and a 4:3 slide.

They replace the Closing slides that scored 4 to 5.5 out of 10 in the real renderer (Summary, Call to Action, Next
Steps, Team, Team of Three, Contact, Questions, Thank You, Thank You and Image and Resources, ids `slide-summary`,
`slide-cta`, `slide-next-steps`, `slide-team`, `slide-team-three`, `slide-contact`, `slide-questions`,
`slide-closing`, `slide-thanks-image`, `slide-resources`): type too small to read across a room, headings that named a
topic ("Next steps", "Further reading"), nothing leading the eye and much of the slide empty. A slide placed from one
keeps its elements as they are; its stored layout names a layout no longer in the catalogue, so Add Slide after it
starts on the title-and-content layout ([A new slide's layout](#a-new-slides-layout)), and an agent or a draft asking
for one by id is refused (`layout_unknown`) naming the closest. The template decks that ended on one (Launch Keynote,
Quarterly Review, Team Welcome, Workshop Kickoff, Class Lesson and Board Update) end on The Ask, Questions or Team
with their own words.

Seventy-seven in all. Every one fits a 16:9 and a 4:3 slide inside its margins, every icon is one the catalogue draws,
and no two of its text boxes overlap on either shape.

**Full bleed.** A layout is built in the page's content box, and is told how far the page runs
past it (the margin, its **bleed**). A picture or panel set to the slide's edges reaches exactly that
far, square-cornered, so it meets the page's own edge; it never stops in the margin short of it, and
nothing else passes the margins. The words always stay inside them. Words a layout sets over a
picture (Full Bleed Photo) carry their own colours on a scrim of their own, so they read on any picture
in any theme.

## Page actions

From the page panel's footer. On an **article page** each action acts on its **whole article**
(every page of its flow, its writing, and the elements on its pages), and reads so: **Duplicate
article**, **Move article left / right**, **Delete article**. On a **slide page** they read
**Duplicate slide**, **Move slide left / right**, **Delete slide**.

- **Duplicate**: a copy of the page (size, orientation, background, a name with "copy") right
  after it, with a copy of every element on it (new ids; arrows pinned between copied elements stay
  pinned between the copies). Pages after it move along, their content with them. An article's
  copy is a new flow with a copy of its writing (new block ids) right after the article.
- **Move left** / **Move right**: swaps the page with its neighbour (a whole article counts as one
  neighbour); both sides' content moves with them. Disabled at the row's ends.
- **Delete page**: removes the page **and everything on it** (arrows pinned to it too); the pages
  after it close the gap. Deleting the last unit (the only page, or the only article) clears the
  tab (its pages, writing and elements, one edit) and brings Start Making Pages back
  ([Template starts](start-diagramming.md) "Start Making Pages").
- **Split Into Pages** (a Fit to Content page only): splits the page into one page per cluster of
  its content, nothing scaled ("Into pages" › "Split Into Pages"). Its icon button sits first in
  the action row, tooltip **Split Into Pages**.
- **Rename**: the panel's name field; empty clears the name.
- Each is one tab edit (one undo step, synced to everyone). At the page limit (**100** pages,
  `MAX_PAGES`) Duplicate is disabled (also when an article's copy would pass it), like
  Add page is absent; Move left / right are disabled at the row's ends.
- **A new page comes into view**: after Add page or Duplicate the view frames the new page. The caret's reveal
  in a new article page's title holds off until that glide lands: begun from where the view was, it pulled the view
  back to show only the page's edge, framing the page before it.
- **A delete never leaves you looking at nothing**: after Delete the view glides to the page
  after the deleted one (the first page of the article after it), so the next page takes its place, or to the
  one before (its last page, for an article) when the last page went, as it glides to a new page (instant under
  reduced motion).

## Arrows stay on one page

An arrow never joins two pages. An element (or arrow) is on the page its centre
lies on; one between pages is on none.

- **Drawing or moving an arrow's end**: the end pins to an element, or connects onto another
  arrow, only when that element or arrow is on the same page as the arrow's other end, or either
  is on no page. Elements on another page show no connection points and are passed over, so the
  end stays free where it is dropped.
- **Connect** (an arrow from a selected element to the next one clicked): clicking an element on
  another page draws no arrow and ends the connect.
- An arrow already joining two pages (made before this rule, in livediagram, or by an AI tool or a
  collaborator) stays as it is.

## Locking a page

Any page, of every kind (infographic, article, slide, flashcard), can be **locked**, so it stays as it
is while the rest of the tab is worked on.

- **Where**: a padlock button in the page's title bar, before its cog, for someone who may edit: **Lock page** while open, **Unlock page** (pressed, the
  padlock closed) while locked. Its label says **Locked** beside it on a desktop while locked.
  On a phone the bar has no padlock ("Beside the cog"): the cog sheet's actions row holds it instead, **Lock
  page** or **Unlock page**, and a locked page's sheet says to unlock it there.
  One edit, one undo, synced to everyone (the lock is the page's, not a person's).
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
  - **An article page**: locking any page of an article makes the article's writing read-only,
    holds its page count and zones as they are, and refuses the edits its pages share (turning,
    size, background, delete) from any of its pages. A page's name stays its own: another page's
    lock never holds it.
- **What a lock does not do**: pages around it can still be added, moved or deleted (its content
  moves with it as pages close up or open around it), and the tab's theme still applies to it.
  The lock is on the active tab's edits made here: an AI tool's or a collaborator's edit is not
  refused.
- **Telemetry**: `Tab · Changed · PageLocked` / `PageUnlocked`.

## Stacked infographics

A tab of infographic pages switched to stand as a **stack** (Stack Pages in Contents Options, "Stacked or side by
side"; they stand side by side by default) stands as a tab of flashcards does ([Flashcards](flashcards.md) "The
stack", "Flipping", "Getting around a stack"), rather than in a row side by side: the **page in front**, framed as any
page is, with the pages after it fanned out behind it (the same fan, `FLASHCARD_FAN`, each in its own background,
dimmer the further back) and pages before it not drawn. One stage serves both (`lib/flashcard-stack.ts`:
`stacksPages`, `cardInFrontOf`, `cardStageOf`, `flashcardStage`, `shownPagesOf`).

- **Only the page in front's elements show**: the elements are cut to the page in front (`PageClip` takes
  `shownPagesOf`), so a page behind shows its sheet in the fan and none of its content. The pages keep their places in
  the row underneath (an element belongs to the page it lies on, as ever). **A move stays on the page in front**: a
  box dragged toward its edge stops with its centre on the edge, half hanging off (that half clipped, as anything off
  a page is), however far the pointer goes and whatever it would snap to, so a drop never lands on a page hidden
  behind and vanishes (`keepCentreOn`, `apps/editor/hooks/canvas/boxed-drag-resolve.ts`). Short of the edge the move
  is left exactly as it came, so a move on a stack snaps and shows its guides as it does in a row, to what is on the
  page in front alone (Work Tracker 1499: a delta re-derived through the box's centre read as held on most frames,
  and snapping stopped on every stack). A box already off the page when the tab was stacked moves freely. To move content to another page, cut and paste it there.
- **Going to a page flips**: Contents, the arrow keys, a page just added or duplicated, a swipe or a pan let go
  toward a neighbour, and the page's own **Previous** and **Next** bring a page to the front by the flip, the leaving
  page pictured with its elements. A delete brings the page before forward; undo works as ever; a peer's edit to a page
  behind changes it in the fan, never the page in front.
- **Its own Previous and Next**: inside the page in front's bottom-right corner, 10 screen px in from its edges (as a
  card's sits in its corner; below the page it fell on the bottom-right cluster's row, which a framed page sits just
  above), held at one screen size (as the title bar is) in a small card like the title bar's: Previous, **Page 3 of 10**,
  Next (**Slide 3 of 10** on stacked slides, **Card 3 of 10** on cards; `PageStackNav`). For every role; not in zen or presenting; left out of
  exports. On a stack the cluster's page navigator is not shown ("Getting around the pages").
- **The wheel** pans up and down only on a stack ([Flashcards](flashcards.md) "The stack").
- The **title bar** and the **page label** are the page in front's alone; the **+ (Add Page)** sits beside the page
  in front, adds a page as Add Page does, and the new page comes to the front. **Zoom to fit** frames the page in
  front. **Alignment** keeps to the page anyway ("Snapping on a page"). Contents reorders a stack.
- **Exports** and **presenting** are unchanged: every page exports, and presenting shows each page in turn.
- Infographic pages and slides keep their row by default; an article always does.

## Stacked or side by side

How a tab's pages stand is the tab's own (`Tab.pageArrangement`: `stack` or `row`; absent, its kind's default, read
by `tabStacksPages` in `@livedocuments/document`): **flashcards stack; infographic pages and slides stand side by
side**, as before. Whatever the kind, the stack's Previous and Next, its flip and its up-and-down-only wheel follow
whether the tab stands as a stack, not its kind. **Stack Pages** in Contents Options (Stack Slides in a deck, Stack Cards in flashcards) switches it for the tab, for any kind but an article.

- **Not for an article**: an article's writing runs on from page to page, so it is read along the row; its Contents
  Options hold Collapse Contents alone, and a stored `stack` on an article's tab is ignored.
- One edit to the tab: one undo puts it back, and it syncs to everyone on the document as any tab setting does. An
  Editor's alone (on a tab not locked); Viewers and Participants see the tab as it was set.
- The page in view stays in view: switching to a stack brings it to the front; switching to the row leaves the view on
  it, its neighbours now beside it.
- Telemetry `Tab · Changed · PagesStacked` / `PagesSideBySide`.

## Getting around the pages

- **The view stays with its page**: a page put in or taken out before the page in view (a colleague's, or an article
  finding it needs another page) moves the view along with it, a glide under way too, so the page being read or written
  never slides off the screen. Pages reordered by hand are not followed.
- **A page's label zooms to it**: a press on the label fits that page in the view, as landing on
  the tab fits the page you were on: the page itself fills the view (below the Toolbar strip), whatever its
  shape, not a square around it.
- **The Map shows the pages**: each page's sheet in its own background (a picture as its tone) with a crisp outline,
  under the content, counted in the Map's bounds (so a tab of empty pages still has a Map), and
  each element inked for its page.
- **A page's label does not drag**: pressing it fits the page to the screen (a double press stays the
  rename), and that is all. Pages reorder in Contents (drag a row) or with the cog panel's Move left and
  Move right.
- **The label fits its page**: it truncates to the page's width on screen less the title bar's
  buttons, and hides when under 40 px.
- **Snapping to the pages**: while a move or a resize is in hand, an element
  snaps to the edges, the centre lines and the margins (7% of the short side) of its page, with
  the same guides as element-to-element alignment (not to the pages' spacing: equal-spacing snaps
  stay element to element).
- **Snapping on a page**: a box moved, resized, or dragged in from the palette lines up with, and
  is spaced against, only what is on the page under its centre, and that page's own edges and
  margins; never another page's, whose elements and margins sit at the same places on every page
  and would otherwise pull it to lines that mean nothing here. Off every page, it lines up with
  what is off every page. Outside Pages mode, everything (`snapScope`, `../packages/workbench/src/lib/page-snap-scope.ts`,
  through `apps/editor/lib/page-snap-scope.ts`: a centre and a binary search over the row per element,
  O(n log p) a frame).
- **The page navigator**: in the bottom-right cluster, right of Undo / Redo (first when there is
  no Undo / Redo), while there are two pages or more: a cluster strip of the cluster's own 44 px
  controls, **Previous page**, the place of the page someone is on ("2 of 5"), **Next page**
  (disabled at either end), each in the tab's kind word (**Previous Slide**, "Slide 2 of 5", **Next Slide** in a deck). An arrow fits that neighbouring page in the view, as a press on its label does, gliding
  there (an ease-out over `VIEW_GLIDE_MS`, 280ms, `../packages/workbench/src/lib/viewport-glide.ts`) so the eye follows the
  move; a page just added glides into view the same way, and under reduced motion each lands at
  once. A second press mid-glide starts from where the view has got to. For everyone who can see
  the pages; only while Contents is minimised to its button (the docked sidebar already shows
  every page and the one in view), not in zen, and not on a phone, whose bottom row has no room
  for it (a swipe moves between pages there); and not on a stack, whose page in front carries its own Previous and Next
  ("Stacked infographics").
- **The arrow keys**: with nothing selected (and no text being typed in), **Right** and **Down** go
  to the next page and **Left** and **Up** to the previous one, from the page someone is on, as the
  navigator's arrows do (gliding there, the page fitted); at either end of the row the key does
  nothing. When the page they were on is gone (deleted, by them or someone else), Right and Down land on the first
  page and Left and Up on the last. With a selection the arrows nudge it, as everywhere. For every role: it only moves the
  view.
- **The view rests on a page**: the canvas never comes to rest between pages, beyond the row, or
  zoomed out past a page. Pan and zoom as freely as ever while a hand is on it (a drag, a finger, a
  pinch, a wheel or trackpad); the moment it lets go, the view glides (`VIEW_GLIDE_MS`, at once
  under reduced motion) onto one page:
  - **A glide under way wins**: while a page is being framed with a glide (a page asked for, Contents
    framing the page beside it as it docks), a rest that comes due gives way to it rather than stopping it
    short; the view rests again once the glide lands.
  - **Which page**: the one holding the middle of what shows (beside the Contents sidebar), else
    the nearest. From a page seen whole, a pan of a fifth of the view's width toward a neighbour,
    or a quicker flick of at least 24 px, turns to that neighbour, as swiping a slide deck does, so
    getting to the next page never needs a long drag. A pinch or a zoom never turns the page.
  - **At least whole**: zoomed out past the page's fit (or within 2% of it), the view fits that
    page, exactly as its label, Fit and the pages row's arrows frame it. Zoomed in further than fit
    stays zoomed in: the page is kept across what shows, its edges never pulled more than 104 px
    (`READING_TOP_ROOM`, the reading frame's own top room) inside the view's edges, and centred
    along a side it is now narrower than. Moving on from a page seen whole (a swipe, or a pan onto
    another page) lands on the new page seen whole, at its own fit, whatever the zoom was: a watch
    fits far closer than an article, and its zoom never carries over.
  - **Whenever the view rests**: the same holds after anything else that moves the view (the zoom
    cluster's buttons, the Map, the arrow keys) once the view has rested 250 ms with no pointer
    held. Not while following someone (their view is the follow's, and a move of your own would
    end it), and not while text on the page has the caret (an article's writing, or a label, a cell
    or a line being written on): the view moves for the caret then (kept in sight as it is written
    on, above a phone's keyboard, onto the next page), and snapping back to the page would take the
    caret out of sight again. A pan or zoom by hand still lets go
    onto a page. Nor while an element's menu is open as a sheet on a phone: the view moved to keep the
    element above the sheet, and goes back when the sheet closes ("A menu sheet keeps its element in view").
  - **Writing on a touch screen** zooms the page in for writing and back to its fit once the writing is left
    ([Article pages](article-pages.md) "The writing zoom"), so a page fits the screen whenever nobody writes on it.
  - For everyone who can see the pages, on a phone and a desktop alike; no setting.
  - **At rest, said on the canvas**: once the tab has landed, with no glide under way and no rest's snap
    waiting, the canvas carries `data-view-at-rest` (gone again the moment the view sets off), so whatever
    reads where the view is (an end-to-end test) reads it settled, never between the landing and the glide.
- **Back to the page you were on**: landing on a tab of pages (switching back to it, a reload) fits the page you were last on rather than the first, so moving between tabs
  never loses your place. The page you are on is the one under the middle of the view (else the
  nearest), taken once the view has rested for 400 ms (`LAST_PAGE_SETTLE_MS`), and
  straight away as you leave the tab or close the page. It is each person's, kept in this browser
  per document and tab (the latest 200 tabs), never in the document: a collaborator lands on their
  own page. The first time, or once that page is deleted, landing fits the first page. For everyone
  who can see the pages, whatever their role.
- **Landing keeps clear of the chrome as it loads**: the Toolbar strip and Contents arrive after the landing frame
  (a signed-in document's header loads later still), so for its first moments (`LANDING_SETTLE_MS`) the landing frames
  its page again each time what it keeps clear of changes, until a press, a wheel or a key makes the view the
  person's. A page never lands with its title bar under the Toolbar strip.
- **A page is something in view**: the canvas's "Nothing in view" toast counts every page, an
  empty one or an article's, as content, so it never shows while a page is on screen.

## Export

The Export dialog exports **pages**, not the tab's content bounds.

- **Formats**: **PDF**, **PNG**, **SVG** and **GIF** (an animated GIF of the pages, moving as they
  move on the canvas: [Animated GIF export](../020-import-export/animated-gif-export.md)), **PowerPoint** for a
  slide tab and **Word** for an article tab (editable `.pptx` and `.docx`:
  [PowerPoint and Word export](../020-import-export/office-export.md)), **Print** on every kind (the current
  page or the whole document, to the printer: [Print](../020-import-export/print.md)), plus **JSON** (the tab
  itself, a backup that imports back). **Markdown** is offered on an article tab only, the article's writing
  ([Markdown export](../020-import-export/markdown-import.md)); an infographic or slide page is not an outline.
- **Pages**: every format asks **All pages** or **One page** (a segmented control), and with One
  page, which page (each by its label). PDF starts on All pages; PNG and SVG start on One page,
  the first.
  - **PDF, all pages**: one PDF, every page in order, one PDF page each.
  - **PDF, one page**: a one-page PDF of the chosen page.
  - **PNG / SVG, one page**: that page's image.
  - **PNG / SVG, all pages**: a **.zip** holding one image per page, in order, each named
    `NN <page label>.png` (two-digit place, then the label).
- The download is named `<document> - <tab>` (`.pdf`, `.zip`), or with ` - <page label>` for one
  page.
- The preview shows the chosen page, or with All pages a page picked to preview.
- Each page exports **exactly its sheet**: its size, its background (a picture embedded under its overlay) and pattern, and the elements on
  it clipped to its edges, as the canvas shows them. The surround is not exported. The plain paper
  exports white; elements are inked for the page's own surface. An element (an arrow by its
  resolved ends) that reaches onto the page is drawn; the rest are left out of the file.
- A PDF page is the page's size in print points (CSS px x 0.75: A4 is 595.5 x 842.25 pt).
- Speaker notes are left out of the PDF, as of every picture of a page and of Print: the PowerPoint export carries them
  ([PowerPoint and Word export](../020-import-export/office-export.md)).
- The Background Pattern option is not offered: a page is its own background.
- There is no Hidden layers option (retired with the Layers panel, [Layers](../006-document/layers.md) "Retired: the
  Layers panel"): a hidden layer's elements stay out of the export as they stay off its canvas.

## Import

The Import dialog offers **JSON** (a livedocuments tab, which may carry pages) on every tab, **Markdown**
([Markdown import](../020-import-export/markdown-import.md)) and **Word** (a `.docx` as an article) on an article
tab or an empty one, and **PowerPoint** (a `.pptx` as slide pages, a page a slide, its speaker notes on its slide, in
the title bar's Notes) on a slide deck tab or an empty one
([Word and PowerPoint import](../020-import-export/office-import.md)), and **PDF** (one picture a page, as slide
or article pages) on an article, a slide deck or an empty tab ([PDF import](../020-import-export/pdf-import.md)); the table is Markdown import's "Where it is
offered").

## Telemetry

`Tab · Changed ·` `PageAdded`, `PageRemoved`, `PagePortrait`, `PageLandscape`, `PageSize`,
`PageBackground`, `PageBackgroundImage`, `PagePattern`, `PageBackgroundAppliedToAll` (Apply to All),
`PageBackgroundPainted` (the Format tool, page onto page), `PageRenamed`, `PageDuplicated`, `PageMoved`, `PageLayout`,
`PageLayoutSurprise` (the layout gallery's Surprise Me), `PageLocked`, `PageUnlocked`,
`PageFitToContent` (content put onto a page on opening), `PagesLaidOut` (Split Into Pages), `SlidePageAdded`
(and `ArticleAdded`, the article's add), `PageKindInfographic` / `PageKindArticle` / `PageKindSlide`
(the first page's own choice);
`Document · Exported · PagesPNG / PagesSVG / PagesPDF / PagesGIF` (one page) and
`PagesPNGPages / PagesSVGPages / PagesPDFPages / PagesGIFPages` (all pages); `PagesPPTX / PagesDOCX` (a
PowerPoint deck or a Word document);
`UI · Added · PageSlide`; `UI · Used · PresentFromHere`; `UI · Used · PageSwipe` (a short pan or a flick
turning to the neighbouring page, never the snap itself); `Tab · Aligned · PageTidyUp` (an infographic
or slide page's Tidy). Never a colour, name or layout content.

## Into pages

Opening a tab never moves, resizes or scales an element. Content that does not fit its page is put
onto a page made to fit it instead.

- When an editor opens a tab whose content is off its page (a tab from livediagram, an import, or the
  api), its content is put onto a page as an edit of its own (a viewer or a locked tab is left alone):
  - **No pages stored**, and content that does **not fit inside the first page**: one page is
    made **around all of the content, where it is**. The row anchor (`rowAt`) is the content's
    centre, so the page sits over the content and nothing moves.
  - **Pages stored**, none of them made anything of (no article or slide page, no name, no
    background, no lock), and **no element on any page**: the stored pages are replaced by one
    page made around the content, as above. Pages someone has set up are kept, the content left
    in the surround.
  - Otherwise nothing happens: content left in the surround stays where it is.
- **The page made around content** is an infographic page, landscape when the content is more than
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
  second page: nothing changes and a toast says "A tab holds at most 100 pages: delete one to split
  this page."
- With one cluster there is nothing to split: the page is left as it is and a toast says "<Page>
  is one group: nothing to split."
- It is **one edit**. A toast: "Split <page> into n pages. Undo puts it back." Telemetry:
  `Tab · Changed · PagesLaidOut`.

## Slides

- **Slide pages are the deck's slides, in page order.** Every slide page (`kind: 'slide'`) of an
  Pages tab has a page slide in the deck, whoever made the page: a Slide Deck template, Add
  Page, a duplicate, a layout, an agent, a peer or an undo. A Slide Deck template opens ready to
  present. A tab's page slides run in its page order: move a page and its slide moves with it. The
  slots those slides take in the deck keep their places among the other slides (another tab's, an
  element slide, a card); only which page fills which slot follows the pages, and a new slide
  page's slide joins the tab's run (its last slot, or the deck's end for a tab with none yet).
  `deckFollowingPages` (`slide-deck-pages.ts`), run whenever a loaded Pages tab's pages or
  their kinds change (`deckPagesKey`), never on an element edit, and only once the document and
  its stored deck have loaded, so the pass builds on the stored deck. An Editor's pass is saved; a
  Viewer or Participant sees the same deck without writing it. A slide page's slide is named by
  its tab and page (`pageSlideIdFor`), so two editors adding it at once write the same slide.
  - The order is Contents': dragging a row there (or the cog panel's Move Left and Move Right) moves the page,
    and its slide follows. There is no other order to keep in step.
  - **A copy keeps its slide's notes.** Duplicate on a slide page, and Duplicate on a tab, give each copied page's
    slide its source's speaker note cards and its Hide in Slides (`deckWithCopiedPageSlides`), as a copy of the
    whole document does. A copied tab's Add to Slides pages are in the copy's deck too. An agent's `duplicate`
    does the same, in the write that makes the page ([Pages for agents](../024-agents/pages-for-agents.md)), and so
    does a version's Make a Copy ([Version history](../006-document/version-history.md)). An editor already open is
    told which pages were copied, so its own deck shows the copy hidden, with its notes, without a reload.
  - A slide page's slide is never deleted by hand (it would come straight back); **Hide in Slides**
    leaves it out of the show.
  - **A deleted page leaves the deck with it.** The follow pass removes every slide of a page its
    tab no longer has: the slide page's own slide, its copies, and a slide added for a non-slide
    page. Only on a tab whose pages have loaded, so a tab still loading never loses its slides,
    and a page's id is never reused, so a missing id is a deleted page. The session remembers
    the slides it removed (`GoneSlides`, at most `GONE_SLIDES_MAX` = 200), and the page coming
    back, by an undo or a peer's undo, brings them back as they were, hidden ones hidden, into the
    tab's run in page order. A slide handed back is forgotten, so one deleted by hand after it came
    back stays deleted. A reload forgets the memory: a slide page then gets a fresh slide, as any
    slide page does.
- **A show is the open tab's** (presentation-mode.md "One tab, one show"): Present runs this tab's
  slides alone, in its page order as Contents lists them (`presentableSlides`). Another tab's slides
  are its own show. A deck stored across tabs in another order (A, C, A) gives A's show A's slides and
  C's show C's; nothing is rewritten.
- A **page slide** (`Slide.pageId`, docs/specs/012-collaboration/presentation-mode.md) is the page,
  resolved live: it shows whatever is on the page now and is framed to exactly the page, so it
  follows the page's edits, reorders and size changes. Once the tab's pages are read, a deleted
  page's slides leave the deck (above).
- **A page's place in the deck lives in Contents**, the one home of the deck: there is no Slide Deck
  panel and no Slides button (retired 2026-11-04, "Retired: the Slide Deck panel" below), and the
  page's title bar has no deck button. In the page's ⋯ menu in Contents (above):
  - **Add to Slides** on any page the deck has no slide of: a slide page whose slide is missing, or
    an infographic or article page (a page slide of it, joining its tab's run in page order).
  - **Present From Here** on a page whose slide is shown: presents from that slide, as the header's
    Present does from the first (`start(slideId)`, the same tab loading and overlay preload).
  - **Hide in Slides** (keeps the slide but skips it when presenting) or **Show in Slides** on any
    page the deck has a slide of.

  These are an Editor's, as the menu is; a Participant and a Viewer present from the header's
  Present.
  Contents sets a hidden page's picture aside under a **Hidden** veil (above). Telemetry `UI · Added · PageSlide`,
  `UI · Toggled · SlideHidden / SlideShown`, and `UI · Used · PresentFromHere` before the show's own
  `UI · Started · Presentation`.

- **Notes**: first in the title bar once the deck has a slide of the page, **Notes** (a
  stack-of-cards glyph) opens a popover holding that slide's speaker notes as note cards, the deck
  slide's own: the same cards the presenter view flips through,
  never drawn on the slide ([Speaker note cards](../012-collaboration/speaker-note-cards.md)). Once
  the slide has a card with words the button reads **Notes**, pressed. Every keystroke writes the
  deck. Telemetry `UI · Opened · PageNotesButton`. An Editor's alone. It is
  offered on a phone too (icon only, its popover a bottom sheet), so cards can be written anywhere.
- **Stored slides the panel made**: a deck saved before 2026-11-04 may hold slides nothing makes any
  more, a slide built from a selection of elements, or a second copy of a page's slide. They keep
  presenting where their tab's run puts them (a selection slide after the slides before it in the
  stored deck), with their names, notes, budgets and hidden state as stored; nothing edits or
  deletes them, and the follow pass still removes a copy whose page is deleted. Contents' Hide in
  Slides acts on a page's first slide.
- **A page slide presents full screen**: it is fitted with no margin, the page edge to edge on the
  screen's limiting side, and everything round the sheet is black (a letterbox), so a 16:9 slide
  fills a 16:9 screen and any other shape sits between black bars, as a projector shows it.
- Zen and presenting show the sheets alone: no labels, cogs, layout invites or
  add button. While a
  page slide presents, the canvas shows that page's sheet alone (its neighbours are not drawn), as
  it shows only a slide's elements.

## Chrome

- **Contents button**: in the bottom-right cluster, left of the brush, while Contents is minimised
  (above). It is a tool in Tools (Work Tracker 1845, [The corner's buttons are tools](../../../../liveworkspace/docs/specs/004-index/footer-tools-menu.md#defaults-and-what-stays-fixed)), pinned by
  default while Contents is minimised, so its button leads the pinned bar as before until someone unpins it. There is no Slides button beside it ("Retired: the Slide Deck panel").
- **No Layers**: there is no Layers button or panel (a page is arranged by its pages, not layers; the panel was
  removed on 8 November 2026, [Layers](../006-document/layers.md) "Retired: the Layers panel"); a tab's stored
  layers are left untouched and keep shaping the canvas.

## Retired: the Slide Deck panel

**Retired 2026-11-04.** The **Slide Deck** panel (a tool panel, the Slide Deck canvas tool and its
command, and the **Slides** popover over its cluster button) was a second list of the same pages
Contents already shows. Everything it did that still matters is in Contents and the title bar:

- a show is the open tab's, in Contents' page order ("Slides" above);
- Add to Slides, Hide in Slides, Show in Slides and Present From Here are on a page's ⋯ menu;
- speaker notes are the title bar's **Notes**; presenter settings are Settings > Presenting and the
  HUD's cog;
- Present is the header's.

Gone with it, and not replaced: making a slide from a selection of elements, adding to or removing
from one, duplicating, renaming, reordering or deleting a slide by hand, and writing a slide's minute
budget (a stored budget still shows in the HUD with Show Slide Budget on). Its telemetry
(`UI · Opened · SlideDeck`, `UI · Added · Slide`, `UI · Removed · Slide`, `UI · Moved · Slide`, the
Pages tour's deck steps) and its help articles are retired ([Telemetry](../017-telemetry/telemetry.md#retired-features)).

## Non-goals

- Per-page themes or fonts: the tab's theme and font apply to every page.
- Master pages or shared headers and footers.

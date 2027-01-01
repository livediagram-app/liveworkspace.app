# Connected content

A **connected section** shows work from another liveworkspace app, read from that app at the time it is shown: in the
editor, as the person editing can read it; on the published site, as it was when the site was last published. The
site never holds a second copy to edit. To show the file itself, live and in its own look, embed it instead
([Video and embeds](../030-site/video-and-embeds.md) "Embed or connected section"). Eight kinds, the Section Library's **Connected** group
([The Section Library](../030-site/section-library.md)):

| Kind             | From                                | Shows on the site                                                                      |
| ---------------- | ----------------------------------- | -------------------------------------------------------------------------------------- |
| **Articles**     | livedocuments articles              | A blog or news list, and a page per article under a route (`/journal/<slug>`), a feed  |
| **Docs**         | a liveknowledge knowledgebase       | `/docs/...` pages with the page tree as side navigation, search and Previous and Next  |
| **Forms**        | a liveplanner plan's published form | The form's questions as the site's own form; answers land where the form sends them    |
| **Designs**      | a livedesign design's pages         | A gallery or a showcase of the chosen pages as pictures                                |
| **Diagrams**     | a livediagram diagram's tabs        | One tab drawn crisp, framed, beside words, zoomable, or several as a gallery or tabs   |
| **Cards**        | a liveplanner plan's cards or sheet | A menu, a team, events, a stock list, a table, a board or an agenda, its fields mapped |
| **Slides**       | a livedocuments slide deck          | A slideshow with arrows and dots, a filmstrip, a grid, a featured slide with notes     |
| **Infographics** | a livedocuments infographic         | Full width, framed, beside words, a tall scroll panel, a gallery or a lightbox         |

Diagrams and Cards were asked for by Thomas on 2026-12-29: "Connected needs to offer me things like Diagram category
and sections, allowing me to select a diagram file and tab and render it nicely in different ways. Cards - from a
plan, rendered in different ways, and reminder style also. I might for example pull my menu or stock from a card and
map the fields etc". Slides and Infographics the same day: "would also be nice to have Slide Deck and Infographics as
connected categories btw".

## Names

- The **source** is the item a section reads: an article document, a folder of them, a knowledgebase, a plan's form,
  a site, a diagram's tabs, a plan's cards or one of its sheets. Its app is the **source app**.
- The **link** is what the section keeps (`SiteSection.source`, [The site model](../030-site/site-model.md)): the
  source app, the item, its name when connected, and how it shows. Nothing in it is secret except as the source
  already makes it public (a form's public code), and it opens nothing by itself.
- The **content** is what a read of the source answers, already shaped for display (`ConnectedContent`): an
  article's title, date, author, cover, reading time and body; a knowledgebase's page tree and pages; a form's
  questions; a site's pages as pictures; a diagram's tabs as pictures; a plan's cards or a sheet's rows with the
  values of the fields the section maps and no others, already written as words. It holds only what the site draws.
- A **post** is an article's own page on the site; a **docs page** is a knowledgebase page's.

## Reading a source

Every read is the reading person's own: the same rule as live embeds and sheet sources
(liveworkspace/docs/specs/004-index/live-embeds.md "Each reader's own access").

- livesites's api asks the index for the person's grant on the item (`POST /api/index/items/:id/grant`, with the
  person's own token) and reads the item from its app with that grant (`X-Index-Grant`), through the app's existing
  reads: a document's tab, a knowledgebase's tabs, a plan's form link and its public form, a site's page as SVG, a
  diagram's tabs and each tab as SVG (livediagram's `render.svg`), a plan's outline and its cards. A plan's sheets are
  read through two reads of liveplanner's own (its api.md "Sheet rows for a site"), because a sheet's cells are
  formulas only liveplanner can work out, and so that only the mapped columns ever leave the plan. No key of another
  app is held.
- A person who cannot open the item gets nothing: the index refuses the grant, and the section says "You can't open
  this article" with **Open in livedocuments**. It never says "any more": nothing here knows whether they once could.
- Only a signed-in person reads sources: a guest, a link visitor and an API token are refused (`401`, "Sign in to
  connect content"). Connecting is an Editor's; drawing a connected section on the canvas reads as whoever is
  looking, and someone who cannot read the source sees its last name and "Connected to Changelog" in place of its
  content.
- Reads are bounded: 60 articles a section, 200 knowledgebase pages, 12 design pages, 12 diagram tabs, 100 cards or
  sheet rows ("How much is read" below),
  40 slides, 12 infographic pages,
  64 questions, each body cut at 200 KB; a read that takes longer than 15 seconds fails with "livedocuments didn't answer. Try again."
- The reader names no product: it is `@liveworkspace/connected-content`, which any app may use to show another app's
  item for display. The article body is drawn by `@liveworkspace/article`'s `articleHtml`, the same writer
  liveknowledge's Publish to the Web uses, so an article reads the same wherever the platform draws it.

## Connect Content

The sheet that links a section. It opens when a Connected kind is inserted from the Section Library, and from a
connected section's **Change Source**.

- **Where**: a side sheet on the right on a desktop or tablet (440 px), a bottom sheet on a phone, in the editor's
  appearance (light, dark, Steel, Midnight). Titled **Connect Content**, with the line "Fill this section from your
  other apps. It updates when the source changes."
- **Pick**: the person's items of the kind's app, through the index's own list and search, most recent first, each a
  row with the source app's logo, its name and what it holds ("livedocuments · Article", "liveknowledge · 64 pages",
  "liveplanner · Form · Answers go to a sheet", "livedesign · 6 pages", "livediagram · Diagram", "liveplanner ·
  Plan"). Articles also list folders that hold
  articles ("livedocuments folder · 18 articles"). A search field filters as the person types: the shared 32 px
  search box, left out while the person has none of the kind at all. With none, the shared empty state, in Title Case
  ("No Diagrams Yet", its line and a link to the app); with words that find nothing, the shared no-match state with its
  Clear Search.
- **Choose how it shows**, under the list once an item is picked. Every kind has a **Show**, its layout, and each of
  the Connected gallery's cards is one of them: inserting a card opens the sheet with its Show already chosen
  ("Layouts" below).
  - **Articles**: Show (**Latest 3**, **Grid**, **List**, **Featured and List**, **Index**, **Carousel**,
    **Magazine**), how many (3, 6, 9, 12, all), and **A Page per Article** (on by default) with its route
    (`/journal`).
  - **Docs**: Show (**Sidebar**, **Right Rail**, **Focus**, **Cards**, **Help Centre**, **Contents**), the route the
    pages go under (`/docs`), and the page the section opens on (the first by default).
  - **Forms**: Show (**Stacked**, **Two Columns**, **Card**, **Split**, **Inline**, **Underlined**), the form (a plan
    may hold several Form tabs), and the button's words (the form's own by default).
  - **Sites**: which pages (all, or chosen), and Show (**Gallery**, **Showcase**, **Filmstrip**, **Browser
    Frames**, **Stack**, **Mosaic**).
  - **Diagrams**: Show (**Full Width**, **Framed**, **Split**, **Gallery**, **Zoomable**, **Tabs**), then the tab:
    the diagram's tabs as a list of checkboxes in the diagram's order, the first ticked. A Show of one tab (Full
    Width, Framed, Split, Zoomable) keeps one tick, a tick moving it; Gallery and Tabs take up to 12, in the order
    ticked. Diagrams "Diagrams" below.
  - **Cards**: **Show From** (Every Board, one of the plan's boards, or one of its sheets, in two groups), then Show
    (**Grid**, **List**, **Menu**, **Table**, **Board**, **Reminders**, **Agenda**; a sheet has no Reminders, as a row
    is never done). One rule says so (`takesShow`), read by Show, the Template tiles, Swap Layout, Shuffle, agents'
    `swap_section` and the renderer. A sheet's section already stored as Reminders is read and drawn as a List
    (`shownAs`), its List tile the one pressed; what is stored is left as it is until a person changes it.
    - From cards, **Which Cards**: the column (Every Column, or one of that board's), the card type (Every Type, or
      one), **Hide Done Cards**, the sort (**Board Order**, **Title**, **Date**, **Newest**, **Recently Changed**) and
      how many (6, 12, 24, 48, All).
    - From a sheet, **Which Rows**: **Group By** (a column, or None; for Menu and Board, which draw groups), **Only Rows
      Where** (Every Row, or a column) with **Is** (the words its cell holds), the sort (**Sheet Order**, or a column)
      with **Reverse Order**, and how many.
    - Then **Fields**: each of the Show's slots with the card field or sheet column it shows ("Field mapping" below).
  - **Slides**: Show (**Slideshow**, **Filmstrip**, **Grid**, **Featured**, **Stack**, **Split**); Featured also
    the slide it features (the first by default).
  - **Infographics**: Show (**Full Width**, **Framed**, **Split**, **Scroll Panel**, **Gallery**, **Lightbox**).
- **Preview**: the section as it will draw, in the site's theme, from the real content, at the sheet's width. While
  it loads, skeleton rows pulse in its place (`aria-busy`).
- **Publishing makes it public**: under the preview, always, one plain sentence: "Publishing shows this article to
  anyone who visits the site." (knowledgebase pages, this form, these design pages). A source already public says
  the same: the sentence is about the site.
- **Connect**: writes the link onto the section as one undo step and closes the sheet. With A Page per Article on and
  no page at that route yet, it also adds the post page (`/journal/[slug]`, titled "Journal Post", left out of the
  navigation) in the same step.
- **Empty**: "No articles yet" with **Write One in livedocuments** (opens livedocuments in a new tab); likewise "No
  knowledgebases yet" (liveknowledge), "No published forms yet" ("Publish a form in liveplanner and it shows here"),
  "No designs yet" (livedesign), "No diagrams yet" (livediagram), "No plans yet" (liveplanner), "No slide decks yet" and "No infographics yet"
  (livedocuments).
- **Errors**: a list or read that fails says so in words with **Try Again**; a plan with no published form says
  "This plan has no published form. Publish one in liveplanner first."; a form that is closed says so under its
  choices, and the site draws it closed.
- Keyboard: the search field leads; the list is a listbox driven from it (arrow keys move, Enter picks), and Escape
  closes the sheet with nothing changed wherever focus is: in the sheet, on the canvas, or nowhere after a click on
  its preview. The press is the sheet's alone (the shared `useEscape`, in the capture phase), so it never also clears
  the canvas selection, and an input method choosing a word keeps it open. On a phone the bottom sheet is the editor's own (the phone drawer), which
  holds focus while open.

## On the canvas

- A connected section draws its **real content**, read live as the person looking can read it, in the site's theme,
  at every breakpoint. While the first read runs it draws skeleton blocks of the same shape.
- It carries a **Live** badge in the section's top-left corner, drawn by the editor's frame only: a pill with the
  source app's logo (the shared Living Prism), a green dot and **Live**, as a live embed's name row shows its app's
  logo and Live. It is white with green words in the light appearance and slate with mint words in the dark one. What it read is **not edited in place** (it has no nodes to type into); its own heading
  is the person's and is edited as any words are. The section toolbar offers **Edit in livedocuments** (the source,
  a new tab), **Refresh**, **Change Source** and **Disconnect** in place of Swap Layout and Save as Component.
- The Design panel shows **From** for a connected section: the source's logo, its whole name (on as many lines as it
  takes) and **Live** in green (a
  failed read: "Couldn't Read" in amber, with the reason and Try Again), then the kind's own choices (the same as
  the sheet's, each written at once), and Edit in, Refresh, Change Source and Disconnect.
- **Disconnect** takes the link off, one undo step, and turns the section into an ordinary section of the site holding
  what it last showed, ready to edit: its id, page, heading and look (background, colours, border, spacing) stay.
  - **Articles**: the posts it listed as cards (Index Rows for List and Index, Carousel for Carousel, Feature for
    Featured and List and Magazine, Grid for the rest), each with its title, date and author, and first words. Each
    card keeps a picture frame to fill: an article's pictures stay the article's.
  - **Docs**: the page tree as links, each top-level page a heading-sized link with the pages under it beneath. A
    link points nowhere yet (the docs pages went with the source) until the person points it at a page.
  - **Forms**: a note with the form's heading and words, "Fill it in on its own page.", and an **Open the Form**
    button to the form's public link in liveplanner (`/form/<code>`).
  - **Sites**: a gallery of the site's pages by name, each a frame to put a picture in (Mosaic for Mosaic, Strip
    for Filmstrip, Grid for the rest).
  - **Diagrams**, **Slides** and **Infographics**: a gallery (Grid; Strip for a Filmstrip) of the tabs, slides or
    pages it showed, by name, each a frame to put a picture in.
  - **Cards**: Menu becomes a Pricing section's Menu (`pricing.menu`), each card a dish with its words and price;
    List, Table, Reminders and Agenda become Index Rows (`work.index`); Grid and Board a Grid of cards
    (`work.grid`) with a picture frame each. Each item keeps the card's title, its Subtitle or Date as its small line,
    and its Body as its words. Ticks and badges are left behind.
  - A section whose source was never read (or whose read failed) keeps its own words alone.
  - A toast says so, naming the source ("“Journal” disconnected. Its posts are cards you can edit."), with **Undo**.
  - The post page stays until removed; with no posts to fill it, a publish leaves it out with a note.
- A post page (`/journal/[slug]`) draws the section's newest post on the canvas, between the header and the page's
  own sections, where each post goes when published.
- A read is kept for the page load and shared by every frame and section with the same source. **Refresh** reads
  again; an open editor also reads again when its tab comes back into view after 5 minutes.

## Layouts

Each Connected kind has six layouts or more, its **Shows** (Thomas, 2026-12-20: "Each sub category or category in the
palette should have at LEAST 6 impressive options, no less"). The link's `show` is the layout: the section draws by
it, and each Show is one variant in the Section Library's Connected gallery (`articles.connected`, `articles.list`,
..., `CONNECTED_SHOWS` in `packages/templates/src/site/variants/connected.ts`), its card drawn from sample content
of the kind in the site's theme. The variant and the Show move together: inserting a card presets the sheet's Show;
connecting, or choosing another Show in the sheet or the Design panel, sets the section's variant to that Show's;
choosing another Look (Swap Layout, Shuffle with Layout unkept, an agent's `swap_section`) sets the link's Show to
the new variant's. A Docs or Forms link with no Show draws as Sidebar or Stacked, its layout before Shows. Each
reflows at Tablet and Phone, and every colour is a theme variable, so it reads the same in light and dark.

| Kind         | Show (variant)                              | How it lays the content out                                                                   |
| ------------ | ------------------------------------------- | --------------------------------------------------------------------------------------------- |
| Articles     | **Latest 3** (`articles.connected`, Cards)  | The three newest as cards in a row                                                            |
|              | **Grid** (no card of its own)               | Cards three across, as many as chosen                                                         |
|              | **List** (`articles.list`)                  | One article to a row, its words beside the date                                               |
|              | **Featured and List** (`articles.featured`) | The newest large, the rest as rows beside it                                                  |
|              | **Index** (`articles.index`)                | A compact index: the date in a column, the title beside it, no first words                    |
|              | **Carousel** (`articles.carousel`)          | Cards in a row that scrolls sideways and snaps, the next one peeking                          |
|              | **Magazine** (`articles.magazine`)          | The newest across the width, its cover beside its words, the rest three across under it       |
| Docs         | **Sidebar** (`docs.connected`)              | The page tree on the left, the page beside it                                                 |
|              | **Right Rail** (`docs.rail`)                | The page first, the tree in a ruled rail on its right                                         |
|              | **Focus** (`docs.focus`)                    | One centred reading column, the tree folded into a Pages disclosure above it                  |
|              | **Cards** (`docs.cards`)                    | The front page, then each top-level page as a card with its first words; other pages: Sidebar |
|              | **Help Centre** (`docs.help`)               | The front page's title and search on a tinted band, then each top-level page's group of links |
|              | **Contents** (`docs.contents`)              | The front page, then a numbered table of contents in columns; other pages: Sidebar            |
| Forms        | **Stacked** (`form.connected`)              | One question under another                                                                    |
|              | **Two Columns** (`form.columns`)            | Short answers two across, long answers and choices across the width                           |
|              | **Card** (`form.card`)                      | The form on a raised card                                                                     |
|              | **Split** (`form.split`)                    | The form's heading and words on the left, the questions on the right                          |
|              | **Inline** (`form.inline`)                  | The questions side by side in one wrapping row, the button at its end                         |
|              | **Underlined** (`form.underlined`)          | Editorial: small capital labels over open fields ruled underneath                             |
| Sites        | **Gallery** (`design.connected`)            | The pages three across, each with its name                                                    |
|              | **Showcase** (`design.showcase`)            | The first page large, the rest in a row under it                                              |
|              | **Filmstrip** (`design.filmstrip`)          | Large pages in a row that scrolls sideways and snaps                                          |
|              | **Browser Frames** (`design.browser`)       | Each page in a browser window, two across                                                     |
|              | **Stack** (`design.stack`)                  | Each page at full width, one under another, numbered                                          |
|              | **Mosaic** (`design.mosaic`)                | The first page large over two rows, the rest filling in around it, each page whole            |
| Diagrams     | **Full Width** (`diagram.connected`)        | The first chosen tab drawn crisp across the section's width                                   |
|              | **Framed** (`diagram.framed`)               | The tab on a raised card, its name as the caption under it                                    |
|              | **Split** (`diagram.split`)                 | The section's heading and words on the left, the tab on the right                             |
|              | **Gallery** (`diagram.gallery`)             | Every chosen tab two across, each on a card with its name                                     |
|              | **Zoomable** (`diagram.zoom`)               | The tab in a frame to pan and zoom, with Zoom In, Zoom Out and Fit                            |
|              | **Tabs** (`diagram.tabs`)                   | The chosen tabs' names as a switcher over one diagram at a time                               |
| Cards        | **Grid** (`cards.connected`)                | Cards three across: the picture, the badge, the title, the subtitle and price, the body       |
|              | **List** (`cards.list`)                     | One card to a row: a small picture, the title and body, the price or date at the end          |
|              | **Menu** (`cards.menu`)                     | Grouped by column: each card's name, a dotted leader to its price, its words under it         |
|              | **Table** (`cards.table`)                   | A table of the mapped fields, one card to a row, each column headed by its field's name       |
|              | **Board** (`cards.board`)                   | The board's columns side by side, each card a small card in its column, with its count        |
|              | **Reminders** (`cards.checklist`)           | Folding sections by column, each card a row with a round tick, its due date at the end        |
|              | **Agenda** (`cards.agenda`)                 | Cards by date: each day a heading, its cards under it, the cards with no date last            |
| Slides       | **Slideshow** (`deck.connected`)            | One slide at a time, with Previous and Next arrows, dots and the slide's number               |
|              | **Filmstrip** (`deck.filmstrip`)            | Large slides in a row that scrolls sideways and snaps                                         |
|              | **Grid** (`deck.grid`)                      | Every slide as a numbered thumbnail, three across                                             |
|              | **Featured** (`deck.featured`)              | One slide large, its speaker notes beside it                                                  |
|              | **Stack** (`deck.stack`)                    | Every slide at full width, one under another, numbered                                        |
|              | **Split** (`deck.split`)                    | The section's heading and words on the left, the slideshow on the right                       |
| Infographics | **Full Width** (`infographic.connected`)    | The infographic across the section's width, whole                                             |
|              | **Framed** (`infographic.framed`)           | On a raised card, the infographic's name as the caption under it                              |
|              | **Split** (`infographic.split`)             | The section's heading and words on the left, the infographic on the right                     |
|              | **Scroll Panel** (`infographic.scroll`)     | A tall infographic in a panel that scrolls inside the page, at most 80% of the window high    |
|              | **Gallery** (`infographic.gallery`)         | Every page of the infographic three across, each with its name                                |
|              | **Lightbox** (`infographic.lightbox`)       | Thumbnails that open the page full size over the site, closed by its cross or Back            |

A sideways row (Carousel, Filmstrip) scrolls with the theme's thin scrollbar and snaps to each item; on a phone each
item takes most of the width. Help Centre's search field is the docs search (hidden until its script runs); in the
editor it is drawn, inert, so the layout reads as it will.

Diagrams take no script but Zoomable's: Tabs is a row of radio buttons drawn as a switcher (each tab's diagram shown
by `:checked`, keyboard and screen reader ready with no script), and Gallery's cards are pictures with captions.

Every Show reads well with one item as with many: one post in a Grid, Latest or Carousel is a lead, its cover beside
its words (a card again on a phone); one page in a Gallery, Browser Frames or Showcase takes the row, up to 880px; one
page in a Mosaic takes the row; and Contents with no pages under its front page draws no empty Contents. A site page
is never cropped (its words would be cut): Mosaic sets each page whole in its tile, with a band at the foot for its
name.

## Articles: a blog

- **Which articles**: the chosen article, or every article in the chosen folder, newest first by when
  they were last changed. A document's article is its first article page's writing. An article with no words is left
  out.
- **The list** draws each as a card or a row: cover (when it has one), title, date, author and the first words; each
  links to its post. Latest 3 is three cards in a row; Grid is cards three across; List is rows; Featured and List
  is the newest large, the rest as rows beside it. Each reflows at Tablet and Phone as every section does.
- **A post** (`<route>/<slug>`): the site's header, then the article (title as the page's one `<h1>`, the date,
  the author, the reading time "4 min read", the cover, the body), then the post page's own sections, then the
  footer. The body is the article's writing in the site's theme typography: headings, paragraphs, lists, quotes,
  code, tables, contents, footnotes and its pictures.
- **Pictures in the writing**: each zone of the article that holds pictures and nothing else (livedocuments'
  article-pages.md "Zones") is a figure in the post, where the writing places it, laid out as livedocuments lays it:
  - **Full width**: an In Line zone at the text's full width (nine tenths of an A4 page's text width or more) runs
    the post's column.
  - **Inset**: a narrower In Line zone keeps its width, never wider than the column, aligned left, centre or right
    as the zone is.
  - **Side by side**: a Wrap Left or Wrap Right zone floats at that side of the writing, which runs down beside it,
    at most half the column; on a phone it stands on its own line at full width. A zone holding several pictures
    draws them in a row, left to right as they stand, stacked on a phone.
  - **Captions**: a picture's hero caption (its title and line) and its credit (a picture from Image search: its
    words, linked to its source) are the figure's caption. A picture with neither has no caption.
  - Each is served as the site's own pictures are (publishing.md "Pictures"): read through the media service at
    publish, as the person publishing may see it in that article, offered at its widths with `srcset` and `sizes`,
    its width and height written so nothing shifts, loaded lazily (the cover is the post's one eager picture), and
    its words the picture's own description in the article (no description: the build's "has no description"
    warning). The shape the article shows it in (a crop to its box) is kept. A zone holding anything but pictures
    (a chart, a drawing, shapes) is left out, as is a picture of no gallery.
  - A docs page's pictures are drawn the same way.
  - **Read for the item it is from.** A publish and the site's drawing (`render.svg`, an assistant's picture of it)
    name the article or knowledgebase when they read its picture, as the editor does, so a moved one still shows where
    it holds its space's own copy ([media.md](../../../../liveworkspace/docs/specs/006-media/media.md#pictures-follow-their-file)).
    Only an address the connected read itself gave names an item: one typed into the site is read for the site.
- **The slug** is made from the title (`Spring Menu Notes` -> `spring-menu-notes`), unique among the section's
  posts (`-2`, `-3`); it changes when the title does.
- **Date** is when the article was first made; **author** is its owner's name as the platform shows it;
  **reading time** is its words at 230 a minute, at least 1.
- **Cover**: the article's first picture, served through the site's own pictures (resized, `srcset`).
- **Feed**: `<route>/feed.xml`, RSS 2.0, the 20 newest, each with its title, link, date and first words; every blog
  page names it (`<link rel="alternate" type="application/rss+xml">`).
- **Sitemap**: every post.

## Docs: a knowledgebase

- The section's page holds the knowledgebase's front page; each other page is at `<route>/<slug>` (the section's
  page's route, or `/docs` when the section is on the home page). Pages that are drafts, archived or connected files
  are left out, as liveknowledge's own Publish to the Web leaves them.
- **Every docs page** draws the knowledgebase's page tree as side navigation (the current page marked, its branch
  open; on a phone a **Pages** disclosure above the page), the page's writing, and **Previous** and **Next** in the
  tree's reading order.
- **Search**: a field above the navigation, answered in the browser from a small prebuilt index
  (`<route>/search.json`: each page's title, address and its first 300 characters of words), by one small script
  file (under 2 KB gzipped) loaded only on docs pages. Without the script the field is hidden and the navigation is
  the way round. No third-party script.
- **Sitemap**: every docs page.

## Forms

- The form's questions drawn natively in the site's theme: each with its visible label, its help, required marked
  with words ("Required") as well as a sign, and the input its type asks for (short and long answers, email, phone,
  link, number, date, a choice of one as radio buttons or a select, a choice of several as checkboxes, a rating as
  radio buttons, a checkbox). A question type the site cannot draw (a duration, a colour, a date range) is left out
  and the sheet says which. A content block (text, a callout, a link) draws as words.
- **Where answers go**: the form posts to the site's own address (`/_form/<code>`); the host passes it on to
  liveplanner's public response route (`POST /api/forms/<code>/responses`), and the answer lands where the form
  sends it, a sheet or a board, as liveplanner already does. The site keeps nothing. A site never posts a form to an
  address the author typed ([Abuse](../040-publishing/abuse.md)).
- **Validation**: the browser's own (required, email, number ranges, URL) before sending, and liveplanner's after;
  its refusals are shown beside their questions. A short answer's box stops at 200 characters and a long answer's at
  2,000, liveplanner's own limits, from one shared place (`@liveworkspace/model-core/form-answer-limits`).
- **Spam**: a hidden honeypot field (liveplanner's `website`, dropped silently when filled), and a time trap: the
  form's small script stamps when the page loaded, and the host refuses a post made less than 3 seconds after it
  ("That was quick. Wait a moment and send it again."). A post with no stamp (the script didn't run) is held to the
  honeypot and liveplanner's own limits (60 a minute per network, 500 answers an hour per form). Every post then
  passes the person check on livesites's own check page ([Hosting](../040-publishing/hosting.md) "The person check").
- **Success and errors**, in the theme: the form's own confirmation ("Thanks, we'll be in touch") replaces the form;
  an error says what happened ("This form isn't taking answers right now.") and keeps the answers typed. With the
  script, without leaving the page; without it, the host answers by sending the visitor back to the page at the
  form's success message (`#form-sent-<id>`), which the page shows with no script, or with the page that gives their
  answers back ([Hosting](../040-publishing/hosting.md) "When it can't be sent").
- **Abuse**: a form question that asks for a password or card details stops a publish on a free address, as the
  site's own fields do ([Abuse](../040-publishing/abuse.md) "Checks before a publish").

## Sites

- The chosen pages of a livedesign design, each drawn by livedesign's own SVG export at publish and served as a
  picture from the site's address (never inline), with its page name as its words.
- Laid out by its Show ("Layouts"): **Gallery**, a grid of the pages, two or three across; **Showcase**, one large
  with the rest in a row under it; **Filmstrip**, **Browser Frames**, **Stack** and **Mosaic**.

## Diagrams

- **Which tabs**: the chosen tabs of a livediagram diagram, in the order chosen (`tabs`, 1 to 12). A Show of one tab
  draws the first. A tab that is gone is left out; with none left the section says "This diagram has no tabs to
  show."
- **Drawn by livediagram**: each tab is livediagram's own SVG export of it (`GET .../tabs/:tabId/render.svg`, the
  one its CLI and scripts read), so it reads exactly as the diagram does, crisp at any size. It is drawn as a picture
  (`<img>`, never inline), so nothing in it runs; on the published site it is served from the site's address
  (`/_assets/diagram.<hash>.svg`) as a design page is.
- **Light and dark**: the export draws the diagram in its own colours on its own paper, so the diagram is the same
  in every theme. The frame around it (the card, the Split's column, the Zoomable frame and its buttons, the Tabs
  switcher) is the site's theme: its surface, border, radius and accent, light and dark. A dark export is "Not yet".
- **Words**: each tab's picture is described by its name ("Checkout Flow, a diagram"); a caption is the tab's name,
  and Split's words are the section's own heading and body, which the person writes.
- **Zoomable**, the one diagram Show with a script: the tab in a frame of the section's width and at most 70% of
  the window's height, with Zoom In, Zoom Out and Fit buttons in its corner. A drag pans it, the wheel with Ctrl (or
  a pinch) zooms it, and the buttons and the keys `+`, `-` and `0` work from the keyboard once the frame has focus.
  The script is one small file (`/_assets/diagram-zoom.<hash>.js`, under 2 KB gzipped), loaded with `defer` only on
  the pages that use it, under the site's CSP `script-src 'self'`. Without it the frame scrolls the diagram at its
  own size and the buttons stay hidden. In the editor the frame and its buttons are drawn, inert.

## Cards

- **Which cards**: a liveplanner plan's cards (its items), never archived ones, narrowed by the link's choices:
  - **Board**: one of the plan's boards (or Every Board): its card types and its columns' statuses.
  - **Column**: one of that board's columns (or Every Column).
  - **Type**: one card type (or Every Type).
  - **Hide Done Cards**: leaves out cards in a done column (the board's; with Every Board, any board's).
  - **Sort**: **Board Order** (by column, then as the cards stand in it), **Title** (A to Z), **Date** (the Date
    slot's field, soonest first, no date last), **Newest** (made last first) or **Recently Changed**.
  - **How many**: 6, 12, 24, 48 or All (up to 100).
- **Columns**: the board's columns in its order (with Every Board, the plan's statuses in order); Menu, Board and
  Reminders group by them, and a group with no cards is left out.

### Sheet rows

- **The table**: a sheet's first row with anything in it names the columns; each row under it with anything in it is an
  item. A column with no name is "Column C". Values are what the sheet shows: a formula's result, written in its cell's
  format (`£8.50`). A cell with an error is empty.
- **Hidden stays hidden**: a row or column someone hid, and a row the sheet's filter hides, is never offered or read.
- **What a column holds** is worked out from its cells: whichever of these most of its filled cells are, Number,
  Currency (a number in a currency format), Date, Checkbox, Link (web addresses), Picture (web addresses of pictures:
  they end in a picture's file type, or the column's name says photo, picture or image), else Text. A cell of a Date,
  Link, Picture or Checkbox column that isn't one is empty.
- **Emails never leave**: a column where half or more of the filled cells are email addresses is not offered, and a
  cell that is an email address is empty in any other column.
- **Group By**: the rows' values of one column, in the order each first appears (Starters, Mains); a row with none goes
  last, under Other. **Only Rows Where**: rows whose cell reads the same as the words typed, case and spaces at the ends
  aside. **Sort**: by one column, numbers and dates by value and words A to Z, empty cells last either way round.
- A **Picture** is only a web address (`https`), never one of the platform's own picture addresses: a cell's words can't
  open a picture its writer couldn't. At publish it is fetched and kept as the site's own picture is; in the editor it is
  drawn from its address.

### Field mapping

Each Show draws **slots**, and each slot shows one card field or sheet column:

| Slot     | Takes these fields                                                | Suggested                                                                        |
| -------- | ----------------------------------------------------------------- | -------------------------------------------------------------------------------- |
| Title    | Title, Text                                                       | Title, else the first Text field                                                 |
| Subtitle | Text, Number, Currency, Percent, Rating, Choice, Labels, Status   | A Text named like one (Subtitle, Tagline, Role, Position, Job Title)             |
| Price    | Currency, Number, Text                                            | A Currency, Number or Text named like a price (Price, Fee, £)                    |
| Picture  | Image, Attachments                                                | The first Image field, else the card's cover attachment                          |
| Badge    | Choice, Multiple Choice, Labels, Priority, Status, Checkbox, Text | The first Choice field, else Labels                                              |
| Date     | Due, Start, Date, Date and Time, Created At, Last Edited At       | Due, else the first Date field                                                   |
| Body     | Description, Long Text, Text                                      | Description, else a Long Text or Text named like one (Description, Details, Bio) |
| Link     | Link                                                              | The first Link field                                                             |

- **What is suggested is published, so only a clear fit is suggested**: the right type, and for a Price, Subtitle or
  Body a name that says so. A field whose name says it is the business's own (Cost, Cost Price, Wholesale, Supplier,
  Margin, Salary, Internal, Private and the like) is never suggested for any part but the Title. Everything else starts
  as **None**.
- **Another Show never publishes a field that wasn't shown.** Changing the Show (in the panel, or by Swap Layout or
  Shuffle) keeps the parts it shares and starts the parts only the new Show draws as None, until someone chooses.
- **The choice is the person's, and it is kept.** Picking a source fills each slot with the suggestion, and Connect
  writes the **ids** of the fields and columns chosen, never their names. Renaming a field or moving a column changes
  nothing. A field added to the plan later is never shown until someone chooses it.
- **A field that is gone leaves its part empty.** When a chosen field or column was deleted, hidden, or no longer holds
  something the slot can draw, the slot draws nothing, on the canvas and on the site, and never another field in its
  place. Its select in Fields reads **Missing**, with "This field was deleted or changed, so this part is empty. Choose
  another." under it, and the Publish sheet warns, naming the part and the page; the warning never stops the publish. A
  sort, filter or Group By column that is gone does the same: a sort or group is left off; a filter whose column is
  gone shows **no rows**, since showing every row could publish what it kept back.
- A link never mapped (one an agent wrote with no Title chosen) uses the suggestions, and the selects show which. Once
  a link holds a Title, a field or None, it is mapped: a slot it doesn't name draws nothing.
- Which slots each Show draws: Grid all eight; List all but Badge; Menu Title, Price, Badge, Body and Link; Table Title,
  Subtitle, Price, Badge, Date and Link; Board Title, Badge, Date and Picture; Reminders Title, Badge and Date; Agenda
  Title, Subtitle, Badge, Date, Body and Link.
- **Link** makes the item's title a link to its web address (`http` or `https` only).
- People fields (Assignee, Created By, any Person field), email, phone, comments, votes, links to other cards and
  worked-out fields are never offered: a site never shows who a card is on.
- Values are written for the site by the reader: a Currency in its own currency (`£8.50`), a Number with its
  field's name in a Subtitle ("Stock: 12"), a Choice or Label as itself, several joined by commas ("Vegan, Gluten
  Free"; a Badge shows the first), a Priority by its name ("High"), a Status by its column's name, a Checkbox's
  Badge its field's name when ticked, a date as the site writes dates (`15 December 2026`). A Body is the field's
  plain text, cut at 400 characters.
- Thomas's example: a menu plan whose columns are Starters, Mains and Desserts, each card a dish with a Price
  (Currency), a Picture (Image) and Dietary (Labels). Menu draws it with nothing changed: the dish, a dotted
  leader to its price, its description under it, grouped by course. The same menu in a sheet (Dish, Course, Price,
  Description) draws the same with Group By Course.

### Only the mapped fields leave the plan

A published site is public, and a site's other editors may not be able to open the plan, so a read holds the least it can:

- A read's answer has the names and values of the fields its Show's slots draw, and of **no other**: not in the answer
  the editor gets, not in what a publish builds from, and not among the pictures it copies. A Show that draws no picture
  reads none.
- The columns' names and each card's column are there only for a Show that groups by them (Menu, Board, Reminders), and
  whether a card is done only for Reminders.
- The field a section sorts, filters or groups by is used inside the read and left out of its answer, unless a slot shows
  it too (a group's name is shown, so it is there).
- The list of fields to choose from (`plan-cards`, `sheet-columns`) names fields and never a value.

### How much is read

- A section shows at most **100** cards or rows. When more match, Connect Content and the Design panel say so under How
  Many: "Showing the first 100 of 140. A section shows up to 100." With a smaller How Many it says "Showing 12 of 140."
- Cards are read from the plan in pages of 500, each card cut to the fields asked for, up to the plan's own limit of
  5,000, so the order and the filter are always right. A sheet's rows are filtered, sorted and cut to the section's
  count by liveplanner before they are sent.
- A mapping, sort or filter change reads again. What was drawn stays in place until the new read lands.

### How it draws

- **Read-only**: a card's done state, its tick and its badge are drawn, never changed; the site writes nothing back.
  A card's title is a link only when its Link slot shows one (there is no page per card yet).
- **Reminders** is drawn like liveplanner's Rows layout and its reminders board (liveplanner's board-layouts.md
  "Rows"): a folding section per column (`<details>`, open, its name and count), each card a row with a round tick
  (filled, with a check, for a card in a done column), its title (struck through and muted when done), its Badge,
  and its Date at the row's end, muted. No script.
- **Pictures**: a card's picture is drawn as an article's cover is: fetched through `/api/connected/picture` in the
  editor with the person's grant, and served at publish from the site's own pictures. A sheet row's is its web address in
  the editor, and the site's own copy once published.

## Slides

- **Which slides**: a livedocuments document whose first page is a slide (the index's `pageKind` is `slide`): the
  slides of its deck, in the deck's order, hidden slides left out, at most 40. Each is drawn by livedocuments' own
  SVG export of its page (`GET .../tabs/:tabId/render.svg?page=<n>`), as a picture, never inline, and served from the
  site's address once published (`/_assets/slide.<hash>.svg`). A slide's words are its name, else "Slide 3 of 12".
- **Notes**: a slide's speaker notes (its note cards, joined) are read for Featured only, where they are drawn as
  plain paragraphs beside the slide. Every other Show leaves them out, so a deck's notes are public only when a
  Featured section shows them; the sheet says so under Featured ("Featured shows this slide's speaker notes on the
  site.").
- **Slideshow** (and Split, which holds one): a frame at the deck's aspect ratio, one slide shown, Previous and Next
  buttons at its sides, a row of dots under it (each a button, `aria-current` on the shown one), and "3 / 12". The
  arrow keys move it once the frame has focus. The script is one small file (`/_assets/deck.<hash>.js`, under 2 KB
  gzipped), loaded with `defer` only on the pages that use it. Without it the slides sit in a row that scrolls
  sideways and snaps, as Filmstrip does, and the buttons stay hidden. In the editor the first slide and the buttons
  are drawn, inert.

## Infographics

- **Which pages**: a livedocuments document whose first page is an infographic (`pageKind` `infographic`): its
  infographic pages, in order, at most 12. A Show of one draws the first; Gallery and Lightbox draw each. Each is
  livedocuments' SVG export of its page, a picture served from the site's address once published
  (`/_assets/infographic.<hash>.svg`), described by its page's name, else the infographic's.
- **Scroll Panel**: the infographic at the panel's width, the panel at most 80% of the window's height with the
  theme's thin scrollbar, focusable so a keyboard scrolls it. A short infographic draws whole, with no panel.
- **Lightbox**: each page a thumbnail link to `#lb-<section>-<n>`; the page full size on a dimmed overlay, shown by
  `:target`, with a Close link (×) back to the thumbnail. No script; the browser's Back closes it too.
- Infographics and slides are drawn in their own colours, as a diagram is; the frames around them follow the theme.

## Publishing

- A publish reads every connected source again, as the person publishing, and builds with what it reads: the
  published site always shows the source as it was at that publish. The api reads; the build only draws
  (blueprint reads-and-publish.md).
- **The publisher's own access is checked each time**, with a new grant, when connecting and again at every publish. Any
  access that opens the item is enough, a Viewer's included. Someone who has lost it, or a plan that was deleted, is in
  the Trash or is archived, stops the publish as below, whoever connected the section.
- A source that can't be read stops the publish with the section's page and words ("The Articles section on
  /journal couldn't read Changelog. Open it, or disconnect the section."), and nothing goes live. Sections of one kind
  that share a source and a reason are said **once**: "7 Cards sections on the home page couldn't read Kanban. This plan
  is in the Trash. Open it, or disconnect the sections.", and on several pages, "3 Cards sections, 2 on the home page
  and 1 on /team, couldn't read Kanban.", with a **Show Me** for each page.
- **A visitor never learns the name of an empty source.** A published section with nothing in it says "Nothing to show
  yet."; the editor names the source and what it lacks ("Kanban has no rows to show."). A Table's and a Carousel's names
  for a screen reader are "Table" and "Articles", never the plan's or the folder's.
- A change in a source reaches the site only when the site is published: the site's owner chooses when their site
  changes. The editor makes a waiting change plain, by comparing what it reads now with the version each section's
  source had in the live build (`PublishStatus.connected`, by section id); a source not read yet is not known to have
  changed.
  - **Changes to publish** (the Publish pill's dot and count, and the status line) counts each connected source whose
    content changed since the live build once, however many sections show it, beside the site's own changes
    ([Publishing](../040-publishing/publishing.md) "Changes to publish").
  - The Publish sheet lists them under **Updated Since You Published**: each source's app logo, its name, "Updated in
    livedocuments since you published" (and how many sections show it, when more than one), and **Show**, which
    closes the sheet and selects the section on the canvas.
  - On the canvas each such section carries a second pill beside its Live badge, amber: "Updated in livedocuments
    since you published" (the source's own app). The Design panel's From says the same, with **Publish to Show
    It**, which opens the Publish sheet.
  - After the publish, the live build's versions match the reads, and all three go.
- Publishing makes what a connected section shows public at every address of the site. Connecting says so
  ("Publishing makes it public" above).
- A diagram tab's, a slide's and an infographic page's SVG is a file on the site's address
  (`/_assets/diagram.<hash>.svg`, `slide.<hash>.svg`, `infographic.<hash>.svg`), and a card's picture is one
  of the site's pictures, as a design page and an article's cover are.
- **Shown on**: the source app does not yet show "Shown on <site>". Recording the back reference needs a new table
  in the index's D1 database, so it is a follow-up ("Not yet" below).

### What a rule may publish

A rule publishes with nobody looking, and reads as its author. Someone else who edits the site could point a section at
an item only that author can open, so a rule may publish a connected source only when one of these holds:

1. **It is live already.** That exact source is in the build that is live now, so it was made public before. Changes to
   its content go out as ever.
2. **Whoever put it there can open it.** The person who put that source on the site is known, still edits the site, and
   can open the source themselves at that moment. They are asked for at every run, beside the rule's author, and
   nothing of either answer is kept. When both are one person, one read does both.

- **The exact source** is everything that says what is shown: the item or folder, the tab, board, sheet, pages or
  slide, its fields and filters, how it shows and how many. Only its name and a form's button words are left out. The
  same item with another part chosen is another source.
- **Who put it there** is recorded by the server as the content is saved, from the signed-in person making the write,
  never from anything a client says. A source moved or copied within the site keeps the person it had. One taken off
  and put back is held to both people, as is one that reached an editor from someone else's unsaved change.
- **Nobody known** counts as unable: a source from before this was recorded, one a rule's Revert to Snapshot brought
  back, and one that came with a tab shared from another site. So do a guest, someone who has left the site or can edit
  only one tab of it, and a closed account.
- **A folder** that may be published shows its articles as ever. An article in it that is not live yet needs the person
  who connected the folder to be able to open it too; one that only the rule's author can open stops the publish.
- **Refused**, the source is not read, and the publish stops before anything is uploaded. The message names the section
  and its page, never the item. **Show Me** goes to the section. Publishing by hand makes it live, and from then on 1
  holds.
- **The index can't be reached**: nothing is published, and the message says the section couldn't be checked.

Publishing by hand is as it was: the person publishing is looking at the page, and reads it as themselves.

### Republishing when a source changes

**Republish When This Changes** makes a rule ([Automations "Shortcuts"](../013-workspace/automations.md#shortcuts)):
five minutes after the last edit to the source the site publishes, at most once in ten minutes. The sources are read
as the rule's author with a grant made for that run alone, at View, for the items the site shows and nothing else.

## Page weight

A post and a docs page stay under 60 KB of HTML and CSS together, as every page does
([Publishing](../040-publishing/publishing.md) "Budgets"); the build's tests hold a long article and a 64-page
knowledgebase's page under it, and a post with six pictures in its writing. The docs search and form scripts are each under 2 KB gzipped, on the pages that use
them only.

## Share roles

| Role        | May                                                                                                               |
| ----------- | ----------------------------------------------------------------------------------------------------------------- |
| Editor      | Connect, Change Source, Refresh, Disconnect; the sheet and the Design panel's From (a Cards section's Fields too) |
| Participant | See connected sections with their own access; Refresh                                                             |
| Viewer      | See connected sections with their own access                                                                      |

## Not yet

- **A diagram in the site's dark theme**: livediagram's export draws a diagram as its author drew it; an export in
  the reader's appearance (`render.svg?appearance=dark`) needs a change to livediagram's read.
- **A page per card**: a card is drawn in its section only; a collection page per card (`/menu/[slug]`) is later.
- **Worked-out fields and people on cards**: Calculated fields need the items read's `include=calculated`; people
  are left out on purpose.

- **Shown on <site>** in the source app: an index table of `(source item, site)` pairs, written at publish.
- **Charts and drawings inside an article's writing**: a zone holding anything but pictures needs the source app's
  renderer; the post leaves it out.
- **Tags**: livedocuments articles carry none, so the list filters by folder only.
- **Republish when the source changes**: a publish takes the current content; changes are counted, not pushed.
- **Reading a sheet's rows as a filter's choices**: Is takes typed words; a list of a column's values would send values
  of a column the section doesn't map.
- **Sheets as data** (a chart's numbers from a liveplanner sheet, the approved desktop's Data tab "Bars From"): live
  data for site sections is a later step.

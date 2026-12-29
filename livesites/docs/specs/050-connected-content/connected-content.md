# Connected content

A **connected section** shows work from another liveworkspace app, read from that app at the time it is shown: in the
editor, as the person editing can read it; on the published site, as it was when the site was last published. The
site never holds a second copy to edit. Four kinds, the Section Library's **Connected** group
([The Section Library](../030-site/section-library.md)):

| Kind         | From                                | Shows on the site                                                                     |
| ------------ | ----------------------------------- | ------------------------------------------------------------------------------------- |
| **Articles** | livedocuments articles              | A blog or news list, and a page per article under a route (`/journal/<slug>`), a feed |
| **Docs**     | a liveknowledge knowledgebase       | `/docs/...` pages with the page tree as side navigation, search and Previous and Next |
| **Forms**    | a liveplanner plan's published form | The form's questions as the site's own form; answers land where the form sends them   |
| **Designs**  | a livedesign design's pages         | A gallery or a showcase of the chosen pages as pictures                               |

## Names

- The **source** is the item a section reads: an article document, a folder of them, a knowledgebase, a plan's form,
  a design. Its app is the **source app**.
- The **link** is what the section keeps (`SiteSection.source`, [The site model](../030-site/site-model.md)): the
  source app, the item, its name when connected, and how it shows. Nothing in it is secret except as the source
  already makes it public (a form's public code), and it opens nothing by itself.
- The **content** is what a read of the source answers, already shaped for display (`ConnectedContent`): an
  article's title, date, author, cover, reading time and body; a knowledgebase's page tree and pages; a form's
  questions; a design's pages as pictures. It holds only what the site draws.
- A **post** is an article's own page on the site; a **docs page** is a knowledgebase page's.

## Reading a source

Every read is the reading person's own: the same rule as live embeds and sheet sources
(liveworkspace/docs/specs/004-index/live-embeds.md "Each reader's own access").

- livesites's api asks the index for the person's grant on the item (`POST /api/index/items/:id/grant`, with the
  person's own token) and reads the item from its app with that grant (`X-Index-Grant`), through the app's existing
  reads: a document's tab, a knowledgebase's tabs, a plan's form link and its public form, a design's page as SVG.
  No new door is added to any app, and no key of another app is held.
- A person who cannot open the item gets nothing: the index refuses the grant, and the section says "You can't open
  this article any more" with **Open in livedocuments**.
- Only a signed-in person reads sources: a guest, a link visitor and an API token are refused (`401`, "Sign in to
  connect content"). Connecting is an Editor's; drawing a connected section on the canvas reads as whoever is
  looking, and someone who cannot read the source sees its last name and "Connected to Changelog" in place of its
  content.
- Reads are bounded: 60 articles a section, 200 knowledgebase pages, 12 design pages, 64 questions, each body cut at
  200 KB; a read that takes longer than 15 seconds fails with "livedocuments didn't answer. Try again."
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
  "liveplanner · Form · Answers go to a sheet", "livedesign · 6 pages"). Articles also list folders that hold
  articles ("livedocuments folder · 18 articles"). A search field filters as the person types.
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
  - **Designs**: which pages (all, or chosen), and Show (**Gallery**, **Showcase**, **Filmstrip**, **Browser
    Frames**, **Stack**, **Mosaic**).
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
  "No designs yet" (livedesign).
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
- The Design panel shows **From** for a connected section: the source's logo, its name and **Live** in green (a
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
  - **Designs**: a gallery of the design's pages by name, each a frame to put a picture in (Mosaic for Mosaic, Strip
    for Filmstrip, Grid for the rest).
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

| Kind     | Show (variant)                              | How it lays the content out                                                                   |
| -------- | ------------------------------------------- | --------------------------------------------------------------------------------------------- |
| Articles | **Latest 3** (`articles.connected`, Cards)  | The three newest as cards in a row                                                            |
|          | **Grid** (no card of its own)               | Cards three across, as many as chosen                                                         |
|          | **List** (`articles.list`)                  | One article to a row, its words beside the date                                               |
|          | **Featured and List** (`articles.featured`) | The newest large, the rest as rows beside it                                                  |
|          | **Index** (`articles.index`)                | A compact index: the date in a column, the title beside it, no first words                    |
|          | **Carousel** (`articles.carousel`)          | Cards in a row that scrolls sideways and snaps, the next one peeking                          |
|          | **Magazine** (`articles.magazine`)          | The newest across the width, its cover beside its words, the rest three across under it       |
| Docs     | **Sidebar** (`docs.connected`)              | The page tree on the left, the page beside it                                                 |
|          | **Right Rail** (`docs.rail`)                | The page first, the tree in a ruled rail on its right                                         |
|          | **Focus** (`docs.focus`)                    | One centred reading column, the tree folded into a Pages disclosure above it                  |
|          | **Cards** (`docs.cards`)                    | The front page, then each top-level page as a card with its first words; other pages: Sidebar |
|          | **Help Centre** (`docs.help`)               | The front page's title and search on a tinted band, then each top-level page's group of links |
|          | **Contents** (`docs.contents`)              | The front page, then a numbered table of contents in columns; other pages: Sidebar            |
| Forms    | **Stacked** (`form.connected`)              | One question under another                                                                    |
|          | **Two Columns** (`form.columns`)            | Short answers two across, long answers and choices across the width                           |
|          | **Card** (`form.card`)                      | The form on a raised card                                                                     |
|          | **Split** (`form.split`)                    | The form's heading and words on the left, the questions on the right                          |
|          | **Inline** (`form.inline`)                  | The questions side by side in one wrapping row, the button at its end                         |
|          | **Underlined** (`form.underlined`)          | Editorial: small capital labels over open fields ruled underneath                             |
| Designs  | **Gallery** (`design.connected`)            | The pages three across, each with its name                                                    |
|          | **Showcase** (`design.showcase`)            | The first page large, the rest in a row under it                                              |
|          | **Filmstrip** (`design.filmstrip`)          | Large pages in a row that scrolls sideways and snaps                                          |
|          | **Browser Frames** (`design.browser`)       | Each page in a browser window, two across                                                     |
|          | **Stack** (`design.stack`)                  | Each page at full width, one under another, numbered                                          |
|          | **Mosaic** (`design.mosaic`)                | The first page large over two rows, the rest filling in around it, each page whole            |

A sideways row (Carousel, Filmstrip) scrolls with the theme's thin scrollbar and snaps to each item; on a phone each
item takes most of the width. Help Centre's search field is the docs search (hidden until its script runs); in the
editor it is drawn, inert, so the layout reads as it will.

Every Show reads well with one item as with many: one post in a Grid, Latest or Carousel is a lead, its cover beside
its words (a card again on a phone); one page in a Gallery, Browser Frames or Showcase takes the row, up to 880px; one
page in a Mosaic takes the row; and Contents with no pages under its front page draws no empty Contents. A design page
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
  its refusals are shown beside their questions.
- **Spam**: a hidden honeypot field (liveplanner's `website`, dropped silently when filled), and a time trap: the
  form's small script stamps when the page loaded, and the host refuses a post made less than 3 seconds after it
  ("That was quick. Wait a moment and send it again."). A post with no stamp (the script didn't run) is held to the
  honeypot and liveplanner's own limits (60 a minute per network, 500 answers an hour per form). Turnstile is not
  used: the platform has none configured.
- **Success and errors**, in the theme: the form's own confirmation ("Thanks, we'll be in touch") replaces the form;
  an error says what happened ("This form isn't taking answers right now.") and keeps the answers typed. With the
  script, without leaving the page; without it, the host answers by sending the visitor back to the page at the
  form's success or error message (`#form-sent-<id>`, `#form-error-<id>`), which the page shows with no script.
- **Abuse**: a form question that asks for a password or card details stops a publish on a free address, as the
  site's own fields do ([Abuse](../040-publishing/abuse.md) "Checks before a publish").

## Designs

- The chosen pages of a livedesign design, each drawn by livedesign's own SVG export at publish and served as a
  picture from the site's address (never inline), with its page name as its words.
- Laid out by its Show ("Layouts"): **Gallery**, a grid of the pages, two or three across; **Showcase**, one large
  with the rest in a row under it; **Filmstrip**, **Browser Frames**, **Stack** and **Mosaic**.

## Publishing

- A publish reads every connected source again, as the person publishing, and builds with what it reads: the
  published site always shows the source as it was at that publish. The api reads; the build only draws
  (blueprint reads-and-publish.md).
- A source that can't be read stops the publish with the section's page and words ("The Journal section on
  /journal couldn't read Changelog. Open it, or disconnect the section."), and nothing goes live.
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
- **Shown on**: the source app does not yet show "Shown on <site>". Recording the back reference needs a new table
  in the index's D1 database, so it is a follow-up ("Not yet" below).

## Page weight

A post and a docs page stay under 60 KB of HTML and CSS together, as every page does
([Publishing](../040-publishing/publishing.md) "Budgets"); the build's tests hold a long article and a 64-page
knowledgebase's page under it, and a post with six pictures in its writing. The docs search and form scripts are each under 2 KB gzipped, on the pages that use
them only.

## Share roles

| Role        | May                                                                                |
| ----------- | ---------------------------------------------------------------------------------- |
| Editor      | Connect, Change Source, Refresh, Disconnect; the sheet and the Design panel's From |
| Participant | See connected sections with their own access; Refresh                              |
| Viewer      | See connected sections with their own access                                       |

## Not yet

- **Shown on <site>** in the source app: an index table of `(source item, site)` pairs, written at publish.
- **Charts and drawings inside an article's writing**: a zone holding anything but pictures needs the source app's
  renderer; the post leaves it out.
- **Tags**: livedocuments articles carry none, so the list filters by folder only.
- **Republish when the source changes**: a publish takes the current content; changes are counted, not pushed.
- **Sheets as data** (a chart's numbers from a liveplanner sheet, the approved desktop's Data tab "Bars From"): live
  data for site sections is a later step.

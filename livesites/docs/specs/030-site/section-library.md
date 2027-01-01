# The Section Library

Where a page's sections come from: the **kinds** of section, gathered into six galleries on the editor's category
bar, and each kind's **variants**, cards in its gallery, each always showing a live preview in the site's own theme
([Site editor](../004-interface-design/site-editor.md) "The category bar"). The preview stands alone on a stand-in
site of four sample pages (Home, Work, About, Contact), so a header's or footer's card lists real-looking links. One press inserts one; a drag drops it
where the pointer lets go. Code: `packages/templates/src/site/`.

## Kinds

Hero, Features, Work, Text, Gallery, Video, Embed, Testimonials, Team, Pricing, FAQ, Contact, Call to Action, Logos and
Stats, then Header and Footer (`LIBRARY_KINDS`). Each has a one-word **short name** for the bar (`short`: Testimonials is
**Quotes**, Call to Action is **Action**, the rest their own name) and a one-line **blurb** saying what it is for
("What it does, point by point, each with an icon or a picture."), its flyout's line. A site has one header and one footer, shown on every page
([The site model](site-model.md) "Sections"): choosing a Header or Footer variant replaces the site's own, its words
kept. Then the **Connected** group, Articles, Docs, Forms, Sites, Diagrams, Cards, Slides and Infographics
(`CONNECTED_LIBRARY_KINDS`): each tile is drawn
with sample content, and inserting one opens Connect Content for it
([Connected content](../050-connected-content/connected-content.md)).
Then **Concept Graphic** (`concept`, `CONCEPT_LIBRARY_KIND`): a pyramid, a funnel, a timeline, a cycle and the other
concept graphics, drawn by the section itself from rows a person writes (Concept graphics, below).

## Variants

Every layout that sets its content in a column takes the **wide** width (1280 px), as its neighbours do, so the edges
of a page's sections line up down the page; only a menu of one column (Price List under four plans) and the layouts
built to be narrow keep a narrower one. A part that runs the window's full width (Filmstrip's strip) **bleeds** past
the column (`bleed`, site-model.md) while the section's words keep it.

Every kind has **at least six** genuinely distinct layouts (`SECTION_VARIANTS`, 90 or more across the fifteen
kinds; Thomas, 2026-12-20: "Each sub category or category in the palette should have at LEAST 6 impressive options, no
less"). Distinct means a different structure (a split, a bento, stacked cards, a ruled list, an editorial run, an
asymmetric lead), never the same structure in other colours. Each kind's, in its gallery's order (the ones added for
the floor described):

- **Hero**: Split, Centred, Statement, Panel, **Editorial** (the headline across the page, a rule, then the words
  beside a wide picture) and **Cover** (a wide picture first, the headline and the words in a row under it).
- **Header**: Classic, Centred, Bar (a band in the text colour; where the palette drawn is dark, a dark theme or the
  dark palette, the band is the theme's surface with the text colour, never a light strip over a dark page), **Centred Links** (the brand at the left, the links at the page's true centre, a
  button at the right; from Tablet the links fold into their menu at the right and the button steps out, its page
  being in the menu), **Floating Pill** (brand, links and button on a rounded bar in the surface colour, the brand inset clear of its
  rounded end) and **Two
  Rows** (the brand and a button over a full row of links under a rule; the links keep their line until a phone,
  where the bar folds back into the brand and the menu).
- **Features**: Icon Grid, Side List, Alternating, Cards (pictured when any point has a picture, each point with none
  drawing built-in art no other card of the section draws; with no picture at all, each card leads with its icon on an
  accent tile, never the same art over and over), **Bento** (tiles of
  mixed widths in pairs, the wide one changing sides row by row and holding a wide picture, the narrow one beside it
  drawn in the accent and framing a square picture on the page's colour, so the room its taller neighbour gives it is
  never an empty slab; each tile's icon and words at its head, its picture at its foot, a point with no picture of
  its own drawing art no other tile does) and **Steps**
  (numbered accent discs joined by a rule, left to right, in rows as even as can be, at most four a row: five are
  three and two, seven four and three, never one left alone; no rule runs out of a row's last step; one under another
  on a phone).
- **Text**: Prose, Split, With Image, Pull Quote, **Statement** (a small heading beside the words set at Heading 3,
  a small round portrait beside the buttons) and **Letter** (the words on a sheet of the page's colour laid on a
  tinted band, signed with a small round portrait).
- **Gallery**: Grid, Mosaic, **Filmstrip** (the intro in the wide column, its heading lined up with its neighbours',
  then tall pictures edge to edge on an accent strip that bleeds past the column to the window's full width, captions in the accent's ink; three across from Tablet, a row to
  swipe on a phone), **Lead Picture** (one square picture beside four small, two by two; the rest in rows of three
  under them, one alone running the full width), **Story** (ruled rows read top to bottom, each a large number and
  caption in a narrow column at the left of a wide picture, always on the same side) and **Framed** (each picture in a
  mount of the surface colour, three across, two on a phone).
- **Work**: Grid, Index Rows (ruled rows of meta, title and line, with a project's own picture beside each from
  Desktop; a project with no picture is a row of words alone, as a CV's jobs, a programme or a list of essays read, and
  built-in art never stands in), Feature, Swipe Row (up to four across, more wrapping to a new row; two at Tablet; a row
  to swipe on a phone), **Case Studies** (each project one tinted panel, its picture flush
  to one edge and its meta, title and story padded beside it, sides turning) and **Showcase** (projects one under another, each on the full width, its
  picture at the section's Size, its title beside its line). How their pictures sit: "Pictures, whole or filling" below. A project may link to a page or an address: "A project's link" below.
- **Team**: Portraits, List, Cards, **Circles** (round portraits, the names centred under them), **Side Intro** (the
  intro at the left, portraits two across beside it) and **Lead and List** (one person large, the rest as ruled rows
  with small round portraits, level with the lead's name).
- **FAQ**: Side Intro, Two Columns, Centred, **Numbered** (each question numbered large on its own ruled line),
  **Tiles** (the questions in tiles with a speech mark, two or three across) and **Accent Panel** (the intro on an
  accent panel as tall as the answers beside it).
- **Testimonials**: Cards, Big Quote, Columns, **Spotlight** (the first quote large on an accent card, the rest on
  cards beside it), **Centred** (one quote centred and large, its portrait and name under it) and **Rows** (each
  quote on a ruled line, its author to the left).
- **Logos**: Row (an even grid of up to six across, three at Tablet, two on a phone, so no logo is left alone on a
  line), Grid, Band, **Badges** (the logos in outlined pills, centred), **Ruled List** (a heading beside the
  logos in two ruled columns), **Big Names** (the logos set large in a centred run, every other name quieter; a
  long name in a big type scale wraps at its space rather than running off the page), **Ruled Wall** (the logos in a
  wall of tiles four across, three at Tablet, two on a phone, hairlines in the rule colour between and round them)
  and **Marquee** (one row that scrolls sideways without end, its logos repeated, pausing under the pointer; under
  reduced motion or a still theme it stands still, the logos wrapped and centred). Every Logos layout draws pictures
  and words alike ("A logo may be a picture").
- **Stats**: Big Numbers, Cards (Heading 2 from four cards a row), With Intro, **Accent Band** (the numbers in
  Heading 1 on an accent band, words in its ink), **Ledger** (each number on its own ruled line with its label beside it, stacked under it on a
  phone) and **Spotlight** (the first number leading on a tall card of its own in Heading 1, its words at
  the foot; the rest running down beside it, each on its rule, the number left and its words right).
- **Pricing**: Cards, Rows, Split, **Highlighted** (the plans as outlined rows, the one most choose opened up on an
  accent card, its points beside its price), **Ruled Columns** (open columns, each under a bar of one weight so the
  names and prices share a line, the chosen plan's bar in the accent and the others in the surface colour, each price
  in Heading 1) and **Price List** (a menu: each plan's name and price on a rule, its
  points ticked under it; one column, two from four plans; the section's own buttons centred under it).
- **Call to Action**: Accent Band, Centred, With Image, **Big Type** (the ask in Heading 2 over the full width, a rule, then the
  words and the buttons), **Inset Card** (a card in the text colour held inside the page, centred) and **Slim Bar** (a
  sparkle disc, a short line and the buttons in one slim tinted strip).
- **Contact**: Details and Form, Form, Details, **Accent Panel** (the intro and the details on an accent panel joined
  to the form), **With Picture** (a tall picture beside the intro, the form and the details; the picture steps out
  from Tablet) and **Directory** (each way to reach you on its own ruled line, its value set large; no form).
- **Footer**: Simple, Columns, Big Name, **Centred** (the brand, its line, the columns and the small print all
  centred), **Statement** (the site's line set large beside the columns, the name and the small print under a rule)
  and **Accent Card** (the footer on an accent card inset from the page's edges; its columns wrap beside the brand,
  however many there are).

#### Built with livesites

Every page ends with one quiet line after its footer, "Built with [logo] livesites" (Thomas, 2026-12-29: "Add
a Built with livesites bit in the footer unless the user is Pro and switches off when they publish or edit footer
sidebar"). It is drawn as liveplanner ends a public form ("Made with" and its logo; Thomas, 2026-12-29: "Built with
livesites needs to use the logo, like liveplanner does at the bottom of forms"): the words in 13 px, then the real
livesites logo, its prism mark (18 px, @liveworkspace/brand's `brandMarkSvg` for livesites) and its wordmark (15 px,
semibold, "live" in the livesites cyan, "sites" in the theme's ink). The words and logo are one link to
`https://www.livesites.app/` (`rel="noopener"`, no tracking parameters), and nothing follows them: the line has no
Report link (Thomas, 2026-12-29: "remove the report button btw"); a site is still reported at its Report path
([Abuse](../040-publishing/abuse.md) "Reporting a site"). A page with no footer section ends with the line alone. It
is centred, in the theme's muted colour on its background, so it follows every theme light or dark.

- **CSP-safe:** the host sends `style-src 'self'` ([Hosting](../040-publishing/hosting.md) "Headers"), so the line
  carries no style attribute, script or picture of its own: its look is classes of the build's stylesheet, and the
  mark is that stylesheet's background picture, `_assets/built-with.svg`, a file the build writes once (attributes
  only, no style). The editor's frame and the Preview, which have no build files, give the same rule a `data:` picture.
  The build keeps its own copy of the mark, and a test holds it to the brand's drawing.
- **One markup, everywhere:** `@livesites/site-build`'s `built-with.ts` draws it for the published build, the
  editor's Preview and the editor's canvas (`SiteFrame`'s `builtWith`), so what the editor shows is what visitors get.
- **The setting**, drawn the same in both places: a group titled **Built with livesites**, one row (the line as
  visitors see it, and a small switch named Show "Built with livesites"), then one short line.
- **Free:** always on. The switch is on and locked (a lock in its knob); the line reads "Pro can hide it." with the
  outline Pro badge and a quiet **Upgrade** link to the account's Subscription settings.
- **Pro:** on by default, one setting of the site (the registry's badge, through `PUT /publish/badge`), in two
  places: the Publish panel's **Built with livesites** section and the Design panel's **Built with livesites** group
  while a footer section is selected. A change takes effect at the next publish, and the canvas follows it at once.
- **The api decides:** every build reads the owner's plan, never the setting alone, so a Free owner's site builds
  with the line whatever the setting says. With Pro off, anyone may hide it.

### Over a picture

Some layouts draw their section over a background picture or video, with an overlay so the words read
([The site model](site-model.md) "Sections and nodes"; Thomas, 2026-12-29: "have a few of each templates for
categories that use image backgrounds too where it looks good"). Their sample's picture is a built-in one, so the
gallery card always shows it in the theme's colours; the section's picture (`SectionContent.image`) is the
background's, its description kept with it (`alt` on the box, never drawn: a background is decorative). Each reads in
light and dark at every breakpoint: the overlay is the Text role at 65 per cent (a card of the page's colour holds
the words in Photo Card, over a 20 per cent tint), and the words follow it, at least 4.5:1 over the lightest
picture in a light theme and the darkest in a dark one.

- **Hero**: **Full Bleed Photo** (a tall band, the headline, words and buttons centred over the picture), **Video
  Hero** (a tall band over a looping video, its poster until it plays, the words at the left, the line and
  buttons in a row under the headline) and **Photo
  Card** (the picture fills a tall band; the words on a card of the page's colour at its left, the card full width
  from Tablet).
- **Text**: **Over a Picture** (a short run of words centred on a tinted picture).
- **Features**: **Over a Picture** (the intro, then the points on outlined tiles over the picture, one under
  another on a phone). Its built-in picture is Waves, open at the top behind the intro: the tile art (Grid) drew hard
  tiles of its own behind the heading and the outlined tiles, and a tile's edge cut through the eyebrow's first letter.
- **Testimonials**: **Quote over Photo** (one quote large and centred over the picture, its author under it; 1 to 1)
  and **Cards over Photo** (the quotes on cards of the page's colour over the picture, a row to swipe on a phone).
- **Stats**: **Over a Picture** (the numbers in Heading 1, each under a rule, in a row over the picture, two by
  two on a phone).
- **Call to Action**: **Photo Band** (the ask and buttons centred over a picture running the band) and **Photo
  Panel** (a rounded panel inside the page, its own picture behind it, the ask at its left and the buttons at its
  right; the buttons under the ask from Tablet). Its picture is the panel's, a group's background.
- **Contact**: **Form over Photo** (the intro and details at the left over the picture, the form on a card of the
  page's colour at the right; under them on a phone).

**The background carries across a swap.** A layout drawn over a picture builds its background from the section's
picture, so swapping to one shows the picture there, and swapping away puts it in the new layout's Image. The
person's own choices (a video, the overlay, Fit, Position) go with the section: to another layout over a picture
they apply there; to one with none they stay on the section, unshown, for the next. A background the person set
themselves on a layout that has none stays as it is through any swap, and so does a gradient, pattern or design
the person set (no layout draws one).

### Where the answers go

A Contact section with fields is a working form on the published site (Thomas, 2026-12-28): its fields sit in a real
form that posts to the site's own address (`/_contact/<section id>`, [Hosting](../040-publishing/hosting.md) "Contact
answers"), and its button with no link of its own sends it. The form is the innermost block holding every field and
that button, so a details panel beside it (the address, the phone, the hours) is never part of it. The visitor sees the
section's thanks in place of the form's fields and button only, in a box with the form's own padding, width and ground and no taller than its words, the details staying, or why it couldn't be sent, in a notice inside the form's own box, under its button and as wide as the form (never a
column beside it, however the section lays it out). In the editor the form stays a drawing and sends nothing. Its section's Design panel has
**Send Answers To** under Look, one or the other, never both (`sendTo`, absent is Email):

- **Email** (the default): each message is emailed to the site owner's own account email, the verified address they
  sign in with, and to no other. Its subject is "New message from <site name>", it lists every answer by its field's
  label, and replying to it answers the visitor (Reply-To is the form's first email field, when it reads as an
  address).
- **Plan**: each message becomes one card in a liveplanner plan the person edits whole. Three dropdowns: the plan
  (theirs, read with their own token), then its **card type** and **status**, from the types and columns the plan's
  boards show (liveplanner's `GET /api/projects/:id/card-targets`). Choosing a plan picks its first type and column.
  The card's title is the answer to a field whose label says Name, else the first answer; its description is every
  answer by label; the visitor's address, when there is one, is its From email; it is made by "<site name> contact
  form" at the foot of its column. The card is made for the person who chose the plan (`sendTo.chosenBy`, below),
  never for whoever owns the site. A type or column that is gone takes nothing, and the visitor is told it couldn't
  be sent. Until a plan, type and status are all chosen, the published
  form emails the owner. Choosing Plan is kept as soon as it is chosen, before any plan is picked (a reload or another
  editor still sees Plan), and What Gets Published says the form sends to email until its plan is chosen
  ([Publishing](../040-publishing/publishing.md) "The Publish panel" 5).

**Who chose the plan** (Thomas, 2026-12-29, security review decision B). The plan a form sends to is someone's: the
Editor who picked it, who may not be the site's owner. The api stamps that person on the section as
`sendTo.chosenBy` (their account id) whenever the site is saved, by any path (an editor's save, an agent's change, a
template): a Plan destination whose plan the stored site already sends to keeps its chooser, and any other is the
writer's. What the client sends there is never read, and a copy of the site carries no chooser, so the copy's
owner is asked for. A form saved before the stamp existed has none, and is read as its owner's.

- When a message arrives, its card is written for the chooser only while they can still edit that plan whole (the
  plan's grant for them, which liveplanner checks on every card): a plan of their own, one in a team's space while they
  are in that team, or one in somebody's own space they were added to. An Editor who made a plan for the answers (below)
  is that plan's chooser, so their own plan is never refused for not being the site owner's.
- When the chooser can't (they left the plan, it was trashed, they left the team), no card is made: the message is
  emailed to the site owner's verified account email instead, as an Email form's is, saying the plan couldn't be
  reached, and the visitor is told it was sent.
- When liveplanner can't tell whether they can (accounts or the index out of reach) and so makes no card (its 503
  `not_checked`), the message is emailed the same way, saying only that the card couldn't be added just now, and the
  visitor is told it was sent. Nothing else is taken as that answer: a request to liveplanner that fails or times out,
  or any other refusal of its, may have come after the card was written, so the visitor is told it couldn't be sent and
  nothing is emailed. The owner's address is read from accounts, so while accounts is out of reach there is nothing to
  email: the visitor is told it couldn't be sent.
- A Contact form's message is only ever said to be sent once its card is made or its email is accepted: an email that
  fails is a message that couldn't be sent.
- The editor says so before a message is lost to it: the form's **Send Answers To** shows "The plan this form sends to
  can't be reached." under its dropdowns, in the notice style, and What Gets Published lists it
  ([Publishing](../040-publishing/publishing.md) "The Publish panel" 5), both from the api's reach check
  (`GET /api/sites/<id>/publish/contact-reach`, asked when the panel opens). Choosing the plan again, as an Editor who
  can edit it, makes them its chooser and clears it.

**A plan made for the answers** (Thomas, 2026-12-29: "should offer to create one configured correctly for them"). With
Plan chosen, the panel offers to make the plan rather than send the person to liveplanner first:

- With no plans, in place of the plan dropdown, a quiet empty state (the plan glyph, **No Plans Yet**, "Make one set up
  for this form: its fields, and a board of New, Replied and Done.") with a **Create a Plan for Answers** button. With
  plans, the plan dropdown's last option is **Create a New Plan…**. The empty state slides out as the plan made takes
  its place, and the Card Type and Status row slides in.
- Either makes, in one step, a plan in the person's own liveplanner, as a plan they make there would be (theirs, in
  their default folder): named "<site name> Enquiries"; one Board tab, **Enquiries**, filling its tab, with the columns
  **New**, **Replied** and **Done** (Done a done column); and one card type, **Enquiry**, the only one the board takes,
  whose fields are the form's own, by its labels and in its order (an Email field an email field, a Message box a long
  text field, every other a text field), but for the field whose answer is the card's title (the one whose label says
  Name). At most twelve fields become the type's. The section then sends to it: the plan, Enquiry and New are chosen.
- Each card made from then on fills the fields its type has by label, as well as its description; a card type with
  none of the form's labels takes the description alone.
- While it is being made the button (or the dropdown's option) reads **Creating Plan…** and is busy, taking no second
  press; a failure says why under it ("Couldn't make the plan. Try again.", or "Sign in to make a plan." for a
  guest) and leaves the section as it was.
- Only a signed-in person makes one, with their own account: a guest's button asks them to sign in. Like every Design
  panel control it is an Editor's; a Participant or Viewer never sees the panel.

A layout's numbers (a step's, a story picture's, a question's) and its marks are drawn by the layout, not content: a
swap carries the words, never them. Each layout has its own glyph on its card (`kind-icons.tsx`) and a one-line
**blurb** saying how it
lays its content out ("Three to six points in a grid, each with an icon."), shown on its card; a blurb is one
sentence of at most 60 characters. Beside it a **good for** line (`goodFor`, at most 70 characters) says when to choose
the layout; only `list_site_layouts` shows it, to an agent
([Sites for agents](../024-agents/site-for-agents.md#list_site_layouts)). A variant is a builder: content in, a section
tree out (`SectionVariant.build`), an auto-layout tree whose colours are theme tokens and whose sizes are text styles
and space tokens, so it takes any theme and reflows at Tablet and Phone with no work
([The site model](site-model.md) "Responsive with no work"). Its id, `<kind>.<name>` (`hero.split`), is stored on
the section.

**Headers fit every breakpoint.** At each of Desktop, Tablet and Phone a header's brand stays on one line, its
navigation's links on one line, and its button's words on one line, with room between them, for every site
template's words (`apps/live/e2e/site-header-fit.spec.ts`). The Classic and Bar headers put the brand, the
navigation and a button in one row: their navigation folds into its menu from Tablet ([The site model](site-model.md)
"Responsive with no work"), and their button is hidden at Phone (an override the Design panel shows), since its page
is in the menu and the brand needs the row. Floating Pill does the same on its rounded bar. Centred Links folds its
navigation into the menu from Tablet too, and hides its button from Tablet, since the brand takes the row's room
there. Centred and Two Rows put the navigation on a line of its own, so they keep their links at Tablet; on a phone
Two Rows folds back into one row, the brand and the menu.

**A header's hidden button is in its menu.** A header button hidden at a breakpoint where the navigation is its menu
(the Classic, Bar and Floating Pill headers' at Phone, Centred Links' from Tablet) is drawn at the menu's foot as a
button, full width, in its own style, under a hairline after the pages, so a phone visitor never loses the main
action ("Book a Table"). Only a button with a link of its own goes in, and only at the widths that hide it from the
row. The canvas draws it the same at Phone and Tablet as the published page does.

**Nested pages are dropdowns in the header** (Thomas, 2026-12-29: "When I nest one page under another header links should be dropdowns right?"). The navigation lists only the pages with no parent in it; a page with pages nested under it (by route, as the Pages sidebar shows them) is drawn as its link with a small chevron, and its nested pages open beneath it in a dropdown card while it is hovered or holds the keyboard's focus (CSS only, no script), a grandchild indented under its parent. The link itself still goes to the parent page. A nested page hidden from the navigation is left out; one whose parent is hidden rises to its nearest shown ancestor, or to the top level. In the phone menu the nested pages sit indented under their parent. On a nested page its parent's link is marked as
well (`aria-current="true"`, the same underline as the current page's `aria-current="page"`), so a visitor on /work/case-study sees **Work** marked, on the canvas and published. The dropdown opens and closes with a short fade and rise, none under reduced motion. A rounded bar holding the navigation does not clip what it holds, so the dropdown hangs below it. The Floating Pill header's button is a pill too, inset as its brand is (Thomas, 2026-12-29: "start free button looks broken on the right side of that header type"). At Phone, where that button is hidden, the inset goes with it, so the brand keeps the room to stay on one line.

**The site's name follows a rename** (Thomas, 2026-12-29: "if I change my sites name and the header text is "Untitled
Site" it should update it there and in footers automatically, unless I customised the name in the content already").
Renaming the site while it is open changes every header and footer word that still reads its old name, and the
footer's "© <old name>", to the new one, with the site's own name (`settings.name`), as one change
(`followSiteName`). Words worded otherwise are the person's and stay, so a template's brand keeps its own name.

**A footer column's lines are links** (Thomas, 2026-12-29: "how do I link Instagram to an actual instagram page
rather than it just being text"). Each footer column (an Item of a footer) is its title (the Item Title) over its
**lines**, a short list: each line its own `link` node named Item Point, in the plain look (`variant: 'ghost'`, the
Small text style), its colour the column's (the column carries the lines' colour, its title its own). Every footer
layout draws its columns this way (`chrome.ts` `columns`).

- **Where a line goes** is its `link`: a page of the site, a website, or an email address, set as a button's is. A
  website line opens in the same tab, as every link of the site does.
- **A line with no link is words**: drawn as text (a `<span>`), never a dead link, so an address or opening hours
  read as before. A line with no link whose words are an email address or a phone number goes there by itself
  (`mailto:`, `tel:` with its spaces taken out: `autoLink` in `@livesites/design/site`), so a Contact column's
  "hello@fieldwork.studio" and "0113 496 0213" are links with nothing set.
- **A linked line** is the column's own colour, with an underline on hover, so it reads as one of a list, not as an
  accent link.
- **What a column is built from**: its content's `points` (each line's words) and `pointLinks` (each line's link,
  at the same place), else its `text` split at each new line (an AI-written or older footer). Built from `text`, a
  line that names a social site (Instagram, Facebook, X, LinkedIn, TikTok, YouTube, Threads, Bluesky, Pinterest)
  gets that site's home page as a **placeholder link** (`https://instagram.com/`), for the person to replace with
  their own; What Gets Published notes a placeholder still in place (`link_placeholder`). Swap Layout and Shuffle
  keep every line and its link.
- **An older site's footer** (one whose columns hold their lines as one Item Text) is read as lines as it loads
  ([The site model](site-model.md) "Limits"), each line its own unlinked entry, so nothing is lost and the page
  reads as before.

**A header's logo sits left of its name** (Thomas, 2026-12-29: "Headers should allow me to have a logo to the left of
the site name"). The brand (the link in the Brand slot every header and footer variant draws) may carry a picture,
its `src`: drawn inside the link before the name, in the same row and vertically centred, as tall as the name's line
(32 to 40 px), its width its own, never cropped (it is fitted, not filled). Being inside the link, it goes home with
the name, and it is decorative (empty alt): the name says where the link goes. With none, the brand is the name
alone, with no gap. The logo is the same at every breakpoint and stays on a phone, beside the name; the brand's own
Show on Phone hides both. It is content (`SectionContent.logo`, read from the brand), so Swap Layout and Shuffle keep
it, and every header variant draws it. A site whose header was made before logos gets one the same way: the brand it
already has takes the picture. The published page and the editor draw it with the one renderer.

**A logo may be a picture** (Thomas, 2026-12-29: "Logos category has none that support logo images?"). Each item of
a Logos section is a logo: a picture (its Item Image, an `image` drawn as a logo, `logo: true`) and the company's
name (its Item Title). The picture is the person's own (Upload, Gallery, Search or a link, `src`) or one of the
**built-in logo marks** (`mark`, `LOGO_MARKS` in `packages/design/src/site/logo-marks.ts`): twelve invented marks,
each a small symbol with the name beside it in a lettering of its own, so a fresh section reads as a real logo cloud
(never a real brand's mark). A mark is drawn in the section's text colour with its one detail in the accent, and
the name it shows is the item's own, so renaming the item renames the mark. A logo with a picture draws the picture
alone, the name its alt text (a mark's name is its accessible name); with no picture, the name shows as words, as
before. Every Logos layout draws both, so a section can mix them. The kind's sample gives every logo a mark, so
the gallery and a new section show a logo cloud; a site template's logos are names (its own accreditations and
press), and a picture can be chosen for any of them.

- **Colours** (`logoTone` on the section): **Monochrome** (absent, the default) draws every logo greyscale and
  soft (62 per cent), full colour and strength under the pointer; **Original Colours** draws them as they are.
- **Logo Height** (`logoHeight` on the section, 20 to 96 px; absent is 36): how tall every logo is drawn, its width
  its own, never cropped; on a phone four fifths of it. A mark's name is set at half the height.
- Both are content (`SectionContent.logoLook`, read from the section), so Swap Layout and Shuffle keep them.
- A new logo (Add) takes the first mark none of its section's logos shows, so a cloud never repeats a mark until
  all twelve are used.
- Rendering is the one renderer's, in classes and the site's stylesheet (no style attribute: the published page's
  Content Security Policy allows none). A Marquee's repeat is `aria-hidden` and `inert`, so it is read and tabbed
  once. The editor draws it moving too, as the published page does (Thomas, 2026-12-29); it pauses while hovered, as it
  does for a visitor, and while it or one of its logos is selected, so a logo can be picked and its toolbar stays on
  it. A press on the repeat picks the Marquee itself.

### A header that stays in view

A header may stay in view as visitors scroll (Work Tracker 2132): `NodeProps.sticky` on the header's root, the same at
every size, chosen as **When Scrolling** in the Design panel. A new site's header has it; absent, it scrolls away, so a
site saved before is as it was. Swap Layout, Shuffle, a new header in its place and an agent's fill all keep it
(`section-look.ts`). Code: `sticky-header.ts`, `header-script.ts`.

- **One row stays**, slimmer once the page moves, never more than 74 px while its words keep to a line:

  | Layout                              | At rest, Desktop | Scrolled | At rest, phone | Scrolled |
  | ----------------------------------- | ---------------- | -------- | -------------- | -------- |
  | Classic, Bar, Centred Links         | 88 px            | 64 px    | 72 px          | 56 px    |
  | Floating Pill                       | 128 px           | 74 px    | 88 px          | 60 px    |
  | Centred, Two Rows (the links alone) | their own        | 65 px    | 72 px          | 56 px    |

  In Centred and Two Rows the first row scrolls away and the links stay; on a phone they are one row, as every layout is.

- **Nothing on the page moves.** The header slims by the page's own scroll (`animation-timeline: scroll()`): what it
  gives up in padding it takes back as margin under it, over as many pixels of scroll as it gives up, so what follows
  stays where it was to the pixel. The height is worked out from the header's own spacing and its bar's padding, not
  written down, so a header a person has made roomier slims as exactly. A browser without scroll timelines keeps the
  full height and still sticks. With reduced motion it slims in one step. On paper it prints once, at the top.
- **Its words stay readable over anything**: it stands on the page's background (Bar on its band, the pill on its own
  surface, any other on the background it was given), solid, over whatever scrolls beneath, with a hairline under it, or a
  shadow under the pill.
- **Jump links and the keyboard's focus stop clear of it** (`scroll-padding-top`, 16 px more than its height), and a Docs
  section's side column and a Split form's intro stick 24 px under it.
- **The phone menu** opens under it and scrolls inside itself, never off the screen. It closes on a second press, on Escape
  (the focus back on its button), on a press outside it and on a link within the page: the header's script
  (`_assets/header.<hash>.js`), on such a page alone, which also measures a header whose words wrap. Without the script
  the menu opens and closes by its button.
- The canvas is zoomed and panned rather than scrolled, so it draws the header at rest; **See It in Preview** shows it
  sticking.

### A feature's subtitle and detail

A Features item may also have a **Subtitle** (`subtitle`: a company, a place; the text node `Item Subtitle`, under the
title in the words' colour) and a **Detail** (`meta`: dates, a price, a time; `Item Meta`, small and quiet) (Work Tracker
2133). Each is optional, and an item without one has no gap where it would be. Code: `variants/features-words.ts` lays an
item's words out, `item-parts.ts` reads and adds the parts.

- **All seven layouts draw both.** `NodeProps.details` on the section's root says where the details sit, the same for
  every item: **Above** the title (`above`, and absent), **Beside** it at the end of its line (`beside`; under the title
  where four stand across and on a phone), or in their **Own Column** to its left (`column`). Only Side List has room for
  a column; every other layout, and a phone, draws it Above. An item with no detail keeps the column's room, so the
  titles stay in one line.
- **Words wrap between words**, never inside one, and a short detail (16 letters or fewer) keeps to one line.
- **A detail that was never drawn stays hidden.** Before this, a Features item kept a `meta` its layouts had no place for
  (from another kind, or an agent). It is kept as a hidden node and never appears by itself, through any Swap Layout or
  fill; the panel offers it by its own words (**Show 2018 to 2022**). One given by `change_site` from now on is drawn.
- **Swap Layout and Shuffle keep** every part's words and where the details sit, also through a layout that can't show
  one.

### Pictures, whole or filling

A **Work**, **Gallery**, **Features** or **Hero** section has one choice for all its pictures, `NodeProps.pictures` on
its root, and a picture may have its own (`show`, `shape`, `focus`); both are the same at every size (Work Tracker 2134).
Code: `pictures.ts` (`framedTree` settles the choice on each picture before the section is drawn, for the HTML, the CSS
and the published picture sizes alike).

- **Show**: **Whole** (`whole`), all of the picture inside its frame, at its own shape and never enlarged past its own
  size, on a soft ground; **Own Shape** (`own`), a frame of the picture's own shape; **Fill** (`fill`), the frame filled
  and the picture cut to it. The ground is 8% of the words' colour, so it suits a light or dark theme, a band or a card;
  in a card whose picture runs to its edges the card itself is the ground.
- **Shape** (`shape`): the frame's shape in place of the layout's: Square, 4:3, Tall, Wide or Banner. Auto, held as
  absent, is the layout's own.
- **Size** (`size`), in Showcase alone: the widest a picture is drawn, **480**, **720**, **960** or **Full** (the
  section's width). It starts at 720. Another layout remembers it and draws as it does.
- **Keep in View** (`focus`), one of nine places, for a picture that fills its frame: the part its frame does not cut.
- **A new Work section starts Whole**, so no layout cuts the words or the logo off a picture until someone chooses Fill.
  Any section saved before, and every new Gallery, Features and Hero (which mostly hold photos), has no choice and draws
  as it always has.
- **A video or an embed** takes Shape and Size only, since its player fits its own frame. **Built-in art** always fills:
  it is drawn for its frame and has no words to lose.
- **Swap Layout, Shuffle and `fill_section` keep** the section's choice and each picture's own, which goes wherever its
  picture does. The rules (`ls-whole`, `ls-keep`) are on a page only when a picture there needs them.

### A link's share picture

A **share picture** is the picture a website offers for links to it (its Open Graph image, usually 1200 by 630). Drawn in
a layout's own frame it came out at that frame's size, whatever its own: up to the section's full width in Showcase.
A project that links to a website shows its share picture at a sensible size instead (Work Tracker 2135). Code:
`share-pictures.ts`, which `framedTree` runs first, so the editor, the preview and the published page agree.

- **Which pictures.** The picture of a Work project whose link is a web address, when the picture is at a web address
  too and is the linked site's own: on the same site (`www.` and subdomains count as one site), or at an address that names itself a
  share picture (`opengraph-image`, `og-image`, `social-card`...). One that is known to be is recorded (`shareSrc`, the
  address it was recorded for, so a picture chosen in its place is never taken for one). An uploaded or gallery picture, a
  picture from anywhere else and built-in art are never share pictures unless recorded.
- **A choice wins.** The section's Show (Own Shape or Fill), Shape or Size, or the picture's own Show, Shape, Keep in
  View, Fit or width, draws it as any other picture. The section's Whole is what a new section starts with, so it is no
  choice: a share picture is always whole.
- **Its frame** is 1200 by 630, the whole picture inside it at its own shape, never cut, stretched or drawn past its own
  size, on the soft ground where it leaves room. The frame is the same before and after the picture loads, so nothing
  moves, and the same for every shape, so titles side by side line up.
- **Beside other pictures** in a row or grid (an uploaded picture, built-in art), it keeps the layout's frame, so the titles still line up.
- **Its size** by layout:

  | Layout       | Desktop and Tablet                                           | Phone          |
  | ------------ | ------------------------------------------------------------ | -------------- |
  | Grid         | The card's width                                             | The full width |
  | Index Rows   | The row's small picture column (Desktop only, as ever)       | None           |
  | Feature      | The project's width; the large project is half the section's | The full width |
  | Swipe Row    | The card's width                                             | The card's     |
  | Case Studies | Half the panel, with room round it                           | The full width |
  | Showcase     | Just under half the section, its title and words beside it   | The full width |

  At the full width of a phone the frame is about 185 px tall, so it never fills the screen.

- **Missing or broken.** A share picture that can't be fetched is left out, frame and all, in the editor, the preview and
  the published page, and the project reads as words alone. Publishing says so and goes ahead.
- **A link card's** picture ([Videos and embeds](video-and-embeds.md)) is a share picture too: whole, in the same frame.
  Beside the words it keeps the picture's usual third of the card, so the words are never squeezed.

### A project's link

A project in a Work section can go somewhere: a page of the site, a web address, or an email (Work Tracker 2101). It is
one link for the whole project, kept on its `Item` node (`NodeProps.link`, `ItemContent.link`), so a swap, a shuffle, a
move and a duplicate all carry it. Every Work layout sets it the same way (`project` in `variants/work.ts`) and the
renderer draws it in one place (`item-link.ts`), so no layout draws a link of its own.

- **Where it is.** The title holds the link, and the link's area is the whole project, so the picture, the title and the
  words beside them are one target with one tab stop:

  | Layout       | What a press anywhere on opens it                                  |
  | ------------ | ------------------------------------------------------------------ |
  | Grid         | The picture and the meta, title and line under it                  |
  | Index Rows   | The whole row between its rules, with its picture where it has one |
  | Feature      | The large project; each side project; each row under them          |
  | Swipe Row    | The picture and its words; a swipe still scrolls the row           |
  | Case Studies | The whole panel, picture and story                                 |
  | Showcase     | The full width picture and the words under it                      |

- **Its name** is the project's title, read once. A project with no title, or whose title is hidden at some width or
  moves by itself (an animation or a hover), has the same area as a link of its own named by the title, else the
  picture's description, its meta, its line, or "View Project".
- **At rest** on a device with a pointer that hovers, a linked project looks exactly like one with no link.
- **On hover**, and on **keyboard focus**, the title is underlined, and an arrow in a round badge appears at the picture's top
  corner. The picture grows very slightly inside its frame, only where the theme and the visitor allow motion.
  Keyboard focus also draws one ring round the whole project.
- **On touch**, where nothing hovers, an arrow follows the title's last word at all times (never alone on a line), so it
  reads as something to press; where the title can't hold the link, the picture's badge shows instead, and where no
  picture shows at some width either (Index Rows below Desktop), the same badge sits at the project's own top corner.
- **Never a link inside a link.** A button or a link a person adds inside a project stays its own link, above the
  project's area.
- **Unsafe or gone.** The address passes the check every link does (`safeHref`; `hrefOf`), so a script address, another
  host's `//` path or a deleted page leaves the project drawn with no link at all.
- A page with no linked project carries none of the rules, and its HTML and CSS are what they were.
- Only Work draws an item's link. Another kind keeps one it is given on the item, undrawn; `change_site` says so
  ([Sites for agents](../024-agents/site-for-agents.md)).
- Site templates' project links go to another page of that site that exists, never the page they are on
  (`project-links.test.ts`).

## Content

A section's words and pictures (`SectionContent`: eyebrow, heading, body and moreBody (its paragraphs), note,
image, buttons, items, brand, the brand's logo, fields) live in its nodes, each named by its **slot** (Heading, Body,
Item, Item Title, ...: `SLOTS`). `extractContent` reads them back. So:

- **A section's own look** (a header's When Scrolling) is not its layout's: it is kept on the section's root and goes with
  the section to every layout (`section-look.ts`).
- **Swap Layout** (the section toolbar) rebuilds the section as its kind's next variant from its own content. The
  section keeps its id, page and place; one undo step.
- **Swap Layout keeps everything.** Content moves across by its role (eyebrow, heading, body, note, picture,
  buttons, items, fields), and nothing is ever dropped. What the new layout has no place for (a Big Quote shows one
  quote, a Pull Quote no picture) stays in the section as hidden nodes named by their slots
  (`section-keep.ts`): the section's own in a hidden group, **Kept From Another Layout**, at its end, and an item's
  own (a portrait a layout leaves out) hidden inside that item. A node hidden at every breakpoint is not drawn or
  published ([The site model](site-model.md) "Rendering"), but `extractContent` reads it back, so the next swap to a
  layout with room shows it again. The swap's toast says what is kept ("Big Quote keeps 2 quotes hidden. Swap again
  to show them."), and each kept node can be shown from the Design panel's Visibility too.
- **Shuffle** with Layout unkept ([Theme Studio](theme-studio.md)) swaps each section to a random other variant the
  same way.
- **An eyebrow is optional** (Thomas, 2026-12-29: keep eyebrows "only where they add something"): the small line
  over a section's heading is there to say what the heading does not, a date, an event's time and place, a category
  on a page of several, a step, a place a hero names, and a section without one is complete. So no section on a site
  takes its sample's eyebrow (`fillFromSample` leaves it out, as a swap always has), a sample's eyebrow may be empty,
  and a section without one offers **Add Eyebrow** in the editor ([Site editor](../004-interface-design/site-editor.md)
  "Right panel"), which sets one just before the heading, drawn as that layout draws its own (`addSectionEyebrow`).
- A fresh section shows its kind's **sample** (`SECTION_SAMPLES`): real sentences for one believable studio, never
  lorem ipsum. Prices are the exception: a pricing sample's plans (Starter, Standard, Complete) read **Price**,
  a placeholder in no currency and short enough for a price's display size in a third of Desktop, so neither a library tile nor an inserted section puts a figure on a site. On a site the sample only fills what a section lacks (`fillFromSample`), and a swap (Swap Layout,
  Shuffle's layouts, an agent's) never takes the sample's words at all, only its pictures, icons and items: an eyebrow,
  heading, body or note the section did not have stays empty, so the sample studio's "How we work" never lands on a
  tea room's site. A header or footer never
  takes the sample's buttons: the sample header's Get in Touch names `/contact`, a page a site may not have. So a
  header with no button keeps none through Swap Layout, Shuffle and agents' fills, and a new header on a site with none
  takes the site's name and no button (`chromeContent`). Every start (the Blank Site, every template, Describe It's
  fallback) publishes as made with no route problem, and a Blank Site stays publishable through every header and
  footer layout (`packages/site-build/src/templates.test.ts`).

## Items

A section's repeating group is its **Items**: the nodes named `Item` (a feature, a project, a picture, a quote, a
person, a plan, a question, a contact line, a logo, a figure, a footer column), in the order the page shows them,
leaving out the hidden ones Swap Layout keeps. A contact form's **Fields** (the nodes named `Field`) are a second
group. Both are lists a person and an agent change (`section-items.ts`: `addSectionItem`, `duplicateSectionItem`,
`removeSectionItem`, `moveSectionItem`; the editor's side is [Site editor](../004-interface-design/site-editor.md#items-in-a-section),
an agent's [Sites for agents](../024-agents/site-for-agents.md) `add_item` and the rest). Every one is a pure edit of
the site, so the editor's commit makes it one undo step that reaches the room, and a section showing a component
changes the component's tree, on every page.

- **Each layout's fewest and most** (`itemLimits`; a variant's own where it differs from its kind's):

  | Kind         | Items           | Fewest to most                                    |
  | ------------ | --------------- | ------------------------------------------------- |
  | Features     | features        | 1 to 9 (Steps 1 to 6)                             |
  | Work         | projects        | 1 to 12                                           |
  | Gallery      | pictures        | 1 to 24 (Strip 1 to 12)                           |
  | Testimonials | quotes          | 1 to 9 (Big Quote and Centred show one: 1 to 1)   |
  | Team         | people          | 1 to 16                                           |
  | Pricing      | plans           | 1 to 4 (Rows, Split and Price List 1 to 8)        |
  | FAQ          | questions       | 1 to 20                                           |
  | Contact      | details, fields | 1 to 6 details (Directory 1 to 12), 1 to 8 fields |
  | Logos        | logos           | 1 to 18                                           |
  | Stats        | figures         | 1 to 8                                            |
  | Footer       | columns         | 1 to 4 (Columns 1 to 3, beside the brand)         |

  Hero, Text and Call to Action have no items; a connected section's are its source's.

- **Paragraphs and Buttons** are two more groups, in every section that draws them (Thomas, 2026-12-29: "let me add
  new paragraphs like we can with things like FAQ items, same with buttons below in the hero"). A section's
  **Paragraphs** are its own nodes named `Body`, and its **Buttons** its own nodes named `Button`, never an item's
  (an Item Text or Item Button belongs to its item). Each is changed with the same four edits and the same chrome as
  items. Their room:

  | Group      | Fewest to most                                                                                    |
  | ---------- | ------------------------------------------------------------------------------------------------- |
  | Paragraphs | 1 to 6 (a footer's 1 to 2)                                                                        |
  | Buttons    | 1 to 3 where the layout sets a row of two (Hero, Call to Action, Text); 1 to 1 where it draws one |

  A layout that draws one button (FAQ's quiet link, Work's See All, a header's call, a form's Send) holds one: its
  place has room for no other. The fewest is one, not none: every layout reads fine with one, the one is what the +
  handles add from, and a section with none would have no way to get one back. To show none, hide it
  ([Site editor](../004-interface-design/site-editor.md) "Visibility").

  A new paragraph is built like the one it follows (its style, measure and colour) with placeholder words, "Another
  paragraph, with words to replace."; a new button like the one before it (so a hero's third button takes its
  second's Secondary style), reading "New Button" and linking nowhere until a person sets it.

- **Every paragraph and button goes where the first goes.** A variant draws one Body and its row of buttons; every
  variant's build (`section-more.ts`, wrapped round each in `SECTION_VARIANTS`) lays out the section's other
  paragraphs straight after its Body, each a copy of it, and its third button after its last, a copy of that. So
  Swap Layout and Shuffle keep every paragraph and button in place. `SectionContent.body` is the first paragraph and
  `moreBody` the rest, in order; `buttons` all of them. What a layout has no room for (a header's second button,
  paragraphs in a layout with no Body) is kept hidden as everything else is.

- **A plan's features** are a list inside each plan (Thomas, 2026-12-29: "I can't add or remove items from the
  pricing lists inside them?"): the group `points`, scoped to its plan, each feature its row (a tick and its words,
  the Item Point) or its words alone where a layout draws no tick (`section-points.ts`, `pointRows`). It takes the
  same four edits, naming its plan as the scope for Add; a new feature is built like its neighbour, reading
  "Another thing it includes". Its room is 1 to 12 in every Pricing layout (Cards, Rows, Split, Highlighted, Ruled
  Columns, Price List). An edit changes that plan's tree alone, in every layout (a spotlight's too), and Swap Layout
  keeps the features as `ItemContent.points`. An agent still sets a plan's features through its content; the
  `points` group is the editor's.
- **A footer column's links** are the same list inside each column ("A footer column's lines are links"): the group
  `points`, scoped to its column, named Links, 1 to 12. A new link is built like its neighbour, reading "New Link"
  and going nowhere until a person sets it. Pricing and Footer are the kinds with a list inside their items.
- **Add** puts a new item after the one named (or at the end), built like its sibling (the same parts, styles and
  overrides, fresh ids) with **placeholder words** for its kind, never a copy of the sibling's: "New Plan", "Price",
  "What this plan includes.", "Choose Plan"; "New Question" and "The answer, in a sentence or two."; a picture keeps
  its sibling's built-in art with no address of its own; links are dropped. A new field is "New Field", a line of
  text.
- **Duplicate** puts an exact copy after the item.
- **Remove** takes the item away, never below the layout's fewest.
- **Move** places the item at another place among the group's.
- **Rules between items** stay right: a layout that sets a rule between its items (a ruled list) gets one with a new
  item and loses one with a removed item, so the list still reads rule, item, rule.
- **A grid that shows every item in one row** (Pricing's Cards: as many columns as plans, up to four) keeps doing so:
  when its columns match the count, they follow it, up to four.
- **Spotlight layouts** (Bento, Feature, Mosaic, Spotlight: the ones that set items in more than one group, the first
  large and the rest small, or pairs mirrored row by row) are built from the count, so an item change there rebuilds
  the section in its own layout from its content (as Swap Layout does to the same layout, its look and kept content
  kept). The large place stays the first place: moving a project into it gives it the large picture.
- Every other layout changes only the nodes moved, added or removed, so a person's own styling of an item (a card
  coloured by hand) goes with it.

## Concept graphics

A **Concept Graphic** section (`kind: 'concept'`) is the canvas palette's Concepts gallery on a site (Thomas,
2026-12-29: give site tabs the Concepts gallery): the shapes ideas come in
([Concept graphics](../009-elements/concept-graphics.md)) as a section of a page, with an intro over it.

- **Its variants are the graphics** (`CONCEPT_GRAPHICS`, `concept-graphic.ts`): Layer Stack, Pyramid, Onion
  (Layers); Funnel, Chevrons, Timeline (Process); Cycle, Hub and Spoke (Relationships), the Concepts gallery's own
  groups and names (`CONCEPTS_GROUPS`). The Sankey is the canvas's alone: its flows are a table of its own, not rows.
  Each draws the section's eyebrow, heading and body centred over the graphic, at the wide width.
- **Its rows are the section's** (`SiteSection.concept`: `rows`, each a `label` and an optional `note`, and the
  centre `label` a Cycle and a Hub draw), not nodes, so **Swap Layout** turns a Pyramid into a Funnel or a Cycle with
  the same rows, as a kind switch on the canvas keeps them. A graphic draws as many rows as it can take (a Pyramid's
  first six) and keeps the rest for a swap back; notes show where the graphic draws them (a layer's side note, a
  funnel tier's value, a stage's note, a milestone's when). A new section starts from the graphic's own sample rows,
  in words for a business (Discover, Design, Build, Launch), not a tech stack.
- **A swap to a Cycle or a Hub never leaves its Centre empty** (`conceptAfterSwap`): the centre's words carry over
  when the section has them; else the section's heading becomes the centre when it is short enough to sit in it (24
  characters at most), else the graphic's own sample centre ("Every season", "You"). The rows a section showed
  before the swap (its graphic's sample, for a section saved before it held rows) go with it.
- **Saved as a component, its rows go with it**: Save as Component keeps the section's graphic (`variant`) and rows
  (`concept`) on the component, and a component placed on a page shows that graphic with those rows. A use's rows are
  the component's, so editing them in the Design panel edits every page that shows it, as its words do; Detach keeps a
  copy of them, and Duplicate Page copies them with the section.
- **Edited in the Design panel**: the section's **Rows** group, named for the graphic ("Pyramid"), holds the
  canvas's own row editor (`ConceptRowsEditor`): a label each, a note where it is drawn, up, down and remove, and
  Add, bounded by the graphic's minimum and maximum; a Cycle or a Hub has its **Centre** too. Typing commits on
  leaving the field, one undo step.
- **Drawn inline, in the theme and the site's fonts**: the one renderer builds the canvas element (`createShape` and
  its variant) at the graphic's site size and draws it with the export's headless renderer (`renderElementsToSvg`),
  filled in the theme's accent on the page's background, its words in the ink the renderer picks for them. It goes
  in as an inline `<svg>` with its size and `viewBox` written: no `style` attribute and no `<style>` element (the
  published page's policy allows neither), only SVG presentation attributes. Its words are set in the site's body
  face by the site stylesheet (`.ls-gx text`; the drawing's own `font-family` attribute is left out), so they read in
  the page's own type, as an `<img>` of a `data:` picture never could (it cannot load the page's web fonts). The
  drawing holds no ids, so its copies on one page never collide. The read copy is `role="img"` with its alt text as
  its `aria-label`: the graphic's name and its rows in order ("Pyramid: Vision, Strategy, Objectives"). Where the
  theme has a dark palette, a second drawing in it sits beside the first, `aria-hidden`, and the dark palette's scope
  (`darkScope`) shows it in the light one's place. A drawing is as wide as its graphic (a Pyramid 640 px, Chevrons
  and Timeline the column's width), never wider than its column, its height following. On a phone (the Phone
  container query) each is drawn again at the phone's column (340 px, `conceptPhoneSize`), so its words keep their
  size rather than shrinking with the drawing; Chevrons and Timeline are drawn 760 px wide instead and swipe sideways
  in their row. Only the wide light drawing is read; the others are `aria-hidden`. Only a page holding one carries
  its rules. Inline, a graphic's four drawings weigh less than its `data:` pictures did (no URL encoding): 4 to 10 KB
  of HTML and its share of the stylesheet, so a home with three of the heaviest, light and dark, stays under the home
  page's 60 KB budget. The editor's canvas, its gallery cards and its
  Preview load the drawer once they show one (`lib/concept-drawer.ts`).
- **A Pyramid's words always fit**: when a tier's label cannot sit in its tier on one line at a readable size (12 px;
  a narrow apex, a long label, a phone's column), the Pyramid is drawn on the left of its width and every label sits
  beside its tier instead, left-aligned at the tier's middle and joined to it by a hairline in the accent, wrapped
  over two lines where it needs them (`pyramidBeside`, `concept-draw.ts`). All the labels move together, so the tiers
  read as one list.

## In the category bar

The library has no panel of its own: the category bar is the library ([Site editor](../004-interface-design/site-editor.md)
"The category bar"). The Section Library panel the toolbar's Add Section used to open is retired; everything it did
is in the bar, so nothing keeps it reachable.

- **The galleries**: Intro (Header, Hero), Content (Features, Text, Gallery, Work, Team, FAQ), Media (Video, Embed: [Video and embeds](video-and-embeds.md) "Layouts"), Proof (Testimonials,
  Logos, Stats), Convert (Pricing, Call to Action, Contact; Thomas, 2026-12-29: "Conversion -> Convert") and Footers (Footer) on the bar, and Connected
  (Articles, Docs, Forms, Sites) in More (`SITE_GALLERIES`, `apps/live/components/site/bar/site-galleries.ts`).
  Every kind is in exactly one gallery.
- **A gallery's flyout**: its kinds down the side, the open kind's variants as cards **one to a row** (Thomas,
  2026-12-28: "palette previews still not effective, too hard to see"). Each card always shows its preview over its
  name, **In Use** when the current page shows it, and its blurb: a live render of the variant in the site's theme
  (`previewRender`, cached per variant and theme) at the width of the frame on the canvas (Desktop, Tablet, Phone or
  the device chosen) with the section's own padding ("they should show me the current view based on desktop/ wide /
  mobile etc, and be spaced appropriately"), filling the card's width and as tall as it is up to 260 px (less in a
  short window, never under 140 px, so the pane always shows two whole cards rather than one and a cut half), past
  which it is drawn up to a quarter smaller to show whole, centred across the card on the site's background. A section
  taller still is cut round its words, from its first words to its last button: drawn as small as that allows (never more
  than a quarter smaller) and centred on them, so a tall hero shows its headline and buttons rather than its top padding
  and half a headline (Thomas, 2026-12-30, decision 5A: the Split card's preview cut its headline and hid
  its buttons); words that still run past the cap (a long list) show their opening, heading first. A cut edge fades out
  into the site's background. So a header is a short strip and a tall section is cut, never a small picture in empty
  room ("make the previews size for a category specific"). Drawn only for the
  open kind, so opening a gallery renders its first kind's few variants and no more. The preview's code loads with the
  first gallery opened.
- **The flyout's footer** names the pointed-at card and one line (its blurb and what a press does), or at rest "Click
  one to add it, or drag it onto the page." ("Tap one to add it." on a touch screen). It keeps one height whatever it
  says, so pointing along the cards never resizes the flyout, but only the name's line and one more: every card shows
  its own blurb, and the shared three-line footer left a band of empty room over the hint at rest (Thomas,
  2026-12-30, decision 5A; `footerLines: 1`, livediagram's toolbar-layout.md "The category bar").
- **Press** a card: the section goes at the aimed place (an Add Section line's), else after the selected section on
  the current page, else at the end of the current page (before the footer) (`placementFor`); it is selected and the
  flyout closes. **Drag** a card onto the page's frame: it lands before the section whose middle is below the
  pointer, else at the end, and while it is over the frame a line there reads **Drops Before &lt;Kind&gt;** or **Drops
  at the End**.
- Each page's **Add Section** line opens a menu of the kinds at its pill, aimed at that place; choosing a kind opens
  its gallery with that kind open.
- **Saved**, in More with its count: the site's saved components as preview cards, grouped down the side by kind,
  inserted the same way (not draggable).
- **Connect** (Thomas, 2026-12-29: "Connected in Palette -> Connect"), in More: a gallery of Articles, Docs, Forms, Sites, Diagrams (a livediagram diagram's tabs), Cards
  (a liveplanner plan's cards or a sheet's rows, the fields mapped: a menu, a team, events, a stock list), Slides (a livedocuments deck) and
  Infographics (a livedocuments infographic), six layouts or more each. Its kinds are ordered **by the app each
  reads**, in the platform's app order (`APP_SITES`: livediagram, liveplanner, livedocuments, livedesign, livehuddle,
  liveknowledge), and down the side each app's kinds sit under its heading, the app's mark and name (Thomas,
  2026-12-29: "Order the connected categories by app please, and sub categorise by app in the popover"), so a kind's
  row shows its first layout's glyph, not the app's mark again. Search runs across every app's kinds. Every card
  one **Show** with a glyph of its own; a card's preview draws sample content in that Show, and inserting one opens
  Connect Content with that Show chosen ([Connected content](../050-connected-content/connected-content.md)
  "Layouts"). A connected section's Look chips are its kind's Shows: choosing one changes the link's Show with it.
- **Concepts**, in More under **Graphics**: the Concept Graphic section's graphics as preview cards, down the side in
  the Concepts gallery's groups (Layers, Process, Relationships; `CONCEPTS_GROUPS`), each card the real section
  renderer drawing that graphic with its sample rows in the site's theme, inserted and dragged like any card. It is
  the Concepts gallery a canvas tab's palette has, reached from a site tab's own bar.
- **Describe a New One**, from the bar's Describe button where AI can be reached: its flyout holds the line of words ("a menu with prices in
  two columns") sent through AI with the kinds and variants as context ([Describing with AI](site-ai.md)); the answer
  names a kind, a variant and content, and is inserted like a card. Only an Editor sees it.

## Site templates

Start a Site's **From a Template** (`SITE_TEMPLATES`, `buildSiteFromTemplate`): whole websites in ten categories,
each a theme (a preset, or one of its own), a header, a footer and pages of library sections with their own words.
Who they are for, every template and the bar each meets are in [Site templates](./site-templates.md). Building one
gives every page, section and node a fresh id; links between its pages are written by page key and pointed at the
built ids.

They are the only templates livesites offers anywhere: the marketing site's gallery, hero, template pages and feature
pages list exactly these, by the same ids ([Marketing site](../019-marketing/marketing-site.md) "Template pages"),
and `/new?template=<id>` builds one straight into a new site, skipping Start a Site
([New site route](../007-editor/new-site-route.md)). `siteTemplateCreateHref(id)` spells that link.

### The fork's template kinds

livedesign's template kinds (`wireframe-website`, `blank-wireframe-browser`, the retired `browser-wireframe`, ...)
still arrive from outside: old links, agents' `create_site`, the CLI's `--template`, kits and Connect File. None of them makes a wireframe tab in livesites. Each names the
closest site template, or the Blank Site, and makes that site (`siteStartOf`, `siteOfStart`,
`@livesites/templates/site`):

| Kind                                                                   | Makes                                              |
| ---------------------------------------------------------------------- | -------------------------------------------------- |
| `wireframe-website`, `wireframe-launch-site`, `wireframe-company-site` | `saas` (Shiftwell)                                 |
| `wireframe-online-store`                                               | `bakery` (Harbour & Hearth: orders for collection) |
| `wireframe-portfolio`                                                  | `architect` (Quarry & Lane)                        |
| `wireframe-event-site`                                                 | `event` (Offcut 2027)                              |
| `wireframe-blog`                                                       | `journal` (Weather Permitting)                     |
| `blank`, `blank-wireframe-browser`, `-laptop`, `-tablet`, `-phone`     | the Blank Site, named as the tab or site is        |

A site template's own id answers itself, and an id that is neither is still refused (or ignored by `/new`). The kinds
stay valid input, so no link or agent breaks; the table is a `Record` over every kind, so a new kind can't be added
without its site.

## Share roles

| Role        | May                                 |
| ----------- | ----------------------------------- |
| Editor      | Everything here                     |
| Participant | Browse the library; inserts nothing |
| Viewer      | Not shown (no category bar)         |

## Quality bar

Every variant is checked by eye at 1440, 834 and 402 in at least two themes, light and dark, with its sample's items
and with one and with many items (a contact sheet of each kind's layouts side by side), and no two layouts of any
kind are near-duplicates: a picture-and-words zigzag, a row of pictures or a ruled list appears once in a kind, and a
second kind using one gives it a structure of its own (Case Studies' joined panels, Story's single numbered column,
Filmstrip's full-width strip). And by tests: each builds from
its sample, reads in every theme preset, light and dark (`section-contrast.test.ts`, by the contrast check itself),
uses only theme tokens for colour, round-trips its content through `extractContent`, and swaps to every
other variant of its kind keeping its heading.

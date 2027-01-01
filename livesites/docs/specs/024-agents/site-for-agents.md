# Sites for agents

How an agent (the MCP tools and the CLI's verbs, [Agents](README.md)) reads and changes a site's model: its pages
and routes, the sections on them, the header and footer, breakpoint overrides, the Theme, connected content and
Publish ([The site model](../030-site/site-model.md)). Whatever a person does to a site in the editor, an agent can
do through these, with the same rules, and the people with the site open see it arrive at once.

The bar: an agent asked to "make a site for my bakery with a menu page, in a dark theme, and publish it" does it in
three or four calls, never told a change worked when the site does not show it.

## Domain language

| Term            | Means                                                                                                        |
| --------------- | ------------------------------------------------------------------------------------------------------------ |
| **site view**   | The compact text an agent reads a site as: pages with routes, sections, theme, connected sources, publishing |
| **site change** | One entry of a `change_site` call (`add_page`, `add_section`, `theme`, ...), applied to the site in order    |
| **page ref**    | How a change names a page: its id, its route (`/menu`), its title (case aside) or its place (`2`)            |
| **section ref** | How a change names a section: its id, or `header` / `footer` for the site-wide ones                          |
| **node**        | One node of a section's tree (`SiteNode`), named by its id as the detailed site view prints it               |

Words: every text an agent reads calls the item a **site**, a route's page a **page**, never a site or a document
([MCP server](../015-api/mcp-server.md#415a-words-a-site)).

## The front doors

- **MCP**: `read_site` with `view: "site"` (the default for a tab that holds a site), `change_site` and
  `publish_site` ([MCP server](../015-api/mcp-server.md#49h-the-site-tools)); `create_site` needs only a
  `name` (the item is made holding no site yet, for `change_site`'s `start` to begin) and takes `site`
  (`{template}`, `{blank: true}` or `{describe}`) to make an item of one tab named Site and start it with
  `change_site`'s `start`, answering its pages. The one MCP lists them as `read_site` (its view `site`),
  `change_site`, `publish_site` and `create_site`.
- `list_site_layouts` says what each layout of a section kind holds before one is added
  ([below](#list_site_layouts)).
- **CLI**: `site outline`, `site layouts`, `site change`, `site start` and `site publish` ([CLI](../015-api/cli.md)).
- Both read the stored tab (`GET /api/sites/:id/tabs/:tabId`), change it through one api route,
  `POST /api/sites/:id/tabs/:tabId/site`, and publish through the Publish panel's own routes
  (`/api/sites/:id/publish`). The route runs one pure engine (`@livesites/edit-operations` `applySiteChanges`)
  over the model's own edit functions, the same ones the editor calls (`@livesites/design/site` `edit.ts` and
  `theme-edit.ts`, `@livesites/templates/site` for the Section Library, templates and Connect Content). There is no
  second copy of an edit.
- **Seeing it**: `read_site` with `image: true` attaches the page, or the one section `ref` names, as a PNG at
  `breakpoint` ([A site's picture](../030-site/site-picture.md)); the CLI's `tab render` writes the same.

## Which tab

A site rides on its tab (`Tab.site`), and a site's first tab is its site. Each call takes an optional `tabId` (an id,
or a name one tab alone has); absent, the first tab. A tab with no site answers `no_site` on every change but
`start`, naming `start`.

## The site view

`read_site` `view: "site"` and `site outline` print the site as text, fitted to `budget` tokens (8,000 by
default, as every view). Built from the stored tab by `siteView` (`@livesites/site-views`), with the publish state
beside it.

- **Head**: the site's name, its page and section counts, its language, the theme (preset, heading and body faces, weight,
  scale, body size, the six palette colours, shape, motion, Dark Mode for Visitors) and whether every contrast pair
  passes, else each failing pair with its ratio.
- **Publishing**: the state (`never`, `live`, `unpublished`, `suspended`, `taken-down`), the address, how many
  changes the live site is behind, and whether the caller may publish and manage; `publishing off` where the
  deployment has none, and nothing for a Viewer (the status is a Participant's).
- **Header and footer**: each with its section id, variant and wordmark.
- **Pages**, in order: place, id, route, title, `home`, `nav off`, `noindex` and any route problem (`checkRoutes`,
  in the editor's words), then each section on one line: its
  place, id, `kind.variant` (or `custom`), its key text (the heading, else the first words, cut to 60 characters),
  how many items it holds, `SAMPLE` and the parts still holding [sample text](#sample-text), `component` for a component's use, `connected <app> "<name>"` for a connected section,
  `overrides` when any node holds a Tablet or Phone override, and for a Concept Graphic its rows in order
  (`rows "Discover" (A first chat), "Design", ...`, each cut to 40 characters) and its centre (`centre "You"`) where
  its graphic draws one.
- **Variants**: last, the variants an agent may add, by kind, once (`hero split|centred|statement|panel; ...`), so a
  first `add_section` needs no other read; the Concept Graphic's graphics among them (`concept
layer-stack|pyramid|...`). `list_site_layouts` says what each holds.
- **Sample text**: a line counting the sections that still hold some, when any do.
- **Detail**: `ref` names a page (a page ref) or a section (a section ref): that part alone, each section's node tree
  one node a line, indented: id, type, slot name, its words, `SAMPLE` when they (or its picture) are a sample's, its
  text style, its picture's address and description, a field's hint, a background picture's address, and each override
  as `tablet {...}` / `phone {...}`. The ids are what `set_node` takes.
- **Every word**: a detail prints every word of every text, line breaks written `\n`, and every picture address whole,
  so a site can be proofread and a picture's address copied. A picture kept in the site itself (`data:`) prints as its
  kind and size, never its data.
- **Budget**: the answer never passes it, and always says what it shortened or left out and how to read the rest.
  - One section, or a page, is printed in full when it fits. Past the budget its longest texts are shortened first, all
    to one length, never below 60 characters; a section's picture addresses are never shortened. Past that, nodes are
    left out from the end. The last lines count each: `… 5 texts shortened: for every word read ref s3x… with budget
2140.`, `… 16 more nodes: read ref s3x… with budget 2140.` The budget named shows it all.
  - The whole site prints key texts short on purpose and says when it shortened any. Past the budget the key texts go
    first, then whole lines from the end (`… 16 more lines: read one page or section with ref`), and it says so.
- A `ref` that names nothing answers an error naming the pages and the header and footer.

## `change_site`

Up to **50** site changes in order, each to the site as the ones before it left it, written as **one** edit: the
tab is written once at the revision read and the room is sent one `tab-meta` op carrying the site and its
`siteSteps`, so the people with the site open see the whole batch at once, and a section one of them changed
meanwhile stays theirs ([The site model](../030-site/site-model.md) "Where it lives"). A refused change stops the
batch and nothing is written; the answer names the change (1 first) and why.

| Change              | Fields                                                                                                                                                                                                             | Does, as the editor does it                                                                                                                                                                                                                                                                                                                           |
| ------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `start`             | `template?`, `blank?`, `describe?`, `name?`, `replace?`                                                                                                                                                            | Start a Site: a template's site (`template` a site template's id as `list_templates` lists them, `blank` among them; one of the fork's kinds is taken as the site it maps to), a blank one, or one described in words (through Describe It); on a tab with a site only with `replace: true`                                                           |
| `add_page`          | `title`, `route?`, `at?`, `nav?`, `sections?`                                                                                                                                                                      | A page after the last (or at place `at`), its route from its title unless given; `sections` its first sections, as `add_section` takes them                                                                                                                                                                                                           |
| `set_page`          | `page`, `title?`, `route?`, `home?`, `nav?`, `description?`, `socialImage?`, `noIndex?`                                                                                                                            | The Pages panel's and Page Settings' edits; `home: true` makes it the home page (`/`), the old home page taking a route from its title                                                                                                                                                                                                                |
| `move_page`         | `page`, `to`                                                                                                                                                                                                       | The page to place `to` (1 first): the Pages panel's and the navigation's order                                                                                                                                                                                                                                                                        |
| `duplicate_page`    | `page`                                                                                                                                                                                                             | A copy after it, every section copied                                                                                                                                                                                                                                                                                                                 |
| `remove_page`       | `page`                                                                                                                                                                                                             | The page and its sections; never the last page; a removed home page hands `/` to the first                                                                                                                                                                                                                                                            |
| `add_section`       | `page?`, `variant`, `content?`, `at?`                                                                                                                                                                              | A Section Library section on the page (at place `at`, else the end); `page` may be left out on a site of one page. A part `content` leaves out gets sample words, named in the checks; one given as `null` is left out. A header or footer variant replaces the site's own, its words kept, and what it lacked stays left out                         |
| `move_section`      | `section`, `to`, `page?`                                                                                                                                                                                           | The section to place `to` among its page's (or `page`'s) sections; the header and footer do not move                                                                                                                                                                                                                                                  |
| `duplicate_section` | `section`                                                                                                                                                                                                          | A copy after it; never of the header or footer (a site has one of each)                                                                                                                                                                                                                                                                               |
| `remove_section`    | `section`                                                                                                                                                                                                          | The section gone; never the header or footer, which stay on every page (`add_section` of their variant replaces one)                                                                                                                                                                                                                                  |
| `swap_section`      | `section`, `variant?`                                                                                                                                                                                              | Swap Layout: its kind's next variant, or the one named, keeping every word and picture (what the layout has no place for kept hidden). A part the section did not have is left out, never filled from the sample                                                                                                                                      |
| `set_header`        | `sticky`                                                                                                                                                                                                           | The header's When Scrolling, on every page: `true` stays in view, `false` scrolls away ([Section library](../030-site/section-library.md#a-header-that-stays-in-view)); its line says how tall it is once scrolled. `read_site` marks such a header "stays in view"                                                                                   |
| `fill_section`      | `section`, `content`                                                                                                                                                                                               | Its words and pictures by role (heading, body, items, ...), laid over what it holds ([below](#fill_section))                                                                                                                                                                                                                                          |
| `add_item`          | `section`, `item?`, `content?`, `group?`                                                                                                                                                                           | A new item (a plan, a question, a picture: [Items](../030-site/section-library.md#items)) after `item`, else at the end, built like its sibling with placeholder words, `content` (an item’s `title`, `subtitle`, `text`, `meta`, `image`, `icon`, `points`, `button`) laid over them; never past the layout’s most                                   |
| `duplicate_item`    | `section`, `item`, `group?`                                                                                                                                                                                        | A copy of the item after it; never past the layout’s most                                                                                                                                                                                                                                                                                             |
| `remove_item`       | `section`, `item`, `group?`                                                                                                                                                                                        | The item gone; never below the layout’s fewest                                                                                                                                                                                                                                                                                                        |
| `move_item`         | `section`, `item`, `to`, `group?`                                                                                                                                                                                  | The item to place `to` (1 first) among the group’s                                                                                                                                                                                                                                                                                                    |
| `set_node`          | `section`, `node`, `props`, `at?`                                                                                                                                                                                  | The Design panel: `props` written at Desktop (the base), or as an override at `tablet` or `phone`; a `null` clears one                                                                                                                                                                                                                                |
| `reset_node`        | `section`, `node`, `at`, `keys`                                                                                                                                                                                    | Reset to Desktop: each key's override at `tablet` or `phone` removed                                                                                                                                                                                                                                                                                  |
| `set_media`         | `section`, `node?` or `item?`, `url`, `title?`, `start?`, `length?`, `captions?`, `button?`, `load?`, `large?`, `bar?`, `height?`, `at?`, `make_public?`, `remove?`                                                | A video or an embed in a picture's place ([Video and embeds](../030-site/video-and-embeds.md) "AI tools"). Without `url` it changes what is there. One of our own files needs `make_public: true` and someone allowed to share it (`media_needs_public`, `media_not_shareable`); a link that is none is `media_invalid`                               |
| `theme`             | `preset?`, `heading?`, `body?`, `headingWeight?`, `capitals?`, `posterHeadings?`, `scale?`, `baseSize?`, `palette?`, `locks?`, `shape?`, `motion?`, `darkMode?`, `transition?`, `transitionSpeed?`, `fixContrast?` | Theme Studio: a preset first (locked roles kept, Dark Mode kept), then each field as its control sets it (a face no longer offered is refused, naming the nearest; a scale or body size that leaves the biggest heading at 60 px or more says so); `fixContrast` is Fix All: it may move a palette colour or give failing words a colour of their own |
| `settings`          | `name?`, `description?`, `language?`, `favicon?`, `socialImage?`                                                                                                                                                   | The site's settings                                                                                                                                                                                                                                                                                                                                   |
| `connect`           | `section`, `source`, `postsUnder?`                                                                                                                                                                                 | Connect Content: the link written onto a connected section of the same kind; an Articles link with `postsUnder` gets its post page                                                                                                                                                                                                                    |
| `disconnect`        | `section`                                                                                                                                                                                                          | Disconnect: the link taken off; the section becomes an ordinary one of the site's own kinds holding its own words                                                                                                                                                                                                                                     |

- **Site pictures**: `favicon` and `socialImage` take a picture address as a picture's `src` does (https, or a gallery
  picture's `/api/images/<id>?d=<site>`), and `null` puts back the automatic favicon or no picture; a page's
  `socialImage: null` goes back to the site's. The size is not known here: a picture of another shape is cut from the
  middle as it is published, and one too small is a warning `publish_site` answers
  ([Publishing](../040-publishing/publishing.md) "SEO and social"). `read_site` names both once either is set, and each page with its own.
- **Naming**: a page ref reads an id first, then a route, then a place, then a title; a section ref an id, then
  `header` or `footer`. An unknown one is refused (`page_unknown`, `section_unknown`, `node_unknown`) naming what is
  there. A page or section a change in the same call added is named by the id its line answered, or by the
  `"@new"` of the latest added (`"page": "@new"`), so a page and its sections are made in one call.
- **A page left out**: only `add_section` may leave `page` out. On a site of one page the section lands there; on a
  site of several no page is guessed, and the refusal (`invalid_change`) lists the pages (place, route, title, id).
  A header or footer variant needs no page.
- **Items** (`add_item`, `duplicate_item`, `remove_item`, `move_item`): `item` is the item's node id (the site view's
  `ref` prints each item as a node named `Item`), the id of any node inside it, or its place among the group's (1
  first). `group` is `items` (the default), `fields` (a contact form's fields, whose `content` is `{title, meta}`,
  `meta` the field's kind), `paragraphs` (the section's Body paragraphs, `content` `{text}`) or `buttons` (its own
  buttons, `content` `{button: {text, page | url | email}}`). A section with no such group is refused
  (`not_allowed`) naming what it has; a change past
  the layout's fewest or most is refused (`limit`) naming them ([Items](../030-site/section-library.md#items)). The
  answer's line names the item and its place (`+ item n7f… in s2… (plan 4 of 4)`); `"@new"` in a later change's
  `item` names the item this call added last.
- **Variants**: ids from the Section Library (`hero.split`); an unknown one is refused (`variant_unknown`) naming
  the kind's variants when the kind is right, else the kinds. A connected kind's variant (`articles.*`) adds the
  section drawn with sample content until `connect` links it.
- **Content** (`content`, `fill_section`, `add_section`): the Section Library's `SectionContent`: `eyebrow`,
  `heading`, `body`, `note`, `brand`, `image {src, alt, art}`, `buttons [{text, page | url | email}]`, `items [{title,
subtitle, text, meta, image, icon, points, button, link}]`, `fields [{title, meta}]`. A point is its words, or `{text, page | url
| email}` for a line that links (a footer column's lines: [Section library](../030-site/section-library.md) "A
  footer column's lines are links"). A button's `page` is a page ref and becomes a link to that page; `url` an https address; a picture's `src` an https address or a gallery picture's address (`/api/images/<id>?d=<site>`), and its `art` a
  built-in picture by id (`BUILT_IN_IMAGES`: shown while there is no `src`; the tool's description lists the ids); a
  Work item's `link` (`{page | url | email}`) is the whole project's
  ([Section library](../030-site/section-library.md#a-projects-link)); a
  Logos item's picture may instead name a built-in logo mark, `mark` (`LOGO_MARKS`). Words over the model's limits are
  refused (`too_long`), never cut silently.
- **How pictures sit** (Work, Gallery, Features and Hero; [Section library](../030-site/section-library.md#pictures-whole-or-filling)):
  the section's `pictures {show: whole | own | fill, shape: auto | 1/1 | 4/3 | 4/5 | 16/9 | 21/9, size: small | medium |
large | full}` (`size` in Showcase, its px taken too), laid over the choice it has part by part; and one picture's own in
  its `image`: `show`, `keep` (the part kept when it fills its frame, `top-left` to `bottom-right`) and `shape`. A new Work
  section starts `whole`. `read_site` prints both.
- **A link's share picture** ([Section library](../030-site/section-library.md#a-links-share-picture)): a Work item whose
  `link` is a `url` may give the linked page's share picture as its `image.src`. It is recorded (`shareSrc`) when its
  address says what it is, or when the image says `share: true`, and draws at a sensible size with no choice made.
- **A feature's words** ([Section library](../030-site/section-library.md#a-features-subtitle-and-detail)): an item's
  `subtitle` and `meta` (its detail: dates, a price) are drawn in every Features layout, and the section's `details:
above | beside | column` says where the details sit.
- **A part left out** (`null`, or empty words): on `add_section` and `add_page`'s sections it gets no sample; on
  `fill_section` it is taken away, as a `null` prop is by `set_node`. An empty list (`"items": []`) leaves its list out too. A
  picture-led layout still draws a built-in picture where an item has none (`list_site_layouts` says which do), and the
  checks name it.
- **What a layout can't draw is said.** `add_section`, `add_page`'s sections, `fill_section` and `add_item` end their line with what they were
  given that the layout has no place for (`; work.grid does not draw: items' button (give a project link instead)`),
  and `set_node` says when a `link` is set on a node that draws none. The change still applies.
- **A link's `url`** passes the renderer's own check (`safeHref`), so one it would not write is refused
  (`invalid_change`), `//host` included.
- **A Concept Graphic's rows** (`content.concept`, on a `concept.*` section only: [Section library](../030-site/section-library.md)
  "Concept graphics"): `{rows: [{label, note?}], label?}`, the rows its graphic draws in order and, for a Cycle or a
  Hub, the centre's words. A label is 1 to 60 characters, a note at most 40, the centre at most 60. `rows` replaces
  the section's rows and must hold at least the graphic's fewest and at most its most (a Pyramid 2 to 6), else
  `limit` naming them; `label` alone changes only the centre, and `""` clears it. `add_section` with no `concept`
  starts from the graphic's sample rows; `fill_section` with only `concept` leaves the section's words as they are. On
  a component's use the rows are the component's, so every page that shows it changes. `concept` on any other kind is
  refused (`invalid_change`).
- **Props** (`set_node`): the node props of the model (`NodeProps`), checked by its own reader (`parseProps`): a key
  the model does not know, or a value its reader would drop, is refused (`prop_invalid`) naming the key and what it
  takes. Colours are a palette role (`{"token": "accent"}`) or `{"hex": "#rrggbb"}`; a link is `{"page": <page
ref>}`, `{"url"}`, `{"email"}` or `{"section": <id>}`. A section showing a component edits the component, so
  every page that shows it changes, as in the editor.
- **Routes**: `route` is checked by the model's rules (`checkRoute`), refused (`route_invalid`) with the rule's own
  words; the home page keeps `/` (only `home` moves it).
- **Theme**: `preset` an id from `THEME_PRESETS` (`warm-craft`, `night`, ...); `heading`/`body` a `SITE_FONTS` id;
  `headingWeight` one the face has; `scale` 1.125 to 1.75; `baseSize` 15 to 20; `palette` some of the six roles as
  `#rrggbb`; `locks` the roles Shuffle keeps; `shape` `square|soft|round`; `motion` `none|calm|lively|snappy`;
  `darkMode` `off|system|always`; `transition` `none|fade|fade-through|slide|push|rise|zoom|wipe` and
  `transitionSpeed` `quick|standard|slow` (Theme Studio's "Page Transitions"). A value off its list is refused (`theme_invalid`) naming the list. After a theme
  change the answer names what is hard to read: the worst three with their section, words, ratio and node id, then a
  count ([The site model](../030-site/site-model.md) "Contrast check"). `fixContrast` runs last, over the whole site, and says
  how many colour pairs it fixed and which it can't fix.
- **Connect**: `source` is `{ kind, itemId, name, ... }` as the section's link stores it (`parseSource`): an
  Articles source `show` and `count`, a Form source `tabId` and `code`, a Sites source `tabId` and `pages`; the item
  is found with the source app's own tools (the one MCP's `find_items`). The link is written as Connect Content
  writes it; the content is read when the site is drawn and when it is published, with the reader's own access.
- **Start**: `template` one of `SITE_TEMPLATES` (every id in [Site templates](../030-site/site-templates.md), as `list_templates` lists them with their categories); `describe` up to 600 characters, sent
  through `POST /api/site-ai` (purpose `site`) by the tool, whose reply the route reads with the same reader the
  editor uses (`parseDescribedSite`) and builds (`siteFromDescription`): the same AI rules, credits and refusals
  as Describe It. `name` names a blank site (else the site's own name).
- **Limits**: the model's (`SITE_LIMITS`: 60 pages, 600 sections, 400 nodes a section): a change past one is refused
  (`limit`), never silently skipped.

The answer: `{ siteId, tabId, rev, lines, pages, checks, url }` (the CLI's `site change` prints the lines, a line a
page and each check): a line a change (`+ page p3k… /menu "Menu"`, `+ section s9…
hero.split on /`, `~ theme Night`, `- section s2…`), every page with its id, route, title and section count, and the
checks (route problems, contrast, and [sample text](#sample-text) in the sections the call added or changed).

**Undo**: an agent's change reaches the people with the site open as a collaborator's does, so it is on nobody's Undo
(as with every agent write, [Agent changesets](agent-changesets.md)); a person changes it back in the editor, or the
agent with another change.

**The default read**: `read_site` with no `view` reads the tab once to see whether it holds a site, and answers
the site view, or says the tab holds no site yet and how to start one.

### `fill_section`

What is given wins and what is left out stays, in the section and in each of its items.

- **Items by place.** The first item given is the section's first, and so on. One that gives an `id` (an item's node id,
  as the view's `ref` prints it) is that item wherever it stands, and takes its place in the new order; one at the place
  of an item another names is new. So is one past the end. Items the list no longer holds are gone. Two that name one
  item are refused (`invalid_change`), and an id that is no item's is `node_unknown`.
- **An item's parts left out stay**: its picture, link, icon, meta, points and button. A picture of its own wins and
  takes no description from the old one. A button given without a link keeps the one at its place; a footer column's
  line keeps its link while its words are the same. A picture given only an `alt` keeps its address.
- **Ids stay.** A part still there keeps its node id, so a later change in the same call may name it, and what a person
  set on it (its colours, its Tablet and Phone settings, its animation, a comment on the section) stays on it and on
  nothing else. A removed part's id is never given to another. The line ends with the ids of what is new and what is
  gone: `~ section s3x… features.cards: items; new: item 4 n7f…`, `…; gone: item 3 n2k…`.
- **A width's own words or picture go** when the part's are replaced: a Phone heading of the old words would hide the
  new ones. So does the original of a replaced cut-out.
- **How.** Where every part given has a node to go in, those nodes alone change. Otherwise the layout is built again
  from the merged content and matched to the section by each part's role and place; what a person set is told from what
  the layout gave by building it from the old words too. Nothing is filled from the sample.

### Sample text

The Section Library fills a new section with one believable studio's words and built-in pictures, so a person sees what
to write over. An agent does not see them, so they are never left silently.

- **What is sample.** A part is compared with the sample its own kind gives (`SECTION_SAMPLES`), the words a new item,
  paragraph or button starts with, and the built-in picture its layout draws where it is given none. There is no second
  list. A plain label ("Email", "Studio", "0:00") counts only beside other sample words of its item, a form's fields
  only when two or more are the sample's, and a button or a line only while it links nowhere. A Concept Graphic counts
  while its rows are all a graphic's own. What a layout keeps hidden never counts.
- **It warns, never blocks**: real words can be the same as a sample's.
- **Where it is said**: in `change_site`'s checks for each section the call added or changed (`sample text: section s4…
stats.band on /: heading "Twelve years in numbers"`, six in full, then a count); on the site view's lines; and in
  `publish_site`'s warnings for the whole site.
- **Swaps bring none.** A layout an agent swaps to, a header or footer it puts in the old one's place, and an item
  change in a spotlight layout leave out what the section lacked. The editor's Swap Layout is unchanged: it fills
  pictures and items from the sample, for a person to see and replace.

## `list_site_layouts`

`{ layout }`, a section kind (`features`) or one layout (`features.list`): what each holds, so one is chosen before it is
added. Read-only, and answered from the bundled library with no call to the api.

- For each layout: `goodFor`, `look` (the library's blurb), `draws` (its own parts), `items` (its fewest and most, and
  what it draws of each), `itemsLeaveOut`, `largest` (the part set largest, and the heading when that is set small),
  `picture` (its shape, on a phone too, and whether a built-in one is drawn where none is given), `background` (when it
  is not the page's; one on the theme's text colour is dark on a light theme and light on a dark one) and `comesWith`
  (the sample parts it adds where one is left out).
- **Read from the layout.** Each layout is built once with every part it could be given and once with none, and
  inspected, then kept, so the facts cannot fall behind it. Only `goodFor` is written by hand, on the variant itself
  (`SectionVariant.goodFor`), which every variant must have.
- One kind a call: about 1,000 tokens, never past 1,300. A name that is neither is refused, naming the kinds, or the
  kind's layouts.
- A connected kind's items come from its file, and a Concept Graphic's are its rows, within the graphic's fewest and
  most.

## `publish_site`

`{ siteId, name?, unpublish? }`. Publishes the site as the Publish panel's **Publish** does
(`POST /api/sites/:id/publish`, `name` the address's name on a first publish, else the suggested one), or with
`unpublish: true` takes it down (`POST …/publish/unpublish`). The answer is the publish state: `state`, the
`address` (`https://www.livesites.app/live/<name>/`), the changes behind, and any warnings. Two are the agent's own:
[sample text](#sample-text) still on the site, and buttons with no link (never a form's own, nor one that opens a film),
each naming three and counting the rest. They never stop a publish, and the Publish panel does not show them; a publish the checks stop answers
its problems (each route and why). The publish reads a connected section's source as the person publishing, so a
site with connected sections publishes only from the editor while an API token cannot read another app's items
(the index's delegated reads stop at the app's own items); the problem says so.

## Restyling: `style_site`

`style_site` (the CLI's `tab style`) sets a tab's theme, finish or font, as the Tab Style dialog does
([Tab style](../011-theme/canvas-and-theme-dialog.md#agents)), through
`POST /api/sites/:id/tabs/:tabId/pages` with `{ pages: [{ op: 'tab_style', theme?, finish?, font? }], base?: rev }`.
The site's own look is its Theme (`change_site`'s `theme`); this one is the tab's.

- At least one field. `theme` is a theme id the catalogue holds, `finish` one of `flexible`, `professional`, `sketch`,
  `marker`, `font` a tab font id; anything else is refused `invalid_value`, naming the ids there are.
- `theme` is applied as the editor's theme pick applies it, in the light half (`tabWithTheme`): a stored element's
  colour still on the old theme's moves, one someone chose stays, and the backdrop, the pages' theme fills and the New
  Page Background follow. `finish` and `font` set the tab's own value.
- The line: `Restyled the tab: theme forest, finish sketch.` A locked tab is refused (`tab_locked`).
- The write is at the revision read; a revision that moved meanwhile is read again and applied once more, and a second
  move answers `409 tab_busy`. Stored elements it recolours go through the changeset write
  ([Agent changesets](agent-changesets.md#what-still-writes-one)), the tab's own fields with them in the same batch,
  and the room is sent both.
- The route's path keeps the name it had when it also changed wireframe pages; any other `op` is refused
  `400 elements_retired`. Its log tag is `[tab-style]`.

## No drawn elements

A site is made of pages and sections. The editor has no canvas, so no front door draws on one: the MCP, the CLI and
the api refuse to add, change or remove shapes, arrows, text and the rest, to make wireframe pages and layouts, and to
make components of elements. Each refusal says what to use instead, the same words on every door
(`packages/api-schema/src/one-tab.ts`).

| Asked for                                                                                               | Answer                                                   |
| ------------------------------------------------------------------------------------------------------- | -------------------------------------------------------- |
| MCP `update_site`, `change_pages`, `change_components` (the one MCP's `change_site_pages`, ...)         | An error result pointing at `change_site`                |
| `create_site` with elements or a layout                                                                 | An error result: a template or blank, then `change_site` |
| CLI `element`, `component`, `page`, `schema`, `edit`, `push`, `changeset apply`, `tab lint`, `tab diff` | Exit 2, naming `site change` and `site outline`          |
| `POST .../tabs/:tabId/changesets`, `POST .../pages` with a page change                                  | `400 elements_retired`                                   |
| `GET /api/schema`, a view of drawn elements                                                             | `400 elements_retired`                                   |
| `PATCH .../components/:id`, or a token's `PUT` of one                                                   | `400 elements_retired`                                   |
| `POST /api/sites` with elements, from a token                                                           | `400 elements_retired`, naming the tab                   |

- **What a site already stores stays.** An older site can hold elements, wireframe pages and components from before.
  Nothing strips, migrates away or hides them from their owner's data: a save and a `change_site` carry them as they
  are, `format: "json"`, `pull` and `export` return them, a duplicate copies them and a picture of the tab draws them.
  Views count them (`3 older drawn elements`).
- **Two uses of elements stay**, both the model's own: a section's comment thread is hosted by a hidden element, and a
  Concept Graphic is drawn by building an element and rendering it
  ([Section library](../030-site/section-library.md)). Neither is written by an agent as an element.
- **The editor's own save** is unchanged: a signed-in session's site create and whole-tab save may carry elements,
  since a copy, a restore and a local site moving to the server do.

## Share roles

| Role                  | May                                                                        |
| --------------------- | -------------------------------------------------------------------------- |
| Editor                | Read the site view; every change; publish (signed in)                      |
| Editor, owner or team | Unpublish too (the Publish panel's **manage**: a grant with no share code) |
| Participant           | Read the site view and the publish state; no change (`403`)                |
| Viewer                | Read the site view; no publish state, no change (`403`)                    |
| Read-only token       | Read only: every change and publish is refused (`read_only_token`)         |

`list_site_layouts` reads no site, so anyone signed in may call it, a read-only token too
(`apps/mcp/src/site-layouts.test.ts`).

The route gates as a restyle does (`gateEdit` on the tab, the index's grant); the publish routes keep their
own gates. Role tests: `apps/api/src/routes/tab-site-route.test.ts`.

## Performance and limits

- One change call is one read of the tab, one write at its revision (a lost race repeats once from the read, then
  answers `tab_busy`), and one room op.
- The site view and every answer stay within their budgets: the answer lists pages, never section trees.
- A layout is built at most once for its facts and once for each pattern of missing pictures its sections have, then kept:
  reading a site and checking a change build no layout again.
- Parsing is defensive and bounded: the body is capped as every api body, the changes at 50, every string at the
  model's limits; no regular expression with a nested repeat reads typed text.

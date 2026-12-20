# The Section Library

Where a page's sections come from: the **kinds** of section, gathered into five galleries on the editor's category
bar, and each kind's **variants**, cards in its gallery, each always showing a live preview in the site's own theme
([Site editor](../004-interface-design/site-editor.md) "The category bar"). One press inserts one; a drag drops it
where the pointer lets go. Code: `packages/templates/src/site/`.

## Kinds

Hero, Features, Work, Text, Gallery, Testimonials, Team, Pricing, FAQ, Contact, Call to Action, Logos and Stats, then
Header and Footer (`LIBRARY_KINDS`). Each has a one-word **short name** for the bar (`short`: Testimonials is
**Quotes**, Call to Action is **Action**, the rest their own name) and a one-line **blurb** saying what it is for
("What it does, point by point, each with an icon or a picture."), its flyout's line. A site has one header and one footer, shown on every page
([The site model](site-model.md) "Sections"): choosing a Header or Footer variant replaces the site's own, its words
kept. Then the **Connected** group, Articles, Docs, Forms and Designs (`CONNECTED_LIBRARY_KINDS`): each tile is drawn
with sample content, and inserting one opens Connect Content for it
([Connected content](../050-connected-content/connected-content.md)).

## Variants

Every kind has at least three (`SECTION_VARIANTS`, 48 or more in all), and is being brought to **at least six**
genuinely distinct layouts (Thomas, 2026-12-20: "Each sub category or category in the palette should have at LEAST 6
impressive options, no less"). **Stats** has six: Big Numbers, Cards, With Intro, **Accent Band** (the numbers in
the display style on an accent band, words in its ink), **Ledger** (each number on its own ruled line with its label
beside it, stacked under it on a phone) and **Spotlight** (the first number leading on a card of its own in the
display style, the rest beside it on their rules). The rest of the kinds follow (the count per kind is in the
round's report and the build plan). each with a one-line **blurb** saying how it
lays its content out ("Three to six points in a grid, each with an icon."), shown on its card; a blurb is one
sentence of at most 60 characters. A variant is a builder: content in, a section
tree out (`SectionVariant.build`), an auto-layout tree whose colours are theme tokens and whose sizes are text styles
and space tokens, so it takes any theme and reflows at Tablet and Phone with no work
([The site model](site-model.md) "Responsive with no work"). Its id, `<kind>.<name>` (`hero.split`), is stored on
the section.

**Headers fit every breakpoint.** At each of Desktop, Tablet and Phone a header's brand stays on one line, its
navigation's links on one line, and its button's words on one line, with room between them, for every site
template's words (`apps/live/e2e/site-header-fit.spec.ts`). The Classic and Bar headers put the brand, the
navigation and a button in one row: their navigation folds into its menu from Tablet ([The site model](site-model.md)
"Responsive with no work"), and their button is hidden at Phone (an override the Design panel shows), since its page
is in the menu and the brand needs the row. Centred puts the navigation under the brand, so it keeps its links at
Tablet.

## Content

A section's words and pictures (`SectionContent`: eyebrow, heading, body, note, image, buttons, items, brand,
fields) live in its nodes, each named by its **slot** (Heading, Body, Item, Item Title, ...: `SLOTS`).
`extractContent` reads them back. So:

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
- A fresh section shows its kind's **sample** (`SECTION_SAMPLES`): real sentences for one believable studio, never
  lorem ipsum. Prices are the exception: a pricing sample's plans (Starter, Standard, Complete) read **Price**,
  a placeholder in no currency and short enough for a price's display size in a third of Desktop, so neither a library tile nor an inserted section puts a figure on a site. On a site the sample only fills what a section lacks (`fillFromSample`), and a header or footer never
  takes the sample's buttons: the sample header's Get in Touch names `/contact`, a page a site may not have. So a
  header with no button keeps none through Swap Layout, Shuffle and agents' fills, and a new header on a site with none
  takes the site's name and no button (`chromeContent`). Every start (the Blank Site, every template, Describe It's
  fallback) publishes as made with no route problem, and a Blank Site stays publishable through every header and
  footer layout (`packages/site-build/src/templates.test.ts`).

## In the category bar

The library has no panel of its own: the category bar is the library ([Site editor](../004-interface-design/site-editor.md)
"The category bar"). The Section Library panel the toolbar's Add Section used to open is retired; everything it did
is in the bar, so nothing keeps it reachable.

- **The galleries**: Heroes (Hero, Header), Content (Features, Text, Gallery, Work, Team, FAQ), Proof (Testimonials,
  Logos, Stats), Conversion (Pricing, Call to Action, Contact) and Footers (Footer) on the bar, and Connected
  (Articles, Docs, Forms, Designs) in More (`SITE_GALLERIES`, `apps/live/components/site/bar/site-galleries.ts`).
  Every kind is in exactly one gallery.
- **A gallery's flyout**: its kinds down the side, the open kind's variants as cards two across. Each card always
  shows its preview over its name, **In Use** when the current page shows it, and its blurb: a live render of the
  variant at Desktop width in the site's theme (`previewRender`, cached per variant and theme), drawn only for the
  open kind, so opening a gallery renders its first kind's few variants and no more. The preview's code loads with the
  first gallery opened.
- **Press** a card: the section goes at the aimed place (an Add Section line's), else after the selected section on
  the current page, else at the end of the current page (before the footer) (`placementFor`); it is selected and the
  flyout closes. **Drag** a card onto the page's frame: it lands before the section whose middle is below the
  pointer, else at the end, and while it is over the frame a line there reads **Drops Before &lt;Kind&gt;** or **Drops
  at the End**.
- Each page's **Add Section** line opens a menu of the kinds at its pill, aimed at that place; choosing a kind opens
  its gallery with that kind open.
- **Saved**, in More with its count: the site's saved components as preview cards, grouped down the side by kind,
  inserted the same way (not draggable).
- **Connected**, in More: a gallery of Articles, Docs, Forms and Designs, six layouts or more each, every card
  one **Show** with a glyph of its own; a card's preview draws sample content in that Show, and inserting one opens
  Connect Content with that Show chosen ([Connected content](../050-connected-content/connected-content.md)
  "Layouts"). A connected section's Look chips are its kind's Shows: choosing one changes the link's Show with it.
- **Describe a New One**, in More where AI can be reached: its flyout holds the line of words ("a menu with prices in
  two columns") sent through AI with the kinds and variants as context ([Describing with AI](site-ai.md)); the answer
  names a kind, a variant and content, and is inserted like a card. Only an Editor sees it.

## Site templates

Start a Site's **From a Template** (`SITE_TEMPLATES`, `buildSiteFromTemplate`): at least six whole websites, each a
theme preset, a header, a footer and pages of library sections with their own words (a bakery, a software product,
an architecture studio, an event, a writer's journal and a personal site). Building one gives every page, section and
node a fresh id; links between its pages are written by page key and pointed at the built ids.

They are the only templates livesite offers anywhere: the marketing site's gallery, hero, template pages and feature
pages list exactly these, by the same ids ([Marketing site](../019-marketing/marketing-site.md) "Template pages"),
and `/new?template=<id>` builds one straight into a new site, skipping Start a Site
([New design route](../007-editor/new-design-route.md)). `siteTemplateCreateHref(id)` spells that link.

### The fork's template kinds

livedesign's template kinds (`wireframe-website`, `blank-wireframe-browser`, the retired `browser-wireframe`, ...)
still arrive from outside: old links, agents' `create_design`, the CLI's `--template`, kits and Connect File. None of them makes a wireframe tab in livesite. Each names the
closest site template, or the Blank Site, and makes that site (`siteStartOf`, `siteOfStart`,
`@livesite/templates/site`):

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

Every variant is checked by eye at 1440, 834 and 402 in at least two themes
(`packages/templates/scripts/preview-site.ts` writes the three frames side by side), and by tests: each builds from
its sample, uses only theme tokens for colour, round-trips its content through `extractContent`, and swaps to every
other variant of its kind keeping its heading.

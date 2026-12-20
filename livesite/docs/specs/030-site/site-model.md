# The site model

What a Site is, as data: its pages and their routes, the sections on them and the nodes inside those, the
breakpoint overrides, the Theme and the site's settings. The editor, the room, the static build (Publish) and agents
all read the one model. The types are the contract: `packages/design/src/site/types.ts`, exported as
`@livesite/design/site`.

## Where it lives

- A site rides on its tab as **`Tab.site`** (one site a tab; a design's first tab is its site). It is saved, synced,
  kept offline, snapshotted and undone with the tab, through the same commit, autosave and room ops as every tab
  edit ([Realtime conflict resolution](../012-collaboration/realtime-conflict-resolution.md)).
- A tab with a `site` is a **site tab**: the canvas draws its pages at the three breakpoints in place of Pages mode's
  sheets, and it holds no loose canvas elements of its own. A tab without one is drawn as the fork drew it.
- **Merging**: the site's `pages` and `sections` are id'd lists. A change sends, beside the site, the steps that
  made it (`siteSteps`: puts and removes by id, the same steps a tab's pages use), so two people editing different
  sections or pages at once both keep theirs, in the editor and in the stored tab. Within one section the last
  writer wins, as for one element. `settings`, `theme` and `components` are whole values, last writer wins.

## Pages and routes

- A page has an `id`, a **route**, a **title**, optional **SEO** (`description`, social `image`, `noIndex`) and
  `nav: false` when it is left out of the header's navigation.
- The pages' order is the Pages panel's and the navigation's.
- **Route rules** (`checkRoute` in `site/routes.ts`), each refusal with its own message:
  - Starts with `/`; `/` alone is the **home page**, and exactly one page has it.
  - Segments are lower case letters, digits and single hyphens, not starting or ending with a hyphen
    (`/our-story`), at most 3 segments and 80 characters, no trailing slash.
  - A last segment `[slug]` makes a **collection route** (`/journal/[slug]`): one page per connected item, filled
    by the Articles section whose `source.postPageId` names it; until then it is drawn with sample content.
  - Unique across the site, ignoring a collection route's parameter name.
  - Not reserved: `/_`-prefixed paths, `/api`, `/sitemap.xml`, `/robots.txt`, `/favicon.ico`, `/404`.
- **Making a home page** gives it `/` and gives the page that had it a route from its title (`suggestRoute`).
- A new page's route is suggested from its title (`Our Story` -> `/our-story`, made unique with `-2`, `-3`).

## Sections and nodes

- A page is a run of **sections**, full-width bands, top to bottom. `site.sections` holds every section of every
  page in one list; a page's are those whose `pageId` is its id, in list order.
- The **header** and **footer** are site-wide sections: `pageId` is `@header` or `@footer`. Edited once, they are
  drawn on every page, the header first and the footer last. A site has at most one of each.
- A section's **tree** is nodes (`SiteNode`): its root is a `section`; inside it `stack`s lay out their children
  (auto layout) in a **row**, a **column** or a **grid**, with a gap, padding and alignment; the leaves are `text`,
  `button`, `link`, `image`, `icon`, `divider`, `nav` (the site's navigation) and `field` (a form field).
- A section carries its library `kind` and `variant` (`hero.split`), so Swap Layout can move to the kind's next
  variant, keeping its words and pictures.
- A section showing a saved **component** (`componentId`) draws the component's tree; editing it edits the
  component, so every page that shows it changes. Save as Component copies a section into `site.components`.
- A **connected section** (kind `articles`, `docs`, `form` or `design`) carries its **link**, `source`: the source
  app, the item and how it shows. What it draws is read from the source, never stored on the site
  ([Connected content](../050-connected-content/connected-content.md)).

## Breakpoints and overrides

- Three breakpoints, **Desktop 1280**, **Tablet 834** and **Phone 390**. A node's `props` are its Desktop values;
  `overrides.tablet` and `overrides.phone` hold only what differs.
- **The cascade**: Tablet reads Desktop then its own overrides; Phone reads Desktop, then Tablet's, then its own
  (`resolveProps(node, breakpoint)`). A value set at Tablet therefore also holds at Phone unless Phone overrides it.
- **Editing at a breakpoint** writes the base at Desktop and an override at Tablet or Phone. An override equal to
  what the cascade gives already is dropped, so no override restates its parent. **Reset to Desktop** removes the
  override of one property at that breakpoint (`resetOverride`).
- **Responsive with no work**: what a site does at smaller widths without any override:
  - A row stack becomes a column at Phone; at Tablet it stays a row.
  - A grid of N columns has `min(N, 2)` at Phone when its `phoneLayout` is `two-up`, `1` for `stack`, and a
    sideways scrolling row (each child 80% wide, snapping) for `swipe`. At Tablet it has `min(N, 3)`, or 2 when N
    is 4 or more.
  - Text styles are fluid: each size scales with the page's width between its Phone and Desktop sizes.
  - Section spacing steps down at Tablet and again at Phone.
- Overrides apply on a published page through container queries on the page's root, so the editor's frames and the
  published site follow the same rules at the same widths (Tablet below 1024, Phone below 640).

## The Theme

- **Type**: a heading face and a body face (`SITE_FONTS`, open fonts under the OFL), the heading's weight, case and
  tracking, the **contrast scale** (1.125 to 1.75: the ratio each style steps up from the body) and the body size.
  The text styles (`display`, `h1`, `h2`, `h3`, `lead`, `body`, `small`, `eyebrow`) are derived from these.
- **Palette**: one `#rrggbb` for each role, `background`, `surface`, `text`, `muted`, `accent` and `accent-ink`
  (the text on the accent). A role may be **locked**, so Shuffle and Remix keep it.
- **Shape**: `square`, `soft` or `round`: every radius the theme governs (`radius: 'theme'`) follows it.
- **Motion**: `none`, `calm`, `lively` or `snappy`: the reveal of nodes with `reveal: 'theme'` and the hover of
  buttons. Under `prefers-reduced-motion` nothing moves.
- **Tokens**: nodes name palette roles (`{ token: 'accent' }`) and text styles rather than raw values wherever they
  can, so applying a theme restyles every page by itself; a raw `{ hex }` stays as it is.
- **Contrast check** (`site/contrast.ts`): the pairs a site draws (text, muted on background and surface; accent-ink
  on accent; accent on background) are checked against WCAG 2.2 AA, 4.5:1 for body text and 3:1 for the accent on
  the background. A failing pair offers the nearest passing colour (`fixContrast`), which moves the colour that is
  not locked in lightness only.
- Theme presets, Shuffle and Remix are [Theme Studio](theme-studio.md)'s.

## Settings

`settings`: the site's `name`, a default `description` and `socialImage`, a `favicon`, the `language` (`en-GB` by
default), **Started From** (`startedFrom`, the livedesign design it was made from) and the `template` it was made
from.

## Rendering

One renderer turns the model into HTML and CSS, for the editor's frames and for the static build alike, so what the
editor shows is what publishes (`site/render-page.ts`):

- `renderSitePage(site, pageId, options?)` returns `{ html, css, fonts, title, description }`: the page's body
  (header, its sections, footer) inside one root element (`.ls-site`, a size container), the CSS for the theme and
  every node (overrides as container queries, each repeated declaration block written once by `compactNodeCss`),
  the font families the theme uses, and the page's title and description. A page has one `<h1>`: the first Display
  or Heading 1 text of its first section after the header; any other renders as `<h2>`, styled the same.
- **Fonts are self-hosted.** A published site serves its theme's font files from its own host, never from Google, for
  speed (no third-party connection before first paint) and privacy (no visitor's address sent to Google). The editor's
  frames and Theme Studio's previews may load the same families from Google Fonts (`fontsHref`), as they are not a
  visitor's page.
- **The page budget.** Every page of every template stays under 60 KB of HTML and CSS together (with its self-hosted
  font CSS, as the static build measures); `sites.test.ts` holds each template's pages under it.
- `renderSectionHtml(site, section, options?)` and `sectionCss(site, section)` render one section, which the editor
  uses to redraw only the sections that changed.
- Links to pages render as their route (`href="/menu"`); `options.linkFor` may change that (the editor keeps them
  inert). Every node carries `data-node` (its id) and every section `data-section`, which the editor reads to select.
- The output has no script. Motion is CSS: `@media (prefers-reduced-motion: no-preference)` around every animation.

## Limits

`SITE_LIMITS`: 60 pages, 600 sections, 400 nodes and 8 levels in one section, 60 components, routes of 80
characters, titles of 80, a text of 4,000. `parseSite` (`site/parse.ts`) reads a stored site defensively: an unknown
node type, a malformed colour or an out-of-range number is dropped to its default, never thrown.

## Share roles

| Role        | May                                                                         |
| ----------- | --------------------------------------------------------------------------- |
| Editor      | Everything here: pages, routes, sections, nodes, overrides, theme, settings |
| Participant | Look, and comment                                                           |
| Viewer      | Look                                                                        |

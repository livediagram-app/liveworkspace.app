# The site model

What a Site is, as data: its pages and their routes, the sections on them and the nodes inside those, the
breakpoint overrides, the Theme and the site's settings. The editor, the room, the static build (Publish) and agents
all read the one model. The types are the contract: `packages/design/src/site/types.ts`, exported as
`@livesites/design/site`.

## Where it lives

- A site rides on its tab as **`Tab.site`** (one site a tab; a site's first tab is its site). It is saved, synced,
  kept offline, snapshotted and undone with the tab, through the same commit, autosave and room ops as every tab
  edit ([Realtime conflict resolution](../012-collaboration/realtime-conflict-resolution.md)).
- A tab with a `site` is a **site tab**: the canvas draws its pages at the three breakpoints in place of Pages mode's
  sheets, and it holds no loose canvas elements of its own: its only elements are the never-drawn hosts of its
  sections' comment threads ([Comments on a section](section-comments.md)). A tab without one is drawn as the fork
  drew it.
- **Merging**: the site's `pages` and `sections` are id'd lists. A change sends, beside the site, the steps that
  made it (`siteSteps`: puts and removes by id, the same steps a tab's pages use), so two people editing different
  sections or pages at once both keep theirs, in the editor and in the stored tab. Within one section the last
  writer wins, as for one element; words being typed stay the typist's until they finish
  ([Site editor](../004-interface-design/site-editor.md) "Typing goes on while others change the page"). `settings`, `theme` and `components` are whole values, last writer wins.

## Pages and routes

- A page has an `id`, a **route**, a **title**, optional **SEO** (`description`, social `image`, `noIndex`) and
  `nav: false` when it is left out of the header's navigation.
- The pages' order is the navigation's, and the Pages sidebar's among pages with the same parent; the sidebar nests a
  page under the page whose route is its parent path (`siteMap`, `site-map.ts`).
- **Route rules** (`checkRoute` in `site/routes.ts`), each refusal with its own message:
  - Starts with `/`; `/` alone is the **home page**, and exactly one page has it.
  - Segments are lower case letters, digits and single hyphens, not starting or ending with a hyphen
    (`/our-story`), at most 3 segments and 80 characters, no trailing slash.
  - A last segment `[slug]` makes a **collection route** (`/journal/[slug]`): one page per connected item, filled
    by the Articles section whose `source.postPageId` names it; until then it is drawn with sample content.
  - Unique across the site, ignoring a collection route's parameter name.
  - Not reserved: `/_`-prefixed paths, `/api`, `/sitemap.xml`, `/robots.txt`, `/favicon.ico`, `/404`.
  - The editor and site changes refuse a route that breaks a rule, but a site's JSON can be written by anyone
    with Edit, so the renderer links a page only by a route of this shape (`isRouteShape`), else `#`, and a build
    never writes one (`javascript:x`, `//host`, `/../x` are left out, never a link or a file path).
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
- A **Concept Graphic** section (`kind: 'concept'`) also carries its graphic's rows, `concept: { rows: { label,
note? }[], label? }` (at most 8 rows, a label at most 60 characters and a note 40, as on the canvas), which the
  renderer draws after its tree as a picture ([The Section Library](section-library.md) "Concept graphics").
- An `image` may be a **video** or an **embed** instead of a picture (`media`, with `video` or `embed`), in the same
  place and shape: [Video and embeds](video-and-embeds.md). It is a mode, not a node type, so an older editor reads it
  as the picture it stands in.
- **Layout and look controls** a node may carry beside its type's own (`NodeProps`):
  - its **Opacity** (`opacity`, 0 to 100 per cent, absent 100), any node's, a section's included (the whole of it,
    its background with it): how much of it shows over what is behind it (Thomas, 2026-12-29: "On images and other
    elements I want to be able to configure opacity"). It may differ at Tablet and Phone, like any look. An agent's
    value need not be a step of the panel's slider;
  - a row's **Reverse** (`reverse`): drawn right to left, its last child first, as alternating feature rows are. A
    reversed row that becomes a column on a phone stacks in its own order, so every row of an alternating run stacks
    the same way (picture, then words);
  - a row's or grid's **Equal Heights** (`equalHeight`): every child as tall as the tallest, each child's last button
    or link pinned to its foot;
  - a picture's **Size**: **Fill** (`fit: 'cover'`, the default: it fills its frame, cropped) or **Fit**
    (`fit: 'contain'`: all of it shows); a **Fixed Width** in px (`imageWidth`, never wider than the space it sits
    in; absent, it fills the width it is given); and its **Shape** (`aspect`: Original keeps the picture's own, else
    1:1, 4:3, 4:5, 16:9 or 21:9). In a section with a choice for all its pictures (`pictures` on its root) a picture's
    own `show`, `shape` and `focus` take their place ([Section library](section-library.md#pictures-whole-or-filling));
  - a grid's **Ruled** (`ruled`): no gap, hairlines in the rule colour between and round its children (a wall of
    logo tiles);
  - a row's **Marquee** (`marquee`): one line that scrolls sideways without end, its children repeated (the repeat
    hidden from reading and tabbing), pausing under the pointer; still and wrapped under reduced motion, a still
    theme and in the editor;
  - a group's **Bleed** (`bleed`): a group straight in its section runs past the section's width from the window's
    one edge to the other (Filmstrip's strip), while the section's other parts keep its column;
  - a picture drawn as a **logo** (`logo`): as tall as its section's **Logo Height** (`logoHeight`), its width its
    own, never cropped, with no ground; its **Colours** follow the section's `logoTone`. While it has no picture it
    draws its built-in logo mark (`mark`), else nothing, and its item's words show in its place
    ([Section library](section-library.md) "A logo may be a picture").
- A picture (`image`) shows its **picture** (`src`) or, while it has none, a **built-in picture** (`art`): one of
  the built-in pictures livesites ships, drawn in the theme's colours (`BUILT_IN_IMAGES` in
  `packages/design/src/site/built-in-images.ts`, the one registry of their ids and names). A built-in picture is
  stored by its id, never as a path; an id that is no longer in the registry draws the default built-in picture
  (`blob`), never nothing. `src` is a picture address: one of the editor's own (`/api/images/<id>?d=<site>`, from
  the image picker), a web address (`https://`), or, on an Offline site, the picture itself (`data:`). Removing the
  picture shows the built-in one again. A picture cut out by **Remove Background** keeps the one it was cut out of
  in `originalSrc` (a picture address as `src`), for Restore Background; it is the editor's, never published
  ([Images](../009-elements/images.md) "A site's pictures"). One known to be a link's share picture keeps its address in
  `shareSrc` ([Section library](section-library.md#a-links-share-picture)).
- A section's or a group's **background** (`background`) is one colour or a **fill** (Thomas, 2026-12-29: "ATM we
  can set background color, I want background to be a whole seciton where I can choose colour, picture, video or
  even the things in livedocuments like designs, and then pull over the designs we have there which make sense for
  this app also"). Every colour in one is a palette role or a colour, so a fill in roles follows the Theme and Dark
  Mode for Visitors (`SiteBackground`, `fills.ts`):
  - **Colour**: `{ token }` or `{ hex }`, as before.
  - **Gradient**: `{ kind: 'gradient', from, to, angle?, moving? }`, two colours at an angle (160 degrees by
    default, livedocuments' page gradient angle).
  - **Pattern**: `{ kind: 'pattern', pattern, ground?, ink? }`, livedocuments' three patterns (Dots, Grid, Lines,
    `PAGE_PATTERNS` of `@liveworkspace/page-background`), its ink (the text colour at 14% by default) over its ground
    (the page's colour by default). The ink is a layer behind the content cut by a small SVG tile (a mask), never a
    hard-stopped CSS gradient: a browser draws a picture smoothed at the size it shows, so the pattern reads the same
    seen small (the editor zoomed out to 25%, a gallery card) as at full size, where a 1px gradient falls between the
    pixels and vanishes (Thomas, 2026-12-29: "I set a pattern on a section but it doesn't show when zoomed out").
  - **Design**: `{ kind: 'design', design, variant?, intensity?, moving? }`, one of livedocuments' page designs
    (`@liveworkspace/page-designs`, [the platform's Page Designs](../../../../liveworkspace/docs/specs/011-workbench/page-designs.md))
    drawn in the theme's colours (`site-designs.ts`): its `variant` one of the design's own styles (absent, its
    first), its `intensity` 0.1 to 1 (absent, the design's own default), `moving` only for a design that moves.
    - **Offered** (`SITE_DESIGNS`, in the catalogue's order): every design but eight. The five Frames (Corner
      Accents, Edge Bands, Side Rail, Torn Paper, Offset Border) draw a border, a margin rail or torn edges round a
      whole page, so stacked sections would read as boxed pages. Layered Cards, Card Cascade and Polaroids draw
      cards and photo frames at full strength, which read as content beside a website's real cards and pictures, and
      a section has no contrast guard to lay plates under words that land on them (`SITE_DESIGNS_LEFT_OUT`).
    - **Colours** (`designPaletteOf`): the accent, the accent turned 38 degrees one way and 42 the other round the
      colour wheel (so a many-coloured design stays in the accent's family), the text colour for lines and grain, on
      the page's colour; the dark palette's the same way in the dark.
    - **Read** leniently: an id the catalogue does not offer a section drops the design; a site from before the
      catalogue was shared keeps its look, `mesh` read as `soft-mesh` (Aurora kept its id); a style the design has
      not, a strength out of range, or moving for a design that never moves drops that field.
  - **Moving** (a gradient): one slow sweep of the fill (24 s, there and back) as a CSS animation, only where the
    Theme's Motion is on and under `prefers-reduced-motion: no-preference`; still otherwise. It costs no script, and a
    browser paints nothing off screen. A moving design moves its own layers in its picture instead ("Rendering").
  - Of livedocuments' animated backgrounds (`PAGE_MOTIONS`) none are offered (its page designs that move are). The others (Starfield, Snowfall,
    Confetti, Fireflies, Warp, Orbits, Radar, Equaliser, Retro Grid, Beams, Sunburst, Lava, Threads, Ribbons, Bokeh,
    Waves, Ripple, Dot Wave, Clouds, Spotlight) are left out: their motion runs on a script drawing each frame, which
    a published page would have to send and run, and most are made for a slide, fighting a page's words for the eye.
  - A gradient, design or pattern counts as its first colour (a gradient's `from`, a pattern's ground, a design's page
    colour) wherever one colour is asked for: a band in the text colour's accent (`bandAccent`).
  - The editor's frames and the published page draw it with the one renderer, in CSS.
- A section or a group (`stack`) may carry a **background picture or video** behind its content, over its
  background colour (Thomas, 2026-12-29: "I want to be able to set picture or video backgrounds on sections
  optionally"). `bgMedia` is `picture` or `video` (absent: none, the colour alone). The rest:
  - **The picture** (`bgSrc`, the same picture addresses as an image's `src`; with none, the built-in picture
    `bgArt`, drawn in the theme's colours). One cut out by Remove Background keeps its original in `bgOriginalSrc`. For a video it is the **poster**: what shows until the video plays, and
    in its place wherever it does not play.
  - **The video** (`bgVideo`): an `https` address of an MP4 or WebM file. It is always muted, looping, playing by
    itself inline, with no controls and no sound, and decorative (hidden from screen readers). Uploading a video is
    not offered: the media service takes pictures and PDFs only, so a video is a link until it takes videos.
  - **Fit** (`bgFit`: `cover`, the default, fills the box, cropped; `contain` shows all of it on the background
    colour) and **Position** (`bgFocus`: the part kept in view when it is cropped, one of nine, `center` by default:
    `top-left`, `top`, `top-right`, `left`, `center`, `right`, `bottom-left`, `bottom`, `bottom-right`). A built-in
    picture always fills, from its centre.
  - **Overlay** (`bgOverlay`, a palette role or a colour; absent: no tint) laid over the picture at a **strength**
    (`bgOverlayOpacity`, 0 to 90 per cent, absent 50), so the words stay readable.
  - **Picture Opacity** (`bgOpacity`, 0 to 100 per cent, absent 100): how much of the picture or video shows over
    the background colour, apart from the content's own Opacity, so a faint picture can sit behind words drawn at
    full strength (Thomas, 2026-12-29: "On images and other elements I want to be able to configure opacity"). The
    overlay keeps its own strength over it. A Design background's equivalent is its own Strength.
  - **The words follow the overlay**: a section with an overlay draws its content in the ink that reads on it, unless
    it sets its own Text colour. On a Text or Muted overlay (dark on a light theme, light on a dark one) the words take
    the page's background colour, quieter words the same a little faded, rules and tinted surfaces a veil of it, and
    the accent the band accent (`bandAccent`), as a band in the text colour does. Accent words (an eyebrow, a link)
    are small and the picture's light shows through a tint under full strength, so they take the words' own ink,
    reading wherever the words do (a green eyebrow on a 65% Text overlay over a light photo melted into the mauve, and
    any share of the accent falls under 4.5:1 in some preset); on an Accent overlay the words, and the
    accent words with them, take the accent's ink and the main buttons turn over: filled with the accent's ink, their
    label in the accent, so a button never loses its fill or melts into the tint. On every overlay a main button's label
    keeps the ink made for its fill, in a section and straight inside a group alike; on a Background, Surface or Accent Ink
    overlay the words stay as they are; on a dark custom colour, white words. A **light custom colour** is light in every scheme, so its words do not swap with
    Dark Mode for Visitors: a light palette gives its own colours, and a dark palette (the dark pair, or a theme that is
    dark itself) the darker of its text and background (near black where neither is dark enough), with accent words and
    main buttons in that ink too and the button's label in the lighter one. A **mid tone** takes black words and buttons
    once a palette's dark text would fall under 4.5:1 on it, whichever scheme. Quieter words stay the palette's muted
    (white at 82% on a dark colour) only where that reads 4.5:1 on the colour; else they are the words' own ink, as they
    are on an Accent overlay. Being palette roles or the colour's own, the words of every overlay read 4.5:1 on it in
    every preset, light and dark. A box with its own background colour inside reads the theme's palette
    again (a card of the page's colour over a dark tint keeps its own words), however many overlaid boxes it sits in:
    a picture put behind a group inside an overlaid section never turns that card's words the colour of the card.
  - The picture and the video are the same at every breakpoint (Desktop's base); Fit, Position and the overlay may
    differ at Tablet and Phone.
  - **Where a video plays**: never on a phone page (under 640 px) and never for a visitor who asks for reduced motion:
    both see the poster only, and a phone never loads the video, to save its data (`<source media>` in the published
    page; the same rule as a container query in the editor's frames).
- A **link** with a `src` draws that picture before its words, inside the link, as tall as its line: a header's
  logo left of the site name ([Section library](section-library.md) "A header's logo sits left of its name"). With
  no `src` a link is its words alone.
- A **link** with no `link` (or one that goes nowhere a page can write) is drawn as words, a `<span>`, never a dead
  link; one whose words are an email address or a phone number goes there by itself (`autoLink`: `mailto:`, or
  `tel:` with its spaces taken out), so a footer's Contact line is a link with nothing set ([Section
  library](section-library.md) "A footer column's lines are links").
- A section showing a saved **component** (`componentId`) draws the component's tree; editing it edits the
  component, so every page that shows it changes. Save as Component copies a section into `site.components`: its
  tree, and for a Concept Graphic its graphic (`variant`) and rows (`concept`), which a use draws and edits in
  place of its own ([Section library](section-library.md) "Concept graphics").
- A **connected section** (kind `articles`, `docs`, `form` or `design`) carries its **link**, `source`: the source
  app, the item and how it shows. What it draws is read from the source, never stored on the site
  ([Connected content](../050-connected-content/connected-content.md)).

## Breakpoints and overrides

- Three breakpoints, **Desktop 1440**, **Tablet 834** and **Phone 402**. Desktop is the common desktop and laptop CSS
  width (it was 1280 until 2026-12-20, when the editor moved to one frame at a time). Phone is the width of the most popular
  phone: iPhone 17, 402 x 874 CSS px (Counterpoint, best-selling phone in Q1 and Q2 2026); it was 390 (iPhone 16
  led 2025). A 402 px page is well under Phone's 640 px query, so it gets the phone layout. A node's `props` are its Desktop values;
  `overrides.tablet` and `overrides.phone` hold only what differs.
- **Which breakpoint a width is**: Desktop at 1024 and wider, Tablet from 640 to 1023, Phone under 640
  (`BREAKPOINT_MAX_WIDTH`, read through container queries). The editor draws a page on a device of any width and
  edits the breakpoint that width falls in; 1440, 834 and 402 are the three defaults
  ([Device preview](../004-interface-design/device-preview.md)).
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
  - Text styles are fluid: each size scales with the page's width through three sizes, its Phone size at 402,
    its Tablet size at 834 and its Desktop size at 1440, in a straight line between each pair (one CSS expression,
    `fluidSize`, read against the page root's width, so it never jumps at a breakpoint). A heading's Tablet size
    is what that straight line from Phone to Desktop gives, held to the Tablet caps of "Readable type"
    ([Theme studio](theme-studio.md)): a big Display or Heading 1 drops to them, so at Tablet, where a Split
    layout halves the width, a headline breaks about where it does at Desktop instead of a word or two to a line.
    A text style changed at Tablet or Phone takes that style's sizes there.
  - Section spacing steps down at Tablet and again at Phone.
  - The navigation folds into its menu button at Phone. A navigation that shares a row with other things (beside
    the brand and a button, as the Classic and Bar headers have it) folds already at Tablet, where its links would
    otherwise wrap and crowd the brand; one on a line of its own (Centred) keeps its links until Phone.
- Overrides apply on a published page through container queries on the page's root, so the editor's frames and the
  published site follow the same rules at the same widths (Tablet below 1024, Phone below 640).

## The Theme

- **Type**: a heading face and a body face (`SITE_FONTS`, open fonts under the OFL, four of them no longer offered), the heading's
  weight, case and tracking, the **contrast scale** (1.125 to 1.4: the ratio each style steps up from the body; an older
  site's higher one is kept and drawn as 1.4), Poster Headings and the body size.
  The text styles (`display`, `h1`, `h2`, `h3`, `lead`, `body`, `small`, `eyebrow`) are derived from these.
- **Palette**: one `#rrggbb` for each role, `background`, `surface`, `text`, `muted`, `accent` and `accent-ink`
  (the text on the accent). A role may be **locked**, so Shuffle and Remix keep it.
- **Shape**: `square`, `soft` or `round`: every radius the theme governs (`radius: 'theme'`) follows it.
- **Motion**: `none`, `calm`, `lively` or `snappy`: the reveal of nodes with `reveal: 'theme'` and the hover of
  buttons, and the default duration and easing of every node's own animation ([Animation](animation.md)). Under
  `prefers-reduced-motion` nothing moves.
- **Dark Mode for Visitors** (`darkMode`): `off` (absent), `system` or `always`, and an optional `dark` palette, the
  same six roles. Absent, the dark palette is derived from the light one (`darkPalette`, `deriveDarkPalette`): the
  page and surfaces deep in the background's own hue, the text near white, the accent kept in hue and lifted until
  it reads, and every pair then held to the contrast check. A palette that is dark already is its own.
- **Page Transitions** (`transition`, `transitionSpeed`): how a page gives way to the next when a visitor follows a
  link within the site, one of `none` (absent: the page changes at once), `fade`, `fade-through`, `slide`, `push`,
  `rise`, `zoom` or `wipe`, at `quick`, `standard` (absent) or `slow`. Published as cross-document View Transitions in
  CSS alone; under `prefers-reduced-motion` pages change at once ([Theme Studio](theme-studio.md) "Page Transitions").
- **Tokens**: nodes name palette roles (`{ token: 'accent' }`) and text styles rather than raw values wherever they
  can, so applying a theme restyles every page by itself; a raw `{ hex }` stays as it is.
- **Contrast check**: see "Contrast check" below.
- Theme presets, Shuffle and Remix are [Theme Studio](theme-studio.md)'s.

## Contrast check

One check, `siteContrast` (`site/site-contrast.ts`), says which words and icons of a site are hard to read. `read_site`'s
contrast line, `change_site`'s checks and Style's Colours all read it, so they never disagree.

- **It reads the site as it is drawn** (`site/drawn-text.ts`): each section's tree is walked at Desktop, Tablet and
  Phone with the declarations the page itself is drawn from, so a colour, a background or a hidden part changed for one
  device is judged there. Each text, button, link, icon, page link and form field is judged in its colour against the
  nearest painted background behind it, its own or one it sits in. See-through words and boxes are judged at the colour
  they come to. A component is read once, however many pages show it.
- **How much is enough** (WCAG 2.2 AA): 4.5 to 1 for words; 3 to 1 for large words (24px, or 18.66px and bold, at the
  width the device is drawn at) and for an icon.
- **The palettes visitors see**: the light one, and with Dark Mode for Visitors on Follow System the dark one too; with
  Always, the dark one alone. A band in the text colour is judged in the colours it swaps to in the dark.
- **Left out, never guessed**: what sits straight on a picture, a video, a gradient or a design has no one colour behind
  it. A card with a colour of its own on one of them is judged, except accent words inside a design, whose accent is
  picked for that design. A pattern is thin over one colour, and that colour is its ground. A logo, a rule, a border,
  the shape of a button, a form box's example words, a Concept Graphic's picture and what a connected section reads
  from its source are not judged; the words round them are.
- **The palette's own pairs** (`CONTRAST_PAIRS`: text and muted on the background and surfaces, button text on the
  accent, the accent on the background) are judged too, since a new section would draw them.
- **What it says**: failures that share two colours are one finding, worst first: the section, the words, the ratio and
  what it needs, and how many more are like it. A finding of the palette leads with the pair's name. An answer names
  the worst three, then counts the rest.
- **Fixing** (`fixSiteContrast`): a palette colour that is not locked moves in lightness to the nearest that passes, but
  only where every pair that passed still passes, in every palette visitors see. Otherwise the failing words take a
  colour of their own in that section, the ink made for their background first, on the devices that need it. A colour is
  never changed until someone asks. What nothing fixes (both colours locked, say) is named, never passed over.
- **It warns and never blocks**: a site that fails still publishes, and no saved site is rewritten.
- **Accent words on a band**: on a background in the text colour, small words in the accent (an eyebrow, a link) are
  drawn in the accent only where it reads there at 4.5 to 1, else in the band's own words' colour. Buttons, icons and
  headings keep the accent from 3 to 1. This is decided as the page is drawn (`accentOnBand`), so a saved site whose
  eyebrow was too faint reads without being changed.

## Settings

`settings`: the site's `name`, a default `description` and `socialImage`, a `favicon`, the `language` (`en-GB` by
default), **Started From** (`startedFrom`, the livedesign design it was made from) and the `template` it was made
from. `favicon` and `socialImage` are picture addresses, as an image's `src` is; absent, the favicon is the site's
initial and shared links show words only. A page's `seo.image` stands before `socialImage`. Both are set in the Publish
panel ([Publishing](../040-publishing/publishing.md) "Site Pictures").

## Rendering

One renderer turns the model into HTML and CSS, for the editor's frames and for the static build alike, so what the
editor shows is what publishes (`site/render-page.ts`):

- `renderSitePage(site, pageId, options?)` returns `{ html, css, fonts, title, description }`: the page's body
  (header, its sections, footer) inside one root element (`.ls-site`, a size container), the CSS for the theme and
  every node (overrides as container queries, each repeated declaration block written once by `compactNodeCss`),
  the font families the theme uses, and the page's title and description. A page has one `<h1>`: the first heading of its first section after the header (its Display or Heading 1, else
  whatever its first heading's style), or, when that section has none, the page's first heading; any other Display or
  Heading 1 renders as `<h2>`, styled the same. No heading is ever more than one level under the heading before it, so
  the outline skips none (a level is lowered, its look kept). The header's and footer's words never take the `<h1>`.
  Words that wear a heading's style for their size but are not headings are drawn as a `<p>` in the same look: a
  stat's figure, a plan's price, a contact detail set large, a quote, and a numbered row's number (Thomas, 2026-12-29:
  "Stats figures and Pricing 'Price' placeholders must not be headings"). Every page of every template keeps this
  outline (`heading-outline.test.ts`), and the editor's canvas draws the same one `<h1>`.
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
- **A project's link** (`props.link` on an `Item` of a Work section) is one `<a>` in its title covering the project, or
  beside its parts where the title can't hold it ([Section Library](section-library.md#a-projects-link)). Drawn for the
  editor it is a `<span>` with no address and no cover, so a press still selects what is under it.
- **A Design background is a picture in the stylesheet** (`designCss`, `site-designs.ts`): the published page's
  policy allows a `data:` picture and nothing inline, so each design the page shows is an SVG document
  (`pageDesignImage`) in a custom property, `--ls-dz-<hash>` of its design and settings, which every box wearing it
  names (`background: var(--ls-dz-…, none) center/cover no-repeat, var(--ls-background)`). The section's own rules
  name only that, so they never change with the theme and the editor's sections stay cached while it is edited. The
  root holds a wide drawing (1440 by 810), a phone's boxes a tall one (780 by 1170, under the Phone container
  query), each cropped to its box, centred; the dark palette's drawings sit under the same rules as the dark palette
  (`darkScope`: the editor frame's dark switch, or the visitor's system, or always); a moving design's moving
  drawings (its layers moving by SMIL) last, inside `@media (prefers-reduced-motion: no-preference)`, only where the
  Theme's Motion is on (the editor's canvas included, and not under its Reduce Motion: [Animation](animation.md)
  "The editor and Preview"). The static build moves each picture into a file of its own,
  `_assets/design.<hash>.svg`, named from the sheet beside it (`design-pictures.ts`), so the sheets stay small and
  the picture is cached once for every page.
- The output has no script. Motion is CSS: `@media (prefers-reduced-motion: no-preference)` around every animation.
  A node's own entrance and hover ([Animation](animation.md)) are data attributes and CSS too; on a published page
  one small script starts the entrances, and without it everything shows.
- **A node hidden at every breakpoint** (hidden at Desktop, and neither Tablet nor Phone shows it again) is left out of
  the page altogether, its words and its rules with it (`hiddenEverywhere`). It stays in the tree, to be shown again;
  Swap Layout keeps content a layout has no place for this way ([Section Library](section-library.md)).
- **Words never break mid-letter in a narrow column.** The root carries the site's `lang`, and text hyphenates by
  that language's rules (headings: `hyphens: auto`, only a word of at least 10 letters, 4 each side, so a display heading never splits a short word such as soft-ware that fits its column whole; running text wraps at whole words), breaking inside a word only as a last
  resort (`overflow-wrap: break-word`, never `anywhere`), at the column's edge: a text box never grows past
  its column (`max-width: 100%`, and a measure set on it in `ch` is capped there too, `min(<n>ch, 100%)`, so a big heading in a half-width column, uppercase in Brutal, breaks at the column's edge rather than running under the picture beside it), which matters for a capitalised word, a name or a place, that browsers never
  hyphenate. Words in a row keep their longest part whole
  (`min-width: auto`), so the row's boxes and pictures give way instead. Headings balance their lines, other text
  avoids a lone last word. The type is never shrunk to fit. An email or web address in words breaks only after its
  `@` or a slash, or before a dot (`hello@` / `fieldwork` / `.studio`), never between letters and never hyphenated:
  the renderer marks each address and puts a `<wbr>` at those places only.
- **A band in the text colour** (a dark hero on a light page) draws its accent (primary buttons, links, eyebrows) in
  one that shows on it: the theme's accent where it stands 3:1 against the band, else the page's background colour
  with the text colour as its ink (`bandAccent`, as `--ls-band-accent`), so a dark accent never melts into a dark
  band.
- **Accent words on a design background** (an eyebrow, a link in the accent over Soft Mesh) read in the accent only
  where it stands 4.5:1 against the design's colours over the page; else in whichever of the text and background
  colours reads better there (`designAccent`, as `--ls-design-accent`, written with the page's designs for the light
  and the dark palette). Buttons keep the accent: their own ink is on it.
- **A background picture or video** (`render-backdrop.ts`) is drawn as the box's first child, `.ls-bg`, behind
  everything else and filling the box: the picture as an `<img>` (`alt=""`, `aria-hidden`), so the static build
  sizes it, gives it its `srcset` and preloads it as the hero picture when it is the page's first; a built-in picture
  as its SVG; a video as a `<video autoplay muted loop playsinline>` over the poster, its `<source>` carrying
  `media="(min-width: 640px) and (prefers-reduced-motion: no-preference)"`; then the overlay. Picture Opacity is the
  host's `--ls-bgo`, read by the picture and the video (not the overlay), written only when it is under 100. The words-follow-the-
  overlay colours are custom properties on the box's other children, so every token inside reads on the overlay;
  they set the accent words' colour (`--ls-at`) with the accent, since a custom property is computed where it is set
  and the root's copy of the theme accent would otherwise reach an eyebrow unchanged. **No two of these properties on
  one element ever refer to each other**: a browser drops every property in such a circle, so an Accent overlay's
  buttons lost their fill and its words fell back to the page's text colour. The accent and its ink swap there, so the
  tint and both sides of the swap are read from the root's own copies (`--ls-tint-accent`, `--ls-tint-ink`), which
  nothing below the root sets, however overlaid boxes are nested (`palette-circles.test.ts` walks every element). A light custom tint's words are read from the root too (`--ls-tint-light-*`, written in the light
  palette's rule and the dark one's), since only the root knows which palette is drawn; a mid tone's black needs none.
  A link or an icon straight inside such a group keeps its accent (`--ls-own-ink`).
- **Opacity** is the node rule's `opacity` (a class rule, never a `style` attribute), written only under 100, so it
  multiplies with every box around it. It composes with motion: an entrance fades from nothing to the node's own
  opacity, never to full ([Animation](animation.md) "Rendering"). A logo's is `--ls-op`, which its Colours' soft
  greyscale and its full strength under the pointer are multiplied by, so a 50% logo is 31% at rest and 50% pointed
  at.
- **Dark Mode for Visitors** ([Theme Studio](theme-studio.md)) adds the dark palette's variables
  (`darkModeCss`): inside `@media (prefers-color-scheme: dark)` for Follow System, for every visitor for Always, and
  in the editor only under the frame root's `ls-dark` class, so the frames follow their own light and dark switch,
  never the editor's scheme.

## Limits

`SITE_LIMITS`: 60 pages, 600 sections, 400 nodes and 8 levels in one section, 60 components, routes of 80
characters, titles of 80, a text of 4,000. `parseSite` (`site/parse.ts`) reads a stored site defensively: an unknown
node type, a malformed colour or an out-of-range number is dropped to its default, never thrown. A footer's column
made before its lines were links (one Item Text holding its lines, `footer-lines.ts`) is read as an Item Lines stack
of one unlinked Item Point link per line, in the Item Text's style, colour and alignment, its ids made from the Item
Text's so every reader of the same stored site gets the same tree; past the node limit it is left as it is.

## Agents

An agent reads the whole model as the site view and changes it through `change_site`, one batch of the editor's own
edits written as one room op; it publishes through the Publish panel's routes
([Sites for agents](../024-agents/site-for-agents.md)). The edit functions the editor and the agents share live in
this package (`site/edit.ts`, `site/theme-edit.ts`) and in `@livesites/templates/site` (the Section Library,
templates, Connect Content and Disconnect), never in an app.

## Share roles

| Role        | May                                                                          |
| ----------- | ---------------------------------------------------------------------------- |
| Editor      | Everything here: pages, routes, sections, nodes, overrides, theme, settings  |
| Participant | Look, and comment on sections ([Comments on a section](section-comments.md)) |
| Viewer      | Look                                                                         |

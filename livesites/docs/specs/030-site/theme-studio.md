# Theme Studio

One place for a site's whole look, opened as **Style** from the bottom-right Style button: a popover rising from it on
a desktop, as livedocuments' Style is, a bottom sheet on a phone ([Site editor](../004-interface-design/site-editor.md) "Style"). People read
"Style"; "Theme Studio" names the controls in these specs and the code. It edits the site's
**Theme** ([The site model](site-model.md) "The Theme"). Every change restyles every page at once, because sections
name the theme's tokens rather than colours and sizes of their own.

## Presets

- The preset tiles (`THEME_PRESETS`, `packages/design/src/site/presets.ts`), under Style's cards as livedocuments'
  Quick Picks are: six at a time, three to a row (two on a phone), in the shared paged carousel, each a **live mini
  preview of this site**: its header and first section drawn by the site renderer in that preset's type, palette and
  shape (`PresetPreview`), the preset's name and its type pairing under it, and its accessible name a line on what it
  suits.
  Twelve: **Warm Craft**, **Brutal**, **Gallery**, **Broadsheet**, **Soft**, **Studio**, **Night**, **Clean SaaS**,
  **Botanical**, **Coastal**, **Playful** and **Terminal**. Every preset passes the contrast check
  (`presets.test.ts`), and none draws a heading past the limits under "Heading sizes" (Thomas, 2026-12-29: "giant text
  and poor layouts"). Night's headings are Red Hat Display at 800 (Work Tracker 2130).
- Pressing a tile applies it: type, palette, shape, motion and page transition together, as **one undo step**, and the toast says
  what changed: "Brutal theme on 7 pages and 31 sections", with **Compare** and **Undo**. Locked palette roles are
  kept.
- **Compare** shows the site as it was before the last theme change for as long as it is held (a press and hold on a phone),
  then returns.
- The tile of the theme in use is ringed; a theme changed since it was applied shows no ring.

## Fine Tune

Style's home leads with the parts of the look as cards, two to a row, as livedocuments' Style does (the shared
`StyleCard`): **Type**, **Colours**, **Dark Mode for Visitors**, **Shape and Motion** and **Page Transitions** (the
fifth across both columns), each with a small picture of the site's own setting (its heading face, its palette's
swatches, light beside dark, a button in its corners, two pages overlapping), its name in capitals and its value now
("Fraunces and Inter", "Accent #B4532A", "Follows the visitor's system", "Soft corners, calm motion", "Fade,
standard"). A card opens that part's controls (below) in place, the popover's header naming the part
with a back button to Style; Escape goes back, then closes.

## Type

- **Heading** and **Body**: each a row showing the face's name in that face, opening the list of faces as a popover of
  its own over Style on a desktop and a sheet on a phone (`FontPicker`), so nothing under the row moves. Every face
  shows at once under its kind, in three columns on a desktop: Serif, Sans, then Condensed, Rounded and Display, and
  Mono; each name is set in its own letters (the list loads one weight of each) and the one in use is ticked. Heading
  offers the 30 faces of `HEADING_FONTS`; **Body offers the 16 text faces alone** (`BODY_FONTS`), see "Readable type".
- **Weight** for headings, from the face's weights; **Capitals** for headings.
- **Heading Sizes**: a slider from 1.125 to 1.4, the ratio each text style steps up from the body, Gentle at one end and
  Bold at the other, its value a word (Gentle, Balanced, Bold: the range in thirds). A line under it says what it comes
  to and follows the drag: "Biggest heading: 48 px on a desktop, 34 px on a phone."
- **Poster Headings**: a switch, "Short hero headings can reach 96 px" (below).
- **Body Size**: 16 to 20 px.
- The text styles (Display, Heading 1 to 3, Lead, Body, Small, Eyebrow) show beneath as a ladder of samples with their
  real Desktop sizes, each with how many places use it.

### Fonts no longer offered

Syne, Unbounded, Bebas Neue and Space Mono are retired (`SiteFont.retired`, Work Tracker 2130). None is offered in
Theme Studio, by an agent's change, a preset, a template or Shuffle. A site already set in one keeps it: it is read,
drawn and published as before, and the list shows it first and ticked, with "No longer offered. Your site keeps it
until you pick another." `change_site` asking for one is refused, naming the nearest on offer (`instead`): Red Hat
Display, Nunito, Barlow Condensed and JetBrains Mono in turn. Every face is under the SIL Open Font License 1.1, which
allows a published site to serve it from its own address; none is bundled with the app, so none is on the licences page.

### Only what a page uses

A published site loads its two faces in the weights its pages set (`siteFontWeights`, `site-fonts.ts`): the heading's own;
the body's 400, 500 and 600, and 700 where connected content, a video or an embed may draw bold; the heading face's 700
and 800 too where a built-in logo mark draws its name.

### Heading sizes

Headings have a sensible limit on each device whatever the scale (Work Tracker 2131; `STYLE_RULES`,
`READABLE_TYPE.headingMax`, `phoneMin`):

| Style     | Steps over the body | Share kept at Phone | Largest at Phone, Tablet, Desktop | Least at Phone |
| --------- | ------------------- | ------------------- | --------------------------------- | -------------- |
| Display   | 4                   | 0.70                | 40, 52, 64 px                     | 30 px          |
| Heading 1 | 3.2                 | 0.74                | 32, 40, 46 px                     | 27 px          |
| Heading 2 | 2.4                 | 0.80                | 29, 33, 38 px                     | 24 px          |
| Heading 3 | 1.6                 | 0.88                | 24, 26, 29 px                     | 22 px          |

- Display and Heading 1 have a line height of 1.06; in Capitals, which have no descenders to clear, 1 and 1.05.
- **A stored scale over 1.4** (the range went to 1.75 before) is kept as it is and drawn as 1.4 (`SCALE_STORED_MAX`).
- **Long headings step down** (`longHeading`): past 30 letters a heading is drawn at 92% of its size, past 60 at 85% with
  a measure 1.35 times as wide, never under its least. A section's own Display, Heading 1 or Heading 2 only: an item's
  title and a figure keep their row's size, so a row of cards stays even.
- A published site keeps the sizes it has until its next publish.

### Poster Headings

`ThemeType.posterHeadings`, absent (off) by default and on in the Band and Festival templates: a hero's Display heading
of 24 letters or fewer is drawn 1.5 times Display's size, to 54, 72 and 96 px at most (`POSTER`). One with a word over
10 letters is not, since that word would break across two lines on a phone.

### One big heading a page

Display is for one heading a page, its hero's. No other layout sets one: Big Type and Big Name use Heading 2; Story's
numbers, Highlighted's price, the Stats figures and Full Bleed's title use Heading 1. A section new to a page that has
its Display heading already (added, swapped or duplicated) takes Heading 1 for its own (`withOneDisplay`). A heading set to Display by
hand stays Display.

### Readable type

Every look the editor hands out stays easy to read (Thomas, 2026-12-20: "a lot of the fonts seem to be producing hard
to read results, investigate and fix"). The rules live in the type system, not in single presets
(`READABLE_TYPE`, `textStyleSpec`; `readable-type.test.ts` holds every preset, every pairing Shuffle draws from and
120 shuffled themes to them, with AA contrast in light and dark):

- **Paragraphs are set in text faces only.** A face is a text face (`SiteFont.text`) when it stays readable for
  paragraphs at 16 px: Newsreader, Source Serif 4, Lora, Libre Caslon Text, Inter, DM Sans, Manrope, Archivo, IBM
  Plex Sans, Work Sans, Outfit, Plus Jakarta Sans, Figtree, Instrument Sans, Bitter and Nunito. Condensed and display
  faces (Anton, Barlow Condensed, Bricolage Grotesque), the hairline display serifs (Fraunces, Playfair Display, DM
  Serif Display, Instrument Serif, Cormorant Garamond, EB Garamond, Marcellus), Red Hat Display, Space Grotesk and the
  monospaced faces set headings only. A body in any of them (an older
  document, an agent's change, a pasted theme) is drawn, parsed and edited as the text face of its character
  (`bodyFontId`: Source Serif 4 for a serif, Inter otherwise); an agent asking for one is refused, naming the list.
- **Body** at 16 px or more, weight 400, line height 1.6; **Lead** 1.5; **Small** (card text, captions, meta) never
  under 15 px at line height 1.55; an **Eyebrow**'s capitals never under 13 px. A steep scale no longer shrinks them.
- **Headings are held to a limit on each device** ("Heading sizes"), so a heading never breaks a word or two to a line
  on a phone and a desktop's headline keeps its shape in half a tablet's width. Capitals at Heading 3 are never tracked
  tighter than 0.01 em.
- **Headings in Capitals keep their lines**: capitals run wider than lower case, so where a theme sets headings in
  Capitals, Display, Heading 1 and Heading 2 are set at 0.85 of the scale's size (`UPPER_SIZE`), and a heading's
  measure, set in `ch` (a lower-case figure's width), is 1.3 times as wide (`UPPER_MEASURE`), still never past its
  column. At full size Brutal's "Buildings that people are glad to walk into." in a Split hero broke as BUILDINGS /
  THAT / PEOPLE ARE / GLAD TO / WALK INTO., a word alone on its line.
- **Shuffle draws only from the vetted pairings** (`TYPE_PAIRINGS`), each held to these rules.

## Palette

- The six roles as swatches with their names (Background, Surface, Text, Muted, Accent, Accent Ink), each opening the
  one colour picker (004-interface-design/colour-picker.md) and each with a **lock**.
- **From a Photo** asks for a picture (from the device or the site's own), draws it small and proposes a palette
  from its colours (`paletteFromPixels`), locked roles kept, passing the contrast check; applying it is one undo
  step.
- **The contrast check** under the swatches reads every section as it is drawn ([The site model](site-model.md)
  "Contrast check"): "All Text Passes Contrast" with a tick when everything reads; else the worst three findings, each
  naming the section and its words (or the palette's pair, with where it shows under it), its ratio, what it needs, how
  many more are like it, and **Fix**. More than three are counted on one line under them ("And 4 more colour pairs hard
  to read."), and **Fix All** fixes every one in one step. A fix moves an unlocked palette colour, or gives the words a
  colour of their own where that would spoil something else. One nothing fixes says so and what to do ("No fix found.
  Unlock a colour, or change what is behind it."), its Fix not offered. A finding in the dark palette ends "in the
  Dark". While a colour is dragged the findings follow it; which of them can be fixed is worked out once it rests.
- **A palette livesites makes** (a preset, Shuffle, From a Photo) has an accent that also reads as small words, 4.5 to 1
  on the page and its surfaces, in the light and in the dark (`readablePalette`, `withReadableDark`), since most
  layouts set an eyebrow in it.

## Dark Mode for Visitors

- Under the palette: **Dark Mode for Visitors**, three choices: **Off** (the default), **Follow System** (the
  published site turns dark when the visitor's device is set to dark) and **Always** (it is dark for everyone).
- The dark palette is the theme's own **dark pair** where it has one (Warm Craft, Clean SaaS, Botanical and Coastal
  carry one, as does every other light preset whose derived accent would be too faint for small words), else it is **derived** from the light palette ([The site model](site-model.md) "The Theme"); either
  way the palette's own pairs pass, and the panel shows the dark palette's six swatches with "All Text Passes Contrast in
  the Dark", or the worst words that are hard to read in it, a count of the rest and **Fix in Colours**. A derived
  palette's accent can be too faint for an eyebrow on a site saved before 2026-12-31: the check says so and its fix
  gives the theme a dark pair of its own. A theme already dark needs no dark pair: the panel says so.
- **A band in the text colour stays a dark band** (a Statement hero, a Big footer, an Inset Card, any box painted in
  the text colour; Thomas, 2026-12-29, the template review): where the dark palette is drawn on a light theme, its
  text and background colours swap to the dark palette's surface and text inside it (`bandDarkCss`, the band's
  `ls-band` class), so it reads as a dark band with light words, never a near-white slab on a dark page; its accent
  is the dark palette's where that shows on the surface (3:1, or 4.5:1 for small words), else the dark text. The Bar header keeps its own rule
  (the surface, with the text colour). A theme whose own palette is dark draws such bands as they are, so no
  template whose palette is dark uses them (site-templates.md "Quality bar").
- Applying a preset keeps the choice and takes the preset's dark pair; Shuffle keeps the choice too, and a palette
  colour changed by hand drops a dark pair made for the old palette, so it is derived afresh.
- **Preview**: with Off or Follow System the site toolbar (on a phone, where it has no room, Style's Dark Mode for Visitors itself)
  shows **Preview Dark**, a pressed-or-not switch that draws every frame in the dark palette, as a visitor whose
  device is set to dark sees it; choosing Follow System turns it on, so the dark palette is seen straight away. It
  changes nothing on the site: with Off it shows what Follow System or Always would give, and the panel says
  visitors see the light palette until one of them is chosen. With **Always** the frames are dark and the switch is
  not shown.
- Published, it is plain CSS: `prefers-color-scheme` for Follow System, no script and no flash.

## Shape and Motion

- **Corners**: Square, Soft, Round, as three tiles each drawing a card and a button in that shape.
- **Motion**: None, Calm, Lively, Snappy. Motion is drawn on the published site, in Preview and on the editor's
  canvas alike (Thomas, 2026-12-29: the theme's own Motion should play while editing too): buttons lift on hover,
  revealed nodes rise in as they come into view, moving fills and designs move and marquees run. On the canvas a
  reveal is played by the canvas's own observer, not by the page's scroll ([Animation](animation.md) "The editor and
  Preview"), so it works zoomed and panned. Under `prefers-reduced-motion`, and the editor's own Reduce Motion, the
  site does not move. Motion also
  gives each node's own animation its default duration and easing ([Animation](animation.md)); it does not switch
  them off.

## Page Transitions

How one page gives way to the next when a visitor follows a link within the site (Thomas, 2026-12-29: "Let me choose
things like smooth fade between pages and other professional transitions, or just none to make it jarring like it is
today"). The theme's `transition` and `transitionSpeed` ([The site model](site-model.md) "The Theme";
`site/page-transition.ts`).

- **Transition**: eight tiles, four to a row (two on a phone), each a small live picture of two pages of this site
  in its palette, the header held still, playing that transition while the pointer is over it and once when it is
  pressed, its name inside the tile:

  | Transition   | Label        | What the visitor sees                                                       |
  | ------------ | ------------ | --------------------------------------------------------------------------- |
  | none         | None         | The new page at once, as before (absent)                                    |
  | fade         | Fade         | The old page cross-fades into the new                                       |
  | fade-through | Fade Through | The old page fades out, then the new fades in, settling from 98%            |
  | slide        | Slide        | The old page drifts 40 px away and fades as the new drifts in from the side |
  | push         | Push         | The new page pushes the old off to the side, edge to edge                   |
  | rise         | Rise         | The old page fades, the new rises 24 px into place                          |
  | zoom         | Zoom         | The old page grows a little as it fades, the new settles from 97%           |
  | wipe         | Wipe         | The new page is wiped across the old, edge first                            |

- **Speed**: Quick, Standard and Slow, in one segmented control under the tiles (0.65, 1 and 1.5 times each
  transition's own timing, Standard 300 to 560 ms), off while the transition is None. Absent is Standard.
- Restrained by design: opacity, a short drift or a few percent of scale, or a clip, never a bounce; entrances
  decelerate (`cubic-bezier(0.2, 0, 0, 1)`), exits accelerate. Slide, Push and Wipe come from the right going
  forward. On the published site the browser cannot tell forward from back without a script, so they always come
  from the right; in Preview and in the editor a page earlier in the site's order comes from the left.
- **Published**, it is plain CSS, with no script: cross-document View Transitions (`@view-transition { navigation:
auto }` and keyframes on `::view-transition-old(root)` and `::view-transition-new(root)`), in the site sheet, only
  when the transition is not None (`pageTransitionCss`). The header is over the page at all times, so its open menu is
  never under the words below it. The header is its own transition group, `ls-header`, shown at
  once on the new page, so the navigation stays put while the page under it changes. Behind the two pages is the
  palette's background (the dark palette's under Dark Mode for Visitors), never a white flash. A browser without
  View Transitions navigates as before. **Only on a custom domain:** a free address answers under the CSP's `sandbox`
  ([Hosting](../040-publishing/hosting.md) "Headers"), which gives each page an opaque origin, and a browser runs a
  cross-document transition only between two pages of one origin, so on a free address pages change at once, as
  before (Thomas to decide whether that sandbox may change). Under `prefers-reduced-motion` the opt-in is not made: pages change at once.
- **Preview** and **the editor's canvas** play it too ([Site editor](../004-interface-design/site-editor.md) "Page
  transitions on the canvas" and "Preview"): the same keyframes (`pageTransitionFrames`), played on the page's own
  box with the Web Animations API, so the editor's chrome over the canvas never fades.
- Applying a preset gives its transition and speed; Shuffle and Remix keep the site's, as they keep Dark Mode for
  Visitors: it is how the site moves between pages, not part of a look. A site made before transitions, and any theme
  with none set, keeps None until a preset is applied again. Each template starts with its own (site-templates.md
  "Themes").
- **The presets' transitions**: Warm Craft Fade; Brutal Wipe, quick; Gallery Fade, slow; Broadsheet Fade; Soft Rise;
  Studio Zoom; Night Fade Through; Clean SaaS Slide; Botanical Fade; Coastal Rise; Playful Push; Terminal Fade
  Through, quick.

## Shuffle and Remix

- **Shuffle shuffles the presets, never the site** (Thomas, 2026-12-28: "the shuffle button isn't supposed to shuffle my
  current theme, but the presets, like on livedocuments", as its Quick Picks roll): the Presets heading's button, and
  `Shift+S` in the editor (which opens Style), rolls twelve fresh looks into the Presets carousel, now headed **Shuffled
  Looks** with **Back to Presets** beside Shuffle, each tile drawn as the site's header and first section in that look
  and named for its type pairing; no two tiles side by side share a pairing where the roll allows it (only with Type
  kept do they all), and the name wraps to a second line rather than being cut. The site changes only when a tile is pressed: that applies the look, one undo step
  with the theme toast, and with Layout unkept moves each section to another site of its kind. A roll holds while
  Style is open and the site changes under it, and is not saved. **A tile is exactly what pressing it gives**
  (Thomas, 2026-12-29: "what I get isn't what I clicked, it constantly changes the shuffled looks"): each tile's
  look and, with Layout unkept, its sections' layouts are rolled once, from the site as it was when Shuffle was
  pressed (`rolledLooks`, `rolledLayouts`); the tile draws those layouts, and pressing it applies that theme and moves
  each section to the layout its tile drew (`applyLook`), never a fresh draw from the layouts the site has now. So
  applying a tile leaves every tile as it was, pressing another gives that one, pressing one twice changes nothing
  more, and the tile in use is ringed, as a preset is. Each look is drawn by `shuffleTheme`: a type
  pairing from the curated pairings with its scale nudged within 1.2 to 1.4, a palette (mostly one made around a
  random hue, a preset's about one time in seven, the locked roles kept and the rest built around them), and a shape
  and motion, all passing the contrast check. **Every press is a new random look, never a fixed sequence** (Thomas,
  2026-12-20: "shuffle is meant to randomise the presets, not fixed all the time"): each press takes a fresh seed from
  the browser's crypto source (`shuffleSeedSource`, which tests replace), the seed is hashed before the generator
  starts so neighbouring seeds land far apart, and a draw equal to the look shown is drawn again. A given seed still
  gives one look, so the commit, an undo and a peer agree.
- **Keep While Shuffling**: four chips, **Type**, **Colours**, **Shape** and **Layout**, pressed to keep that part
  as it is in the looks Shuffle rolls. Nothing is kept by default, Layout included (Thomas, 2026-12-28: "Don't keep layout by default while shuffling"); with Layout unpressed, a shuffled look also moves each section to another of its kind's variants
  (its words and pictures kept, [Section Library](section-library.md) "Swap Layout"). A chip pressed while Shuffled
  Looks show keeps its part from the next Shuffle on; the looks in view stay as they are. The chips are remembered in
  this browser.
- **Remix** (on a phone, Style's **Remix** button beside Shuffle, and the command palette's **Remix the Look**): a carousel of six fresh takes (`remixCandidates`), each
  drawn as the site's home page at Phone width in that theme with its name; swiping moves between them, **Keep**
  applies the one in view, **Shuffle** draws six more. The chips sit under the carousel.

## Share roles

| Role        | May                         |
| ----------- | --------------------------- |
| Editor      | Everything here             |
| Participant | Not shown (no Style button) |
| Viewer      | Not shown                   |

## Copy

Title Case labels; the toast names the theme and counts pages and sections ("Night theme on 1 page and 6 sections").

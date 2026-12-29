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
  (`presets.test.ts`), and none draws a Desktop headline over 96 px (6rem) or a section heading over 52 px: a scale
  of at most 1.41 at a 17 px body (Thomas, 2026-12-29: "giant text and poor layouts").
- Pressing a tile applies it: type, palette, shape and motion together, as **one undo step**, and the toast says
  what changed: "Brutal theme on 7 pages and 31 sections", with **Compare** and **Undo**. Locked palette roles are
  kept.
- **Compare** shows the site as it was before the last theme change for as long as it is held (a press and hold on a phone),
  then returns.
- The tile of the theme in use is ringed; a theme changed since it was applied shows no ring.

## Fine Tune

Style's home leads with the parts of the look as cards, two to a row, as livedocuments' Style does (the shared
`StyleCard`): **Type**, **Colours**, **Dark Mode for Visitors** and **Shape and Motion**, each with a small picture of
the site's own setting (its heading face, its palette's swatches, light beside dark, a button in its corners), its
name in capitals and its value now ("Fraunces and Inter", "Accent #B4532A", "Follows the visitor's system", "Soft
corners, calm motion"). A card opens that part's controls (below) in place, the popover's header naming the part
with a back button to Style; Escape goes back, then closes.

## Type

- **Heading** and **Body**: each a row showing the face's name in that face, opening a picker of faces by category,
  each face's name set in it. Heading offers every face in `SITE_FONTS` (Serif, Sans, Display, Mono); **Body offers
  the text faces alone** (`BODY_FONTS`, Serif and Sans), see "Readable type".
- **Weight** for headings, from the face's weights; **Capitals** for headings.
- **Contrast Between Sizes**: a slider from 1.125 to 1.75, the ratio each text style steps up from the body. Its
  value shows as a word as well (Gentle, Balanced, Bold, Dramatic).
- **Body Size**: 16 to 20 px.
- The text styles (Display, Heading 1 to 3, Lead, Body, Small, Eyebrow) show beneath as a ladder of samples at
  their Desktop sizes, each with how many places use it.

### Readable type

Every look the editor hands out stays easy to read (Thomas, 2026-12-20: "a lot of the fonts seem to be producing hard
to read results, investigate and fix"). The rules live in the type system, not in single presets
(`READABLE_TYPE`, `textStyleSpec`; `readable-type.test.ts` holds every preset, every pairing Shuffle draws from and
120 shuffled themes to them, with AA contrast in light and dark):

- **Paragraphs are set in text faces only.** A face is a text face (`SiteFont.text`) when it stays readable for
  paragraphs at 16 px: Newsreader, Source Serif 4, Lora, Libre Caslon Text, Inter, DM Sans, Manrope, Archivo, IBM
  Plex Sans, Work Sans, Outfit and Plus Jakarta Sans. Display faces (Anton, Bebas Neue, Syne, Unbounded, Bricolage
  Grotesque), the hairline display serifs (Fraunces, Playfair Display, DM Serif Display, Instrument Serif, Cormorant
  Garamond, EB Garamond), Space Grotesk and the monospaced faces set headings only. A body in any of them (an older
  document, an agent's change, a pasted theme) is drawn, parsed and edited as the text face of its character
  (`bodyFontId`: Source Serif 4 for a serif, Inter otherwise); an agent asking for one is refused, naming the list.
- **Body** at 16 px or more, weight 400, line height 1.6; **Lead** 1.5; **Small** (card text, captions, meta) never
  under 15 px at line height 1.55; an **Eyebrow**'s capitals never under 13 px. A steep scale no longer shrinks them.
- **Headings are capped where a steep scale made them unreadable**: Heading 3 (a card's title) at most 1.9 times the
  body at Desktop, and at Phone Display 56, Heading 1 48, Heading 2 38 and Heading 3 28 px, so a heading never breaks
  a word or two to a line on a phone. At Tablet (834 wide, where a Split layout gives a heading half the width)
  Display is at most 72, Heading 1 58, Heading 2 46 and Heading 3 32 px, never under its Phone size, so a desktop's
  big headline scales down with the page and keeps its shape in half the width. Capitals at Heading 3 are never tracked tighter than 0.01 em.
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
- **The contrast check** under the swatches: "All Text Passes Contrast" with a tick when every pair passes; else a
  line per failing pair with its ratio and **Fix**, which moves the unlocked colour in lightness to the nearest pass
  (`fixContrast`). **Fix All** fixes them in one step.

## Dark Mode for Visitors

- Under the palette: **Dark Mode for Visitors**, three choices: **Off** (the default), **Follow System** (the
  published site turns dark when the visitor's device is set to dark) and **Always** (it is dark for everyone).
- The dark palette is the theme's own **dark pair** where it has one (Warm Craft, Clean SaaS, Botanical and Coastal
  carry one), else it is **derived** from the light palette ([The site model](site-model.md) "The Theme"); either
  way every pair passes the contrast check, and the panel shows the dark palette's six swatches with the same
  "All Text Passes Contrast" line. A theme already dark needs no dark pair: the panel says so.
- **A band in the text colour stays a dark band** (a Statement hero, a Big footer, an Inset Card, any box painted in
  the text colour; Thomas, 2026-12-29, the template review): where the dark palette is drawn on a light theme, its
  text and background colours swap to the dark palette's surface and text inside it (`bandDarkCss`, the band's
  `ls-band` class), so it reads as a dark band with light words, never a near-white slab on a dark page; its accent
  is the dark palette's where that shows on the surface (3:1), else the dark text. The Bar header keeps its own rule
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
  pairing from the curated pairings with its scale nudged within 1.25 to 1.7, a palette (mostly one made around a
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

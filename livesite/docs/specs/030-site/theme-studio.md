# Theme Studio

One place for a site's whole look: a panel on the left (a bottom sheet on a phone) that edits the site's
**Theme** ([The site model](site-model.md) "The Theme"). It opens from the category bar's **Theme** flyout
([Site editor](../004-interface-design/site-editor.md) "The category bar"): the flyout holds the presets for a quick
try, and its **Fine-Tune** rows (Type, Palette, Shape, Motion) open the panel scrolled to that part, Shape and Motion
both to Shape and Motion. Every change restyles every page at once, because sections
name the theme's tokens rather than colours and sizes of their own.

## Presets

- A grid of preset tiles (`THEME_PRESETS`, `packages/design/src/site/presets.ts`), each drawn in its own type and
  palette: its name set in its heading face over its background, an accent swatch and a line on what it suits.
  Twelve: **Warm Craft**, **Brutal**, **Gallery**, **Broadsheet**, **Soft**, **Studio**, **Night**, **Clean SaaS**,
  **Botanical**, **Coastal**, **Playful** and **Terminal**. Every preset passes the contrast check
  (`presets.test.ts`).
- Pressing a tile applies it: type, palette, shape and motion together, as **one undo step**, and the toast says
  what changed: "Brutal theme on 7 pages and 31 sections", with **Compare** and **Undo**. Locked palette roles are
  kept.
- **Compare** shows the site before and after side by side for as long as it is held (a press and hold on a phone),
  then returns.
- The tile of the theme in use is ringed; a theme changed since it was applied shows no ring.

## Type

- **Heading** and **Body**: each a row showing the face's name in that face, opening a picker of `SITE_FONTS` by
  category (Serif, Sans, Display, Mono), each face's name set in it.
- **Weight** for headings, from the face's weights; **Capitals** for headings.
- **Contrast Between Sizes**: a slider from 1.125 to 1.75, the ratio each text style steps up from the body. Its
  value shows as a word as well (Gentle, Balanced, Bold, Dramatic).
- **Body Size**: 15 to 20 px.
- The text styles (Display, Heading 1 to 3, Lead, Body, Small, Eyebrow) show beneath as a ladder of samples at
  their Desktop sizes, each with how many places use it.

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
- Applying a preset keeps the choice and takes the preset's dark pair; Shuffle keeps the choice too, and a palette
  colour changed by hand drops a dark pair made for the old palette, so it is derived afresh.
- **Preview**: with Off or Follow System the bottom-right cluster, beside Zoom (on a phone, where it has no room, the
  panel itself), shows **Preview Dark**, a pressed-or-not switch that draws every frame in the dark palette, as a visitor whose
  device is set to dark sees it; choosing Follow System turns it on, so the dark palette is seen straight away. It
  changes nothing on the site: with Off it shows what Follow System or Always would give, and the panel says
  visitors see the light palette until one of them is chosen. With **Always** the frames are dark and the switch is
  not shown.
- Published, it is plain CSS: `prefers-color-scheme` for Follow System, no script and no flash.

## Shape and Motion

- **Corners**: Square, Soft, Round, as three tiles each drawing a card and a button in that shape.
- **Motion**: None, Calm, Lively, Snappy. Motion is drawn on the published site and in Preview; the editor's frames
  stay still so editing never waits on a reveal. Under `prefers-reduced-motion` the site does not move.

## Shuffle and Remix

- **Shuffle** (the panel's header button, and `Shift+S` in the editor) draws a fresh theme (`shuffleTheme`): a type
  pairing from the curated pairings, a palette (a preset's or one made around a hue, the locked roles kept and the
  rest built around them), and a shape and motion, all passing the contrast check. Each press is one undo step; Undo
  walks back through earlier looks.
- **Keep While Shuffling**: four chips, **Type**, **Colours**, **Shape** and **Layout**, pressed to keep that part
  as it is. Layout is kept by default; unpressed, Shuffle also moves each section to another of its kind's variants
  (its words and pictures kept, [Section Library](section-library.md) "Swap Layout"). The chips are remembered in
  this browser.
- **Remix** (on a phone, the **Remix the Look** screen, from the Theme flyout's Fine-Tune): a carousel of six fresh takes (`remixCandidates`), each
  drawn as the site's home page at Phone width in that theme with its name; swiping moves between them, **Keep**
  applies the one in view, **Shuffle** draws six more. The chips sit under the carousel.

## Share roles

| Role        | May                         |
| ----------- | --------------------------- |
| Editor      | Everything here             |
| Participant | Look at the theme; no edits |
| Viewer      | Not shown                   |

## Copy

Title Case labels; the toast names the theme and counts pages and sections ("Night theme on 1 page and 6 sections").

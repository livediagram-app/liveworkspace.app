# Page Designs

A **page design** is a backdrop drawn behind everything on a page: decoration only, never content. It sits over the
page's background (its fill and pattern, [Pages](../007-editor/pages-mode.md) "Backgrounds") and under every element
and an article's writing, so a deck, an infographic or an article can look art directed rather than plain. Designs are
picked and tuned in Tab Style's **Page Design** panel ([Tab Style dialog](canvas-and-theme-dialog.md) "Page
Design").

The catalogue and its drawing are shared with livesites, whose sections wear the designs that suit a website as a
Design background ([the platform's Page Designs](../../../../liveworkspace/docs/specs/011-workbench/page-designs.md)):
a change to a design changes it in both.

## Why

Tab Style sets a tab's theme, finish, font and page background, but every page then sits on a flat fill or a
gradient, so decks, infographics and articles look alike. Designs give a page a striking, unique backdrop in one
click, drawn from the tab's theme so nothing clashes, and kept calm where the words are so it never costs
readability.

## Domain language

- **Page design** (`PageDesign`): a design from the catalogue with its tuning. Never "background" (the fill and
  pattern under it), never "template" (what a document was made from) and never "layout" (what is on a page).
- **Tab design**: the design every page of a tab wears (`Tab.pageDesign`).
- **Page override**: a page's own design (`Page.design`), worn in place of the tab design; `{ id: 'none' }` is a page
  that wears no design while the tab has one.
- **Family**: a group of designs in the catalogue (Gradients, Geometric and the rest).
- **Tuning**: a design's settings beyond its id (colours, intensity, scale and the rest, "Fine tuning").
- **Scrim**: a soft plate in the page's own colour laid under a text the contrast guard finds hard to read.
- **Backdrop**: a text box's own say over its scrim (`TextElement.backdrop`): **Auto** (absent) follows the contrast
  guard, **On** always lays the plate, **Off** never does.

## The catalogue

Fifty-five designs in eight families, each **procedural**: drawn as SVG from its tuning, the page's size and the
theme, never a fixed picture, so it fits any page size, stays crisp at any zoom and in every export, and weighs
nothing to store. The catalogue's order is the picker's: a variation sits straight after the design it varies.

| Family    | Designs                                                                                                    |
| --------- | ---------------------------------------------------------------------------------------------------------- |
| Gradients | Soft Mesh, Aurora, Duotone Sweep, Radial Glow, Sunset Bands                                                |
| Geometric | Grid, Dots, Isometric, Hexagons, Triangles, Concentric Rings, Diagonal Stripes, Moiré                      |
| Organic   | Blobs, Blob Echo, Lava Lamp, Waves, Topographic, Flowing Ribbons, Marbled                                  |
| Texture   | Paper Grain, Noise, Linen, Risograph, Riso Overprint, Riso Fade, Riso Lines, Halftone, Blueprint, Terrazzo |
| Light     | Glass Panels, Spotlight, Bokeh, Soft Shadows, Layered Cards, Card Cascade, Polaroids                       |
| Frames    | Corner Accents, Edge Bands, Side Rail, Torn Paper, Offset Border                                           |
| Bold      | Brutalist Blocks, Memphis, Swiss Grid, Split Fields, Type Watermark, Bauhaus, Brush Strokes, Sunburst      |
| Tech      | Circuit, Starfield, Constellations, Data Grid, Scanlines                                                   |

### The twelve added on 2026-11-25

The owner's favourites are Risograph, Blobs and Layered Cards (owner, 2026-11-25): seven designs vary them, each
clearly different in the picker rather than a recolour, and five are new.

| Design         | Family    | Varies        | The idea                                                                                                                                 |
| -------------- | --------- | ------------- | ---------------------------------------------------------------------------------------------------------------------------------------- |
| Riso Overprint | Texture   | Risograph     | Three flat inks (no dots) printed over each other in bold arcs and bars, a third colour where two overlap, each plate badly registered.  |
| Riso Fade      | Texture   | Risograph     | Two inks in a coarse dot screen at different screen angles, each fading from one edge across to the other so they cross mid page.        |
| Riso Lines     | Texture   | Risograph     | Big cut-paper shapes filled with a line screen instead of dots, two inks hatched at crossing angles, an out-of-register outline on top.  |
| Blob Echo      | Organic   | Blobs         | A few solid blobs on the corners, each ringed by outlines that echo its shape outward, like ripples or a sticker's offset cut.           |
| Lava Lamp      | Organic   | Blobs         | Tall gooey blobs rising from the bottom and hanging from the top, stretched and pinched as a lava lamp's are; they drift when animated.  |
| Card Cascade   | Light     | Layered Cards | A diagonal run of small cards stepping out of a corner, each smaller and paler than the one before it, as a deck of cards dealt out.     |
| Polaroids      | Light     | Layered Cards | Small instant photos tucked into the four corners, hanging off the edges so only a margin's worth shows: a frame, a soft picture, tape.  |
| Moiré          | Geometric | new           | Two sets of fine rings from two centres laid over each other, so their interference draws a shimmering pattern of its own.               |
| Terrazzo       | Texture   | new           | Chips of stone in the theme's colours scattered over the page, thicker toward the edges, as a terrazzo floor.                            |
| Bauhaus        | Bold      | new           | A band of square tiles hanging off one edge (the bottom, the left or round a corner), each a quarter circle, half circle or square.      |
| Brush Strokes  | Bold      | new           | A few wide painterly swipes across the corners, tapered at each end, with the dry brush's streaks running along them.                    |
| Sunburst       | Bold      | new           | Rays fanning out from a point at the page's edge, alternate wedges coloured and fading out, as a retro sunburst; it turns when animated. |

Each takes the same controls as its family's designs (Colours, Intensity, Safe area and Grain, with Scale, Seed and
the rest as it lists), works with Keep Theme and Shuffle in Quick Picks, can be saved as a saved design, and is in the
agents' design list and the API's `PageDesignId`.

- **Decoration only.** A design adds nothing selectable, searchable or exported as content: it is drawn inside the
  page's sheet, under the element layer, takes no pointer events and is hidden from screen readers. Type Watermark
  draws a decorative glyph (an ampersand, an asterisk, a section mark and the like), never words.
- **Same everywhere.** One pure renderer draws a design for the editor, present mode, shared and embedded views, the
  page thumbnails, the Tab Style previews, the agents' page previews and every export, so they always match.

## Where a design applies

- **The tab design** applies to every page of the tab. A page's **override** wins over it: another design, its own
  tuning, or **No design**. Clearing the override puts the page back on the tab design.
- A design is drawn over the page's fill and pattern and over an animated background's moving parts, and under every
  element and an article's writing.
- Every page kind takes a design: infographic, slide, article and flashcard pages alike.
- **Locked pages** keep their override: setting a page override on a locked page is refused, as any page edit is. A
  tab design reaches a locked page, as a theme does.

## Fine tuning

Every design exposes the controls that mean something for it; each design lists its own.

| Control   | What it sets                                                                 | Range              | Default          |
| --------- | ---------------------------------------------------------------------------- | ------------------ | ---------------- |
| Colours   | Three colours the design draws in: the theme's, or three of the person's own | theme or three hex | theme            |
| Intensity | How strongly the design shows                                                | 10% to 100%        | the design's own |
| Scale     | How large or dense its parts are                                             | 50% to 200%        | 100%             |
| Angle     | Which way it runs or turns                                                   | 0° to 355°         | the design's own |
| Position  | Where its focus sits (a glow's centre, a spotlight's source)                 | the page, x and y  | the design's own |
| Seed      | Which variation of its random parts, with **Shuffle** for a new one          | 1 to 9999          | 1                |
| Blur      | How soft its edges are                                                       | 0% to 100%         | the design's own |
| Grain     | A fine film grain over it                                                    | 0% to 100%         | 0%               |
| Safe area | How calm the middle of the page stays                                        | 0% to 100%         | the design's own |
| Style     | The design's own options (Grid's lines, dashes or crosses, say)              | the design's       | its first        |

- **Live preview.** Every control applies as it moves; a slider's drag is one undo step on release.
- **Reset** puts the design back on its own defaults, keeping the design.
- **Shuffle** gives a new seed; **Try Another** picks another design of the same family, keeping the tuning that
  family shares.

## Saved designs

A team keeps its decks on brand by saving the designs it tunes. A saved design is a Page Design with its tuning, kept
in the **Library** every app shares ([Libraries](../../../../liveworkspace/docs/specs/006-media/libraries.md) "Saved Page
Designs"), in the person's [own space](../../../../liveworkspace/docs/specs/003-accounts/own-space.md) (their
Personal library) or in one of their teams.

- **Save This Design** sits at the foot of Fine Tune. It asks for a name (the design's name, tuned, to start with) and
  where it goes: their own space, or a team the person is in. It saves the design as it is tuned now (colours, sliders, seed,
  Animate and Speed, rhythm, flow and the Contrast Guard), never the document's theme or content.
- **Saved** is a group of its own at the top of the picker's Designs, one tile a saved design, each drawn in this
  document's theme (a saved design keeps chosen colours only if it was saved with its own). A tile says whose it is
  (its space's name: "Ada’s Space" for the person's own, My Work for a guest, or the team's). A click applies it to whatever Applies To names (the whole tab or this page), as any
  design does: one undo step. The group shows only when there is a saved design to show.
- **Tidying.** A saved tile's menu has **Rename** and **Delete** for whoever may tidy that library (the space's
  admins, in the person's own space as in a team, as the Library's rule). Deleting a saved design changes no deck that wears it: applying
  copies it, as placing a Library item does.
- **No live link.** A deck wears a copy of the design; changing or deleting the saved one later changes nothing already
  applied.
- **Where the Library can't be reached** (a document kept only in this browser, an app without the Library, or a
  failed list), there is no Saved group and no Save This Design; nothing else changes.

| Share role  | See saved designs | Apply one | Save This Design | Rename or delete                           |
| ----------- | ----------------- | --------- | ---------------- | ------------------------------------------ |
| Editor      | yes               | yes       | yes              | as the Library allows (owner; team admins) |
| Participant | no                | no        | no               | no                                         |
| Viewer      | no                | no        | no               | no                                         |

The Page Design panel is only offered on a tab its person may edit, so a Participant and a Viewer never reach it; the
setters refuse a blocked session as for every design.

## Theme drives colour

A design's colours come from the tab's theme unless the person chose their own: the theme's accent, its second and
its third colour (a multi-colour theme's next branches, else the accent deepened, as the theme gradients take them,
[Pages](../007-editor/pages-mode.md) "Backgrounds"). So a theme change, or a Look, recolours every design at once.
On a dark page the colours are lifted, so they glow rather than sink, and lines and textures draw in light ink; on a
light page, in the theme's own colours and dark ink. The plain paper on screen in dark chrome counts as a dark page;
exported, the paper is white and counts as light. The **Type Watermark** draws in the tab's font.

## Animation

Fifteen designs can move: Soft Mesh, Aurora, Duotone Sweep, Radial Glow, Waves, Blobs, Lava Lamp, Flowing Ribbons,
Spotlight, Bokeh, Starfield, Constellations, Circuit (pulses), Scanlines and Sunburst.

- **Animate** is a switch in their fine tuning, **off by default**, with **Speed** from 25% to 300% (100% is the
  design's own pace).
- **Calm and cheap.** A design moves whole layers by transform and opacity only, so the compositor runs it with no
  repaint; loops run 8 to 60 seconds.
- **Reduced motion** (the system setting or the editor's Reduce Motion) shows the still frame.
- **Off screen, it pauses.** A page whose design is not on screen holds still until it comes back, so a long deck
  runs only the pages in view.
- **Still everywhere else.** Exports (PDF, PNG, SVG, PPTX), thumbnails and previews draw the **still frame**: every
  layer at rest, which is also the first frame the animation shows, so nothing jumps when it starts.

## Readability

Designs keep words readable in three ways.

- **Safe area.** Each design keeps the middle of the page calmer (its Safe area, a soft fall-off from the edges to
  the centre), where layouts put their words.
- **Margins.** A design whose parts are solid (Polaroids, Bauhaus) keeps them to the page's margins, hanging off its
  edges, so a layout's words never sit on them.
- **Content zones.** A page's words are its content zones: every text on the page, wherever a layout or a person put
  it. The contrast guard checks each one.
- **Contrast guard.** For every text that sits on the page with no fill of its own, the guard estimates the backdrop
  under it (the page's fill with the design's colours at the strength they show there) and checks the text's colour
  against it: 4.5 to 1 for body text, 3 to 1 for large text (WCAG 2.2 AA). A design's **solid parts** (a photo's
  frame, a tile: its plates) count at their own strength under any text whose box meets them, not at the design's
  average, so a text on a frame or a tile fails as it reads. A text that fails gets a **scrim**, a soft
  plate of the page's own colour under it, drawn with the design (on screen and in every export). The plate's colour
  is read from the page's fill as it is now, so it follows a theme change with the page (a dark slide moving to the
  new theme's night takes that night's tone); a restyle also gives the words on a filled page the theme's ink for that
  page ([Light and dark halves](light-and-dark.md#what-a-viewer-sees)), so a restyled stage deck's words read and need
  no plate at all. The guard is a
  setting of the design: **Add a scrim** (the default) or **Warn only**, which draws no scrim and says in the panel how
  many texts are hard to read.
- **Backdrop per text box.** Each text box's **Backdrop** (owner, 2026-12-12: "configurable in the text options that
  appear when I click the textbox, on or off, regardless of theme") is **Auto**, **On** or **Off**:
  - **Auto** (the default, nothing stored) follows the guard as above, so a document made before Backdrop existed
    draws exactly as it did.
  - **On** lays the same plate (the page's own colour at the scrim's strength, the same reach and corners) under the
    box whatever the theme or design: on a page with no design, on a page that opts out of the tab design, and with
    the guard on Warn only. An On box with no words draws no plate, as the guard's never does.
  - **Off** never lays one, even where the guard would.
  - A box pinned On or Off is the person's choice, not the guard's: it is never counted as hard to read. Warn only's
    line says how many texts the guard would flag but Backdrop Off leaves bare ("1 text with Backdrop Off is not
    counted."), and Add a scrim's count is the guard's own plates.
  - The choice is stored on the box, so it survives a theme or design change, a restyle, copy and paste, undo and
    redo, and draws the same on screen and in every export (each one draws the page's plates with its design, or
    alone where the page wears none; PPTX gives such a page a picture background, as it does a designed page).
  - Where it is set: the **Backdrop** button of the [Quick Style bar](../008-canvas/quick-style-panel.md) that shows
    when a text box is selected (on a phone, its row in Appearance), and the element menu's **Text** flyout. Both
    work on a multi-selection, and Auto is the way back to following the guard.

## Rhythm and continuity

- **Rhythm** (the tab design's **Bold Title and Section Pages** switch): the design shows fully on title and section
  pages and quieter on content pages (its intensity at 55% and its safe area at least 70%), so a deck reads as
  designed rather than repeated. The first page is the title page; a section page is one holding only one to three
  texts.
- **Continuity** (the tab design's **Flow Across Pages** switch, offered by the designs that can flow: Soft Mesh,
  Aurora, Duotone Sweep, Waves, Flowing Ribbons, Topographic, Blobs, Diagonal Stripes and Starfield): the design is
  drawn as one long strip across every page in the tab's order, each page showing its stretch, so a wave or a gradient
  runs on from one page into the next.

## Design sets

Retired on 2026-11-25 (owner: they repeated Tab Style's Looks, which set the theme, font, finish and background in one
click). The Page Design panel has no Design Sets; a Look is the one bundle. Nothing was stored for a set, so no tab
changes.

## Stored data

- `Tab.pageDesign?: PageDesign` and `Page.design?: PageDesign | { id: 'none' }`.
- `PageDesign = { id, colors?, intensity?, scale?, angle?, focus?, seed?, blur?, grain?, calm?, variant?, animate?,
speed?, rhythm?, flow?, guard? }`; every tuning field is absent at its default, so a stored design is small.
- **Read leniently.** A design whose id the catalogue does not hold is dropped (the page wears the tab design, or
  none); a field out of range or of the wrong type is dropped (its default stands). An older editor, which knows no
  designs, ignores the fields and draws the page without one.
- **Apply to All Tabs** copies the tab design with the rest of the style.
- `TextElement.backdrop?: 'on' | 'off'`: absent is Auto, so an older document reads as it always did, and an older
  editor, which knows no Backdrop, ignores the field and draws the guard's plates.

## Agents

- `change_pages` sets a page's override (`design` on `add` and `set`: a design, `"none"`, or `"tab"` to clear it) and
  the tab design (the `tab_design` change: a design, `null` to clear, or `"auto"`), and `create_document` takes a
  `design` for its tabs (an id, a saved design's `saved:<id>`, or `"auto"`, picked for each tab's words); `"auto"` picks a fitting design for the tab's words ([Pages for
  agents](../024-agents/pages-for-agents.md) "Page designs"). The `pages` view names each page's design.
- An agent's page preview draws a page an article's estimate adds past the tab's own ("added as the writing is laid
  out") in the tab design, resolved as the next page of the row, since the page the editor adds wears it.
- The command line (`livedocuments page set`) takes the same, as `--design` and `--tab-design`.
- A text's Backdrop is an element field like its other styles: `set` takes `backdrop` (`on`, `off`, or `null` for
  Auto), a whole element may carry it, a value off the list is refused naming the two, and the views print
  `backdrop=on` or `backdrop=off` on a pinned text (nothing on an Auto one).
- **Saved designs.** `list_templates` lists the designs saved to the caller's own space and teams (`savedDesigns`: id,
  title, and whose, the name of the space it is saved to), and `livedocuments page designs` prints them. Either one's id, as `saved:<id>`, is a design anywhere a
  design id is taken (`design`, `tab_design`, `--design`, `--tab-design`); the tool or command reads the saved design
  and sends it as a design with its tuning. An id the caller can't see is refused with the saved designs it can.
  Agents list and apply; saving, renaming and deleting stay with people in the editor.

## Share roles

- **Editor**: picks and tunes the tab design and page overrides.
- **Participant** and **Viewer**: see every design (animated ones animate), and change none: the Tab Style dialog is
  only offered on an editable tab, and the setters refuse a blocked session.
- A text box's **Backdrop** is the Editor's, like every style of the box: a Participant and a Viewer see the plate and
  are offered no Backdrop control (the Quick Style bar stands down for them, and their element menu has no Text
  flyout).

## Performance

- A design's drawing is worked out once per design, tuning, page size and theme, and shared by every page wearing
  it (a deck's fifty slides draw one), from a bounded cache.
- A page's design is one SVG string per layer, set as markup, never thousands of React elements.
- The contrast guard runs on the elements as they settle, never on every frame of a drag.
- Only animated designs on screen animate; layers move by transform and opacity alone.
- A texture's film grain is an SVG turbulence filter on a still layer only, drawn once into the cached markup, never
  on a moving layer and never per frame; the other designs draw no filters at all. Each design, the twelve added on
  2026-11-25 among them, stays inside the catalogue's CPU and node budgets.
- While a Fine Tune control is moving, only the pages on screen redraw; the rest keep their last drawing and catch up
  a moment after the control stops. A flowing design draws a strip per page, so a fifty-page deck would otherwise
  redraw fifty strips on every tick.

## Telemetry

`Tab · Changed · PageDesign` (a design picked for the tab), `PageDesignPage` (a page override), `PageDesignTuned` (a
tuning change), `PageDesignAnimated` (Animate turned on). A saved design is `Tab · Changed · PageDesignSaved` when saved and
`PageDesignSavedApplied` when applied, with nothing else (never its name, its team or its tuning); the Library's own
`Library · Created` counts the save as for any item.
A text's Backdrop set from the Quick Style bar is `Element · Changed · QuickBackdrop`, from the element menu
`Element · Changed · Backdrop`, with nothing else.

## Non-goals

- Pictures as designs (a page's picture background is its Image fill).
- A design per element, or decoration in front of content.

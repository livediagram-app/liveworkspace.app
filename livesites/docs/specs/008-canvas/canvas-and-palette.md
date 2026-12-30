> **Not in livesites's editor.** The canvas here is the surface a site's frames stand on: its pan, zoom, marquee and undo, and the Search panel, are as below. The palette, the canvas tools, the elements and their menus are gone from the editor; what this spec says of an element stays as the rule for the stored model, the api, the agents' element tools and the exports. See [Not in livesites](../002-project-scope/not-in-livesites.md).

# Canvas and palette

The live app's canvas is where users build their pages.

## Explorer

Opens as a popover from the **menu button** at the top left of the canvas ([Toolbar layout](../007-editor/toolbar-layout.md)), on a desktop and a phone alike. That button is the only way in: the Explorer never shows docked or open on its own (not when a document opens, not from a remembered state), and the status screens (deleted, couldn't load, not found) show no Explorer and no menu button at all, only their card, whose own links reach the Explorer page. Title: `EXPLORER`.

Sections, top to bottom:

- **Current Site**: the active site's row. Click to rename in place; the row's ellipsis menu surfaces Rename, Duplicate, and Delete for the current site.
- **Overview, Spaces and More**: the Explorer sidebar's three groups, built from the same rows, layout rules and keyboard model at the panel's width; rows with sites open in place, the rest go to their Explorer page ([Explorer structure](../013-workspace/explorer-structure.md#the-editors-explorer)).
- **Sign-in prompt** (`SignInPrompt`, under the Current Site card): for a guest, one quiet line, **Keep your work.** "A free account saves it across devices." with a **Sign In** action and a dismiss (X); the dismissal is remembered in this browser (`livesites:v2:signin-prompt-dismissed`). Signed in, or dismissed, it renders nothing and the panel's **Open Explorer** button takes its slot. In the sidebar groups, a guest sees the shared Explorer's **Sign In to Use Teams** card in place of New Team.

## Text alignment

Each boxed element carries an optional pair of fields controlling where its label sits inside the box:

- `textAlignX: 'left' | 'center' | 'right'`: horizontal alignment.
- `textAlignY: 'top' | 'middle' | 'bottom'`: vertical alignment.

Defaults:

- **Shape, Text:** `center` / `middle`.
- **Sticky note:** `left` / `top` (natural for multi-line notes).

Behaviour per label renderer:

| Renderer           | How alignment is applied                                                                                                            |
| ------------------ | ----------------------------------------------------------------------------------------------------------------------------------- |
| Scaling (auto-fit) | The SVG `preserveAspectRatio` is set to the matching `x{Min/Mid/Max}Y{Min/Mid/Max} meet` so the text scales into the chosen corner. |
| Fixed-size single  | CSS `align-items` + `text-align` on a flex container.                                                                               |
| Sticky multi-line  | CSS `align-items` for vertical + `text-align` on the inner block.                                                                   |

## Colours

Boxed elements carry three optional colour fields:

- `fillColor`: background fill. **Shapes and sticky notes** only.
- `strokeColor`: outline / border colour. **Shapes and sticky notes** only.
- `textColor`: label colour. **All boxed elements** (shape, text, sticky).

All stored as CSS-compatible colour strings (typically `#rrggbb`).

A **stock colour** (Ink, Grey, Blue, Red, Orange, Yellow, Green, Teal, Violet, Pink) is stored by name instead, in
`penColour` (the line) or `penTextColour` (the text), and drawn in its version for the canvas; an
own colour in `strokeColor` / `textColor` wins over a name. An element with no name field takes the colour's light-paper hex. Text with no
colour of its own is drawn in Ink.

### Default scheme, dark half

The Default colour scheme's dark half is the canvas a dark-mode reader sees on an un-themed tab: a blue-slate one
hue with the dark chrome ([Colour scheme](../004-interface-design/color-scheme.md#dark-palette-steel)). Unpainted
elements take its ink (`defaultFillColor` / `defaultStrokeColor` / `defaultTextColor` with the `dark` surface).

| Role                   | Colour    | Note                                                          |
| ---------------------- | --------- | ------------------------------------------------------------- |
| Canvas                 | `#0d121a` | `DARK_CANVAS_BACKGROUND_COLOR`                                |
| Pattern (grid, lines…) | `#1c2735` | `#2e4057` at 45 % over the canvas, stored as the opaque blend |
| Element fill           | `#141b26` | A step above the canvas                                       |
| Element stroke         | `#64748b` | slate-500: 3.95:1 on the canvas, 3.63:1 on the fill (≥ 3:1)   |
| Element text           | `#ffffff` | 17.3:1 on the fill                                            |
| Arrow stroke           | `#64748b` | Matches the shapes it connects                                |
| Arrow label            | `#94a3b8` | slate-400, 7.3:1 on the canvas; colour only, no plate         |

The pattern kinds and the single-level grid are the same in both halves; only colours differ. An arrow label with no
`textColor` of its own follows the arrow's stroke on light paper and on any arrow the user coloured; on dark paper an
uncoloured arrow's label is `#94a3b8`, a step lighter than its line so the words read before the wire. The canvas and
the SVG export share one `defaultArrowLabelColor`, so an export shows the same caption.

A tab saved with the Default scheme in dark mode stores the dark half it was saved under. Tabs saved against the
previous dark half (`#2b2b33` with a `#636373` grid) are still recognised as Default and adopt the current dark half
on load ([Retired colour schemes](../011-theme/retired-schemes.md)).

**Sticky text auto-fits.** On a multi-line label (sticky), `scale` means FILL THE NOTE: a pure binary search (`fitMultilineFontPx`, over the same wrap + measure helpers the SVG export uses) finds the px at which the wrapped text just fits its box, between 10 and 44px. Short text runs large, a long sentence shrinks, exactly like writing on real paper; past the floor the box clips as before. The display label and the inline editor call the SAME helper with the same inputs; that is what keeps double-click shift-free, and the editor re-fits live as you type.

**A note writes in its own ink**: its words (plain, formatted runs and the editor alike) take the note's `textColor`, else the note default (amber-950), so a sticky colour with light ink (Charcoal, Ink) or an imported note reads on its own paper.

**Sticky notes read as paper**: square corners (die-cut, never rounded; the canvas and the SVG export agree on `rx=0`), **no border by default** (the sheet's edge against its shadow is the border; a user-set `strokeColor` still draws one (the Border swatch stays functional) and the canvas + export agree, `stroke="none"` otherwise), and the default shadow says the note is glued along its TOP STRIP with the rest of the sheet lifting ever so slightly off the canvas. **Nothing about the note itself changes** (same flat rectangle, same fill) and **no mask or clip is involved anywhere, so no hard shadow edge can exist**: `.lvd-sticky-peel::before` (globals.css) hangs a caster behind the note whose FILL is a long vertical gradient (`#0f172a00` above ~10%, full slate-32% ink from 77%) under one small 2px blur, running 3px proud of the sides and 5px below: a whisper of shadow hugs the sides and deepens continuously toward the bottom (a continuous ramp never reads as a band or start-line, where masked fades and clipped trapezoids both did) before throwing under the bottom edge. `::after` repaints the sheet over the caster's interior (negative-z pseudos paint above their element's background), leaving only the shadow that escapes the edges, plus a pressed-glue wash at the top strip (a flat 3% band to 14%, releasing by 33%) and a 1px definition halo (`0 0 1px`) so the sheet's edge reads against any backdrop; the halo lives on the pseudo because an inline wrapper box-shadow would override the Tailwind selection ring. The recipe was hand-tuned on a live canvas in a 25-variant bake-off against Miro's renderer output. **The blur is drawn, not run**: the caster is a ramp down its height times a box across it, so its blur is the product of the two blurs, and `../packages/workbench/src/lib/sticky-peel-image.ts` computes that picture once per page from the recipe (screenshots of the old and new peel differ by at most 6 of 255 levels in Chrome and Safari, light and dark) and the canvas root hands it to `::before` as a stretched border-image (`--lvd-sticky-peel`, a short blob URL); the sides stretch to the note's height, keeping the ramp's proportions. A live `filter: blur()` was run again by Safari for every note on screen on every frame of a pan or zoom ([Canvas performance](canvas-performance.md) "A pan or zoom repaints no filter"). **On a dark canvas the peel deepens**: the slate ink is tuned against light paper and all but disappears on a dark wall, so the canvas surface flags itself (`data-dark-canvas`, see `isDarkCanvas`) and a stronger, slightly longer black throw takes over: same construction, no mask, no hard edge. A user-set element shadow ([Element shadows](element-shadows.md)) replaces the peel outright (the class is dropped with it): an explicit choice wins.

Defaults follow the design system per type:

| Type   | Fill        | Stroke      | Text          |
| ------ | ----------- | ----------- | ------------- |
| Shape  | `brand-50`  | `brand-500` | `brand-800`   |
| Sticky | `amber-100` | `amber-200` | amber-950-ish |
| Text   | transparent | transparent | `slate-800`   |
| Arrow  | n/a         | n/a         | n/a           |

## Aspect ratio lock

Each boxed element can have its **aspect ratio locked**. Stored as `aspectLocked?: boolean` (defaults to `false`).

- The leading side follows the pointer; the other is derived from the source ratio.

### Undo / Redo

History is kept to a maximum of **500 steps** in each direction (`HISTORY_LIMIT`), on desktop and mobile alike. Older states are dropped. Snapshots share every unchanged tab and element, so a step costs about one pointer per element of the changed tab: 500 steps on a 2,000-element tab hold roughly 8 MB, light enough for a phone.

Not in history: selection, panel positions, and a tab's custom colours ([Colour picker](../004-interface-design/colour-picker.md#custom-colours)): undo and redo restore an earlier board with the custom colours kept as they are now.

**An undo or redo ends the step in progress.** Changes that share one step because they come in a run (a nudge, a slider, a colour sweep: within 500 ms of each other, `useBurstCheckpoint`) stop sharing it once the person undoes or redoes: the next change is a new step, however soon it comes, so the next undo takes back that change and nothing older.

**A locked tab pauses undo and redo.** While the active tab is locked, undo and redo are unavailable from every route: the toolbar buttons are greyed, Cmd/Ctrl+Z, Cmd/Ctrl+Shift+Z and Ctrl+Y do nothing, and the command palette drops Undo and Redo. Otherwise an undo straight after locking would unlock the tab, or roll it back past the lock. The gate is applied once, where `useEditorState` hands `canUndo` / `canRedo` to every consumer.

**Collaboration + history.** A remote peer's `tab` / `site-meta` op, and what a [resync](../012-collaboration/resync-without-reload.md) brings, is applied through `applyRemoteOp`, which keeps the local undo/redo stacks intact (peers autosave ~every 600ms, so the old history-clearing `reset` wiped undo continuously during a shared session). The retained past states take the change too, as each is restored, so Undo takes back only the person's own edits and never a collaborator's ([Realtime conflict resolution](../012-collaboration/realtime-conflict-resolution.md)). Genuine context switches (mount hydration, opening another site, loading a tab) still use `reset`, which clears history.

### Icons

**Catalogue loading (async).** Both icon catalogues are pure data (~60 kB source: the line-art glyph geometry in `../packages/icons/src/icon-catalog-1.ts`, `-2.ts` and `-3.ts`, the Technology colour + markup in `../packages/icons/src/tech-icon-catalog.ts` (the `@liveworkspace/icons` package, shared with the Workers' headless renders) that most first paints never need, so they load as **one async chunk** via `../packages/workbench/src/lib/icon-registry.ts` instead of riding the editor's first-load JS. The editor page prefetches the chunk on mount (overlapping the site fetch), and every surface that renders catalogue data (`IconGlyph`/`IconPrims`, `TechIconArt`, the Icons palette category, the global search's "Add to canvas" items) subscribes through the `useIconCatalogs` hook (`useSyncExternalStore`) and re-renders once when the data lands. Until then the UI **degrades gracefully, never blanks**: a line-art icon renders the framed question-mark `PLACEHOLDER_ICON`, a Technology icon renders a muted skeleton tile in the mark's silhouette, the picker shows a brief "Loading icons…" note instead of a false "no matches", and search results are palette tiles only. The synchronous API surfaces (`../packages/workbench/src/lib/icons.ts`, `../packages/workbench/src/lib/tech-icons.ts`: MIME constants, types, `ICON_CATEGORIES`, `isTechIconId` and its first-load `TECH_ICON_IDS` id set) stay in the main bundle so drag/drop, render dispatch, and telemetry answer exactly from the first frame; a parity test pins `TECH_ICON_IDS` to the data catalogue. A failed chunk fetch logs, keeps the placeholders, and retries on the next consumer mount.

**Icons inside shapes.** An `iconId` is also meaningful on a NON-`icon` shape (rectangle, circle, …): it renders an inline icon beside that shape's text label, tinted by the shape's stroke colour.

## Animated elements

Elements can carry an **animation** to convey flow, signal status, reveal content, or draw the room's eye while the canvas is shown to others. Each kind of element takes the **animation set** that suits it (Shape, Text, Sticky, Drawing, Media, Table), and the element context menu shows one category per set present; those sets, their catalogues, the menu rules and the quality bar are owned by [Element animations](../028-animation/element-animations.md). This section keeps the arrow flow and icon glyph sets and the mechanics they share. Every animation is **pure CSS** (keyframes in `canvas-motion.css` and the `motion-*.css` sheets): **deterministic** (nothing broadcast; collaborators see the same loop), **reduced-motion-safe** (each sheet's `@media (prefers-reduced-motion: reduce)` block disables its animations, showing the rest frame), and they **freeze to a static frame on PNG / SVG export**. Animation fields are cosmetic, so the **format painter copies them**.

- **Element animation sets** (`animation?: ElementAnimation` on every boxed type, `textAnimation?: TextAnimation` on every element that carries words): see [Element animations](../028-animation/element-animations.md) for the Shape, Text, Sticky, Drawing, Media and Table catalogues, how each renders, and the values kept from before the sets split.
- **Flowing arrows** (`flow?: ArrowFlow`: `'dashes' | 'dots' | 'beads' | 'pulse' | 'grow' | 'glow' | 'heartbeat' | 'breathe' | 'shimmer' | 'signal' | 'draw' | 'comet' | 'rainbow' | 'strobe' | 'wind'`). **Dashes** marches a fixed dash pattern along the path (animated `stroke-dashoffset`, overriding the static stroke style); **Dots** sends a dot travelling the path (CSS `offset-path` following the arrow's `d`); **Beads** marches a row of round dots (a dotted dasharray marched the same way); **Pulse** breathes the line's opacity; **Grow** breathes its thickness (relative to the user's stroke width via `--lvd-flow-w`); **Glow** pulses a soft halo (a `drop-shadow` tinted by `--lvd-flow-color`); **Draw** repeatedly draws the line on from start to end (a `pathLength="1"`-normalised `stroke-dashoffset` reveal); **Comet** sends a glowing dot with a fading trailing tail along the path (a small fleet of staggered `offset-path` dots, like Dots with a tail); **Rainbow** cycles the stroke colour through the spectrum (a `stroke` keyframe, so it reads on any base colour); **Strobe** blinks the whole line hard on/off (stepped `stroke-opacity`, vs Pulse's smooth breathe); **Wind** marches fast, sparse long dashes like motion / speed lines; **Heartbeat** double-pumps the thickness in a lub-dub rhythm (via `--lvd-flow-w`, vs Grow's smooth breathe); **Breathe** is a slow gentle width + opacity swell; **Shimmer** an occasional quick glint of brightness + a tinted halo (`--lvd-flow-color`); **Signal** sends one discrete packet (a single long dash, pattern `14 66` on an 80-unit period) travelling the path. All show / emphasise flow direction in data / process diagrams.
- **Speed** (`animationSpeed?` / `flowSpeed?: AnimationSpeed`: `'slowest' | 'slow' | 'normal' | 'fast'`, default **slow**: animations should whisper, not shout, so a fresh animation starts gentle and the user opts _up_ into normal / fast; the shared fallback lives in `DEFAULT_ANIMATION_SPEED` so renderers can't drift). A **duration multiplier** (`ANIMATION_SPEED_FACTOR`: slowest 4×, slow 2×, normal 1×, fast 0.5×) fed to CSS via `--lvd-anim-speed` / `--lvd-flow-speed`, which each keyframe class multiplies into its own tuned base duration with `calc()`, so every animation keeps its character and speed just scales it.
- **Animated icons**: **any** `icon` shape can loop a glyph animation chosen from the icon context menu, stored on the element as `iconAnimation` (`IconAnimation` in `packages/design`: `'spin' | 'beat' | 'pulse' | 'glow' | 'ping' | 'breathe' | 'shimmer' | 'bounce' | 'wiggle' | 'flash' | 'tada' | 'flip' | 'jump' | 'swing' | 'float'`, None = unset). The icon context menu swaps the boxed-element **Animation** tiles for `IconAnimationTiles` (this glyph-motion set), since a spinning gear / beating heart wants glyph-level motion rather than the wrapper ring / glow a shape uses. **Spin** rotates, **Beat** is the heart double-pump (scale), **Pulse** breathes opacity, **Bounce** bobs, **Wiggle** tilts, **Flash** blinks, **Tada** is a celebratory scale + rotate, **Flip** is a coin flip (`rotateY`), **Jump** a squash-and-stretch hop, **Swing** a pendulum from the top, **Float** a slow circular drift; the emphasis set: **Glow** breathes a soft halo hugging the glyph's silhouette (`drop-shadow` in `currentColor`), **Ping** emits an expanding fading ring, **Breathe** is a slow gentle swell (calmer than Beat), **Shimmer** an occasional quick brightness glint. `iconAnimationClass` (`../packages/workbench/src/lib/icons.ts`) maps the value to a `lvd-icon-*` class which `IconGlyph` / `IconPrims` (and `TechIconGlyph` for brand marks) wrap the glyph in. Catalogue glyphs are **static by default**, with one exception: the four in the picker's **Animated** category arrive carrying the motion they were drawn for (`DEFAULT_ICON_ANIMATION` in `../packages/model-core/src/animation.ts`: spinner and gear spin, heartbeat beats, signal pings). The earlier behaviour was always-on and id-keyed with no way to change or stop it; the one before this was neither, which left a category called Animated whose icons sat still unless you went and found the menu. The default is a starting value on the element like any other, so the menu changes or clears it. A test holds that every icon in the Animated category has one and no other icon does. The glyph prims double as the still frame, so they read fine frozen on export / reduced-motion. Once a motion is picked, `IconAnimationTiles` shows the same **Speed** row (Slowest / Slow / Normal / Fast) the boxed-element Animation + arrow Flow controls use; the choice stores as `iconAnimationSpeed` and feeds the `lvd-icon-*` keyframes a `--lvd-icon-anim-speed` duration multiplier (the shared `ANIMATION_SPEED_FACTOR`).

## Arrows

Arrows are a second element kind. They link two points on the canvas.

### Endpoints

Each arrow has a **from** and a **to** endpoint. An endpoint is either:

- **Free**: an `(x, y)` position on the canvas.
- **Pinned**: attached to an **anchor** of a shape. A pinned endpoint follows its shape as the shape moves/resizes.

A pinned endpoint sits on one of the anchors its shape offers (sixteen on a box: corners, edge midpoints and the quarter points between them; fewer on some shapes). The anchor vocabulary, anchor geometry, the converging-fan rendering and the auto-rebind that changes anchors as elements move are specified in [Arrow anchors and auto-rebind](arrow-anchors.md).

### Cascading delete

When a boxed element is deleted, **any arrow whose endpoint is pinned to it is also deleted** in the same operation (counts as one undo step). Stale arrows pointing to a removed element would have nothing to anchor to; cascading delete keeps the canvas clean and the data model consistent.

Arrows with one pinned endpoint and one free endpoint are deleted in the same way: if the pinned side's element goes, the whole arrow goes. Arrows with both endpoints free are unaffected by other deletions.

The cascade runs to the end: an arrow hung off a deleted arrow ([Arrow-to-arrow](arrow-to-arrow.md)) goes too, so deleting a box takes its connector and every arrow hung off that connector.

### Data model

Lives in `packages/design`:

```ts
// The sixteen anchors: see arrow-anchors.md.
type Anchor =
  | 'n'
  | 'nne'
  | 'ne'
  | 'ene'
  | 'e'
  | 'ese'
  | 'se'
  | 'sse'
  | 's'
  | 'ssw'
  | 'sw'
  | 'wsw'
  | 'w'
  | 'wnw'
  | 'nw'
  | 'nnw';

type Endpoint =
  { kind: 'free'; x: number; y: number } | { kind: 'pinned'; elementId: ElementId; anchor: Anchor };

type ArrowElement = {
  id: ElementId;
  type: 'arrow';
  from: Endpoint;
  to: Endpoint;
  locked?: boolean;
  // Visual overrides. `strokeWidth` controls the line thickness, snapped
  // to one of the four ArrowThickness presets (1 / 2 / 4 / 7 px) for
  // the UI but stored as a raw number so legacy values survive.
  // `arrowheadSize` is independent so users can pair a thin line with
  // a chunky head (or vice versa).
  strokeWidth?: number;
  arrowheadSize?: 'small' | 'medium' | 'large' | 'extra-large';
  // Head SHAPE preset, independent of size + ends. Defaults to the
  // filled triangle; hollow / open / dot / diamond variants exist for
  // UML + architecture notation (inheritance, dependency, aggregation,
  // composition).
  arrowheadShape?:
    | 'triangle'
    | 'triangle-hollow'
    | 'line'
    | 'circle'
    | 'circle-hollow'
    | 'diamond'
    | 'diamond-hollow'
    | 'one'
    | 'zero-or-one'
    | 'many'
    | 'zero-or-many'
    | 'one-or-many';
  // The start's head when it differs from the end's (an ER relationship's two cardinalities). Absent = the same.
  arrowheadStartShape?: ArrowheadShape;
  // Path geometry. 'straight' is a single line; 'curved' renders a
  // quadratic bezier whose DEFAULT control point depends on the ends:
  // a PINNED end gets the elbow-corner control: the endpoints'
  // bounding-box corner that strikes the pinned face straight-on (the
  // head's face wins), so a fan from a hub's bottom hugs the hub's
  // edge, drops vertically into each child's top, keeps an aligned
  // pair straight, and can never balloon past its endpoints; free
  // ends keep the ¼-chord perpendicular bow on a screen-consistent
  // side (up; right for vertical chords) so mirrored chords match.
  // 'angled' draws an axis-aligned L-connector with a single
  // right-angle bend. Pinned-endpoint anchors decide which leg of
  // the elbow runs first so the line leaves the element along its
  // anchor direction.
  arrowStyle?: 'straight' | 'curved' | 'angled';
  // Optional user-dragged overrides for the middle control point.
  // `curveOffset` is consulted only when arrowStyle === 'curved',
  // `elbowOffset` only when arrowStyle === 'angled'. Both are
  // stored as deltas from the auto-position (chord midpoint for
  // the curve control point, auto-elbow corner for the angled
  // bend) so the user's chosen shape survives endpoint moves: the
  // auto-position shifts with the endpoints, the delta stays the
  // same. Setting either back to undefined "resets" the arrow to
  // its default shape. See `arrowPathD` + `angledElbow` in
  // packages/design for the geometry.
  curveOffset?: { dx: number; dy: number };
  elbowOffset?: { dx: number; dy: number };
  // Optional label rendered next to the arrow's geometric midpoint.
  // Double-click on the arrow body opens an inline editor for this
  // field. The renderer picks one of four cardinal slots (right →
  // below → left → above of midpoint) so the label dodges nearby
  // boxed elements; falls back to "right" if every slot collides.
  label?: string;
};

type Element = ShapeElement | ArrowElement;
```

### Out of scope (next iterations)

- Multi-point / waypoint paths (just two endpoints for now).
- Multi-point / waypoint paths on angled arrows (one bend only for now).
- Anchors at element centres or at free positions along an edge.

## Shape primitives

Twenty general-purpose and device shape kinds are covered here, all rendered as absolutely positioned elements on the canvas. `ShapeKind` itself is larger because every later family of element reused the shape type rather than inventing its own: the web components (`banner`, `callout` (read-only, migrated to `card`), `stat-row`, `process`, `site-header`, [Web components are elements; groups are gone](../009-elements/web-components-and-no-groups.md)), the self-drawing data shapes (`progress-bar`, `progress-ring`, `timeline-rail`, `rating`, the three charts, `code-block`, `checklist`, `legend`), the [Sankey diagram](../009-elements/sankey.md) (`sankey`), the [Card](../009-elements/card.md) (`card`), the [Badge](../009-elements/badge.md) and [Step number](../009-elements/step-number.md) (`badge`, `step`), the [Pointer note](../009-elements/pointer-note.md) (`pointer-note`), the [Stack](../009-elements/stack.md) (`stack`), the [concept graphics](../009-elements/concept-graphics.md) (`layer-stack`, `pyramid`, `cycle`, `hub`, `onion`, `chevrons`), the retired [Tab window](../009-elements/tab-window.md) (`tab-window`, stored ones only), the [component instance](../009-elements/components.md) (`instance`) and `icon` / `sticker`. Each of those has its own spec; this section is the general-purpose set. The table below covers the seven general-purpose primitives the spec originally shipped with; the rest (general shapes (`stadium`, `cloud`, `triangle`, `trapezoid`, `star`, `speech-bubble`), the `frame` container, and seven UI device frames (`browser`, `monitor`, `laptop`, `phone`, `tablet`, `foldable`, `smartwatch`)) are documented under **Devices tab** in the Palette section above. The canonical list is `ShapeKind` in `@livesites/design` (declared in `src/shape-kind.ts`).

| Kind            | Rendering                                                                                                                                                                                                                          | Aspect lock |
| --------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------- |
| `square`        | Rectangle with slight rounded corners (CSS border + background on the wrapper).                                                                                                                                                    | Free        |
| `circle`        | Square frame with `border-radius: 50%`.                                                                                                                                                                                            | Forced 1:1  |
| `diamond`       | Wrapper carries no visible style; inner `<svg viewBox="0 0 100 100" preserveAspectRatio="none">` draws a four-point polygon, inset by half the stroke so its tips stay inside the box like a square's CSS border (`strokeInside`). | Forced 1:1  |
| `cylinder`      | SVG overlay drawing a rectangle body with a curved bottom (`A 50,12` arc) and a top ellipse (`rx=50 ry=12`). Database / storage.                                                                                                   | Free        |
| `parallelogram` | SVG overlay drawing `polygon points="20,0 100,0 80,100 0,100"`. Input / output in flowcharts.                                                                                                                                      | Free        |
| `hexagon`       | SVG overlay drawing `polygon points="25,0 75,0 100,50 75,100 25,100 0,50"` (flat-top). Preparation / labelled milestone.                                                                                                           | Free        |
| `document`      | SVG overlay drawing a rectangle with a wavy bottom edge (two cubic curves). Output document in flowcharts.                                                                                                                         | Free        |

A cylinder's label sits on the front of its body, from under the lid (27% down the box) to over the base (97%), so more lines grow down the body, never up over the lid: on the canvas, while editing and in every export (`labelBodyInset`). A parallelogram's label keeps a tenth of the box in from each side and a trapezoid's 12%, where their slanted sides cross the middle, so a long label wraps inside the outline instead of running over its slants.

Styling: a `brand-500` outline over a faint `brand-50` fill, with a subtle drop shadow. Same colours for every kind; only the geometry differs. Fill / stroke colours can be overridden per element via the element's right-click context menu (Colours category).

Square and circle render purely via CSS (`border-radius` + `background-color` on the wrapper `div`). Every other kind renders its geometry through an **inner SVG overlay** with `viewBox="0 0 100 100"` and `preserveAspectRatio="none"`, so it stretches with the element's box. A silhouette whose outline touches the box edge (diamond, parallelogram, hexagon, design, cylinder, cloud) is marked `strokeInside` in the shared geometry table: its svg is inset by half the stroke, so the outline stays inside the box like a square's CSS border. The wrapper carries no border or background for those, only the selection ring. Resize handles attach to the wrapper's bounding box, not to the geometry. Arrow anchors on an outlined kind are projected onto its drawn outline ([Arrow anchors and auto-rebind](arrow-anchors.md)).

## Data model

Shapes are **elements** on a tab, per [Design structure](../006-site/site-structure.md). The element type lives in `packages/design` and is consumed by the canvas and (later) the store and API code:

```ts
type ShapeKind =
  | 'square'
  | 'circle'
  | 'diamond'
  | 'cylinder'
  | 'parallelogram'
  | 'hexagon'
  | 'document'
  | 'stadium'
  | 'cloud'
  // UI device frames (wireframing). See docs/specs/008-canvas/canvas-and-palette.md "Devices" accordion.
  | 'browser'
  | 'monitor'
  | 'laptop'
  | 'phone'
  | 'tablet'
  // Curated single-colour glyph; the chosen glyph is carried by
  // `iconId`. See docs/specs/008-canvas/canvas-and-palette.md "Icons" accordion.
  | 'icon';

type Element = {
  id: ElementId;
  type: 'shape'; // discriminator: future 'edge', 'group', etc.
  shape: ShapeKind;
  // Catalogue key when shape === 'icon' (e.g. 'server'); ignored
  // otherwise. A plain string, not a closed enum, so the icon set
  // grows without a model migration (../packages/workbench/src/lib/icons.ts).
  iconId?: string;
  x: number;
  y: number;
  width: number;
  height: number;
};
```

## The canvas never scrolls

The canvas box (`<main>` in `Canvas.tsx`) is `overflow: clip`, not `overflow: hidden`. It clips
the same, but cannot scroll: a hidden box still scrolled when the browser revealed something
focused past its edge (a label editor on a box at the bottom of the view) or a `scrollIntoView`
reached it, and everything positioned in it (the bottom-right cluster, the Map, the corner
panels) rode up the screen by that much and stayed there, edit after edit. Panning and zooming
move the canvas's own transform, never a scroll. Pinned by the editor's unit tests (the fork's `chrome-drift` e2e spec is gone).

## Templates

A template is picked where the work begins: on an empty tab's start ([Start Building](../007-editor/start-diagramming.md)) or from a link to `/new?template=<kind>` ([New site route](../007-editor/new-site-route.md)). There is no template picker over the editor and no theme step: a new site starts on the **Default** theme (the `brand` id, whose light and dark halves the viewer's appearance chooses between, [Live app](../007-editor/live-app.md)), a new tab on its source tab's theme, and the Theme and canvas controls change it later ([Canvas and theme dialog](../011-theme/canvas-and-theme-dialog.md)).

The catalogue (`packages/templates/src/templates.ts`, pinned by `template-catalogue.test.ts`) holds Pages templates only: the blanks (a wireframe per device) and ready-made sites of pages, whose pages and layouts [Pages mode](../007-editor/pages-mode.md) owns.

### Templates on pages

Every template opens on pages of its own. `templateCanvasOverrides(kind)` ships the tab's `pages` (ids `page-1`, `page-2`, ..., each already of its kind so the first-page kind choice is not offered, each named); `buildTemplate(kind)` builds the elements in page coordinates on exactly those pages, ignoring the centre it is given, with the page layouts' kit at page scale. The pages are declared once per template (`packages/templates/src/template-pages.ts`), so every application path lands the pages and the elements together:

| Template       | Pages                                                                                                                                                                |
| -------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Site templates | One wireframe page per route of the site, at its device's size, each laid out from a wireframe layout, linked ([Wireframe pages](../007-editor/wireframe-pages.md)). |

### Text sized to its words

A template's titles, subtitles, captions, hints and labels are **as wide as their words**, never laid at the
content's width with empty space beside the words (Work Tracker 1373): Zoom to Fit, the minimap and the selection
outline then frame the content, not a box far wider than it. Each keeps its alignment where it was: a left-aligned
text keeps its left edge, a centred one its centre (and so the point it turns about), a right-aligned one its right
edge. Text that wraps keeps its width, which is no wider than the content it heads.

- `buildTemplate` runs its output through `fitTextWidths` (`@liveworkspace/element-model/text-fit`, one copy for
  every product), the last step, so every path that makes a template (the editor, the api, the MCP worker) lands the
  same boxes.
- The width is an estimate, with no DOM to measure: the wider of Inter's advances (`textAdvanceEm`, bold widened)
  and the flat share a headless render wraps by, plus a tenth, 8 px and the box's padding both sides, so the words
  sit on one line on the canvas, in an export and in an agent's preview.
- A text it cannot estimate keeps its box: rich text, arched text, a box with a fill or a border, a face other than
  the default, Inter or Caveat, a box that already hugs its text (`sizing`), and a turned text that is not centred.
- **Typed words, too.** When a person commits longer words into a fixed text whose words sat on one line, the box
  re-hugs them on one line, up to 1,200 px, kept where its words sit (its left edge, centre or right edge), in
  every editor's `useSelectionEditing` through the shared `growTextToLabel`, as an agent's edit does (EO22a). Text
  that already wrapped keeps its width, and so does a text whose wider box would run into an element it was clear
  of or out of one it sat inside (`keepsToRoom`, Work Tracker 1768): a text in a column beside others wraps in it.
- A test holds every template to it (`template-text-widths.test.ts`): every text box is already fitted, and a
  wrapping one is no wider than the rest of the template.

### Template categories

livesites's categories are its own: they need not match the other products'. They are grouped by **what the
site is for** (the use case), never by device or page kind, so a phone, a laptop and a browser flow for the same
job sit together. Every template but the blanks has one primary category and may be cross-listed where people
would genuinely look for it too (`packages/templates/src/template-categories.ts` holds both; a template does not compile until it
has a home). Every picker shows them alphabetically by label.

| Category      | Holds                      | Also lists       |
| ------------- | -------------------------- | ---------------- |
| Blogs         | Blog                       | Portfolios       |
| Business      | Company Site, Online Store |                  |
| Events        | Event Site                 | Landing Pages    |
| Landing Pages | Product Site, Launch Site  | Business, Events |
| Portfolios    | Portfolio                  | Business         |

They are the Community's five categories for livesites.app, word for word.

The blanks (Blank Tab and the blank wireframes) are in no category: they lead Popular, the
landing gallery's Blank Slate and the template start's Blank Pages group. A new template joins the category of the
job it does; a category is added when a job has no home, rather than stretching one that reads wrong.

## Keyboard shortcuts

The editor's global shortcuts are bound centrally in `useEditorKeyboardShortcuts` (wired from `useEditorState`) and catalogued for the user in Settings' **Keyboard** category (`settings-catalogue.ts`). It also carries a per-device on/off toggle (`useShortcutsEnabled`, localStorage) so a screen-reader user can hand every key back to the system. `⌘` = Cmd on macOS, Ctrl on Windows / Linux.

**Edit** (with `⌘`):

| Combo            | Action |
| ---------------- | ------ |
| `⌘Z`             | Undo   |
| `⌘⇧Z` / `Ctrl Y` | Redo   |

**Undo and redo pass a control.** With focus on a control that types no text (a checkbox, a radio, a slider, a colour well or a select, as a click in a panel leaves it), `⌘Z`, `⌘⇧Z` and `Ctrl Y` are still the editor's: those controls have no undo of their own, and the chord used to do nothing there (`handsHistoryChordsOn` in `../packages/workbench/src/lib/typing-target.ts`). A text field, a text area or a contentEditable keeps its own text undo, and every other key (Delete, the arrows, Space, letters) stays with the focused control.

**View / zoom** (allowed for view-role, since none of these mutate):

| Combo       | Action                                                                                       |
| ----------- | -------------------------------------------------------------------------------------------- |
| `⌘=` / `⌘+` | Zoom in                                                                                      |
| `⌘-`        | Zoom out                                                                                     |
| `⌘0`        | Reset zoom to 100%                                                                           |
| `⇧1`        | Zoom to fit (detected via `code === 'Digit1'` so it survives the `⇧`-shifts-the-key problem) |
| `⌘.`        | Open the global search panel (`.`, not `T`, because browsers reserve `⌘T` for a new tab)     |

- **Space-drag** pans the canvas.

## Search panel

A global search modal (`apps/live/components/panels/SearchPanel.tsx`; matching logic in `apps/live/lib/search.ts`, unit-tested in `search.test.ts`: this app's binding, with its own nouns, of the search every editor shares, `../packages/workbench/src/lib/editor-search/build-search-results.ts`). The sections that carry search words (Actions, Add to Canvas, Settings, Help) match when **every word typed** is found, case ignored, across the name and its search words, as a template search does: "export png" finds Export…, named Export with png among its words. The name groups (the app's own files, Shared with You, My Work, Teams and Tabs) match every word too, in any order, as the index's Every App group does: "road map" finds "Map of the road" (a team's file or folder by its name and its team's together). Without that, a file of this app found by its words apart was in neither its own group nor Every App, which leaves out this app's files. Opened from the Search button in the bottom bar's shared control cluster (`ChromeControls`): the TabBar footer in the editor and the bottom bar on `/explorer`, or with Cmd/Ctrl+K or Cmd/Ctrl+. on both ([Command palette](../007-editor/command-palette.md)). Case-insensitive substring matching; the empty query lists everything (browse-first, narrow by typing). Esc and outside-click close (the close button shows the Esc key cap, a plain × on a touch screen); arrows + Enter drive keyboard selection. It is a modal dialog named Search that keeps Tab inside it and hands focus back to the Search button on close; its field is a combobox over a listbox of results grouped by section, the highlighted result its active option, so a screen reader follows the arrows, and a polite live region says how many results there are.

Result sections, in order, each capped (8 per section, 12 for elements, 10 for Add to canvas and Actions, 6 for Settings and Help):

1. **Sites**: the owner's design names. Picking one opens it.
2. **Shared with you**: sites shared with the current owner, matched by name. Rows carry their still-live share code; picking one opens the visitor URL (`/site/<id>?s=<code>`), the only path a non-owner can open the site on.
3. **My Work**: personal folder names only. Picking one opens that folder on the Explorer page (`/explorer/folder?id=<id>`): in place on `/explorer`, and by navigating there from the editor.
4. **Teams**: everything team-scoped in one group, each kind capped separately so none crowds the others: teams the signed-in user belongs to ([Teams](../013-workspace/teams.md)), matched by name; then **team-library folders** and **team-library sites** ([Team shared sites](../013-workspace/team-shared-sites.md)), shown with an "in `<team>`" suffix and matched by path or name, or by team name. Picking a team lands on `/explorer/team?id=<id>`; picking a team folder deep-links to `/explorer/team?id=<team>&folder=<id>` (the team page reads the param at mount). Team folders are swept lazily, one library fetch per team, the first time search opens (`useTeamFoldersForSearch`). Guests have none; the editor fetches the team list lazily the first time search opens so non-searching sessions never pay the request.
5. **Tabs**: the open site's tab names (editor only; `/explorer` has no active design).
6. **Elements**: the open site's element text (editor only). Matches element labels; **tables match by cell text** (tables have no single label), surfacing the matching cell as the row label. Blank-labelled elements are unmatchable. Opening the panel triggers a **load-all-tabs prefetch**: per-tab lazy loading ([Per-tab storage](../006-site/per-tab-storage.md)) means unvisited tabs are empty placeholders locally, so search pulls every remaining tab's content in one parallel best-effort sweep; without it, element search silently misses tabs the user hasn't opened this session.
7. **Actions**: synthetic, do-something results rather than navigation: a contextual **command palette** for keyboard-first use (editor only, non-empty query). The matcher (name + keywords, capped) lives in `lib/search.ts` as a generic `command` result kind; the editor supplies the applicable command list and a dispatcher via `useEditorCommands` (catalogue + applicability logic in `lib/editor-commands.ts`, unit-tested in `editor-commands.test.ts`). The group ranks **below** the navigation + element groups so picking an existing tab / element by name keeps the default Enter; commands are reached by typing their verb (e.g. "share", "rename"). Each command reuses the exact same handler (and telemetry) as its menu/toolbar entry point, so behaviour can't drift. Commands never surface on an empty query (no catalogue dump); view-only (`view`-role) sessions keep only the view-safe subset (zen / fit / export / Collaborators, plus the tools that only change how you look at the canvas), mirroring the palette's read-only gate.

8. **Settings**: rows from the settings catalogue (`lib/settings-search-items.ts`), matched on title and keywords (non-empty query only). Picking one opens the Settings dialog on that row. Both the editor and `/explorer` offer it.
9. **Help**: help-centre articles (`lib/help-search.ts`), matched on title and keywords (non-empty query only), listed last so navigation and edit results keep the default Enter. Both the editor and `/explorer` offer it.

**Every App** (Work Tracker #63). Typing also asks liveworkspace's index (`GET /api/index/items?view=search&q=…`,
every app, up to 24, once the typing pauses for 200 ms, the request before cancelled) for everything the person can
open: their own work, their teams' and what a live share link reaches, exactly as the index decides, never more. The
results this panel already lists from its own lists (sites of this app's, shared and team ones) are left out, and up
to 8 of the rest form an **Every App** group after Teams, in the index's order. Each row wears its app's logo in the
app's colour (`AppMark`) and ends in the app's name in that colour (its deep shade on light, its accent on dark), so a
plan, a canvas, a document and a site read apart at a glance. Picking one of this app's opens it here (with its
share code when a link is how the person reaches it); picking another app's opens it in that app, at its own address.
A failed or offline index read shows no group and no error: the panel's own groups still work. The hook and the
helpers are shared (`@liveworkspace/explorer/item-search`: `useItemSearch`, `everyAppResults`, `AppMark`,
`appLabel`), so the four editors' panels behave alike.

Out of scope (deliberate): element text in **other** sites (issue #13: needs a server-side index), comments, notes, element links, and participant names.

## Comments

Every boxed element can carry a **comment thread**. Stored as `commentThread?: { comments: Comment[]; resolved: boolean }` on the element. Each `Comment` carries the text, `createdAt` ms timestamp, and a denormalised copy of the author's `name` + `color` taken from the current participant ([Auth + guest access](../014-identity/auth-and-guest-access.md#identity-display-name)). Author is recorded at write-time so renaming yourself later doesn't rewrite historical comments.

### Opening the thread

What you type and don't post is kept: a thread left before Comment is pressed (a press outside, Escape, another
thread opened) has your words back in its field when it is next opened, until the page is closed or reloaded.

The popover is portal-rendered (it escapes the canvas transform), anchored to the right edge of the element, and flips to the left edge if it would overflow the viewport. Its top lines up with the element's, moved up as far as it takes to keep the whole popover (the reply box at its foot included) on screen when the element sits low in the view. It closes on outside click and on Escape.

### Inside the popover

- Header: "Comments (n)" + a **Resolve / Resolved** toggle + close button. The popover is wide enough for the whole
  row in its widest state (Send to Plan, **Resolved** with **Reopen**, close), and should it still run short the title
  truncates first, so close is never cut off at the popover's edge.
- Focus stays in the popover when the control that had it goes (**Resolve**, **Reopen**, a deleted comment's own
  button): the popover itself takes it, so the next Backspace never reaches the element behind.
- Scrolling list of comments (oldest first). Each row shows the author's circular initial badge (in their colour), their name, a relative timestamp ("3m ago"), and the text. Hovering a row reveals a delete button (disabled when the thread is resolved).
- Under each comment's text, its **reactions** (👍 👎 😄 🎉 ❤️ 👀): a chip per emoji with its count, yours highlighted, toggled by a press, with an **Add Reaction** button in the row's actions that opens the six in place ([Comment Reactions](../012-collaboration/comment-reactions.md)).
- Reply box at the bottom with a textarea + Comment button. **Cmd/Ctrl + Enter** submits.

### Resolve semantics

`resolved: true` is sticky: the comments are kept, the badge is hidden, and the reply box is hidden. The user can **Resolve** anytime there's at least one comment, and **Unresolve** to bring it back. Posting a new comment on a resolved thread auto-unresolves it.

### Persistence and undo

Comment mutations bypass the [undo/redo history](#undo--redo) (so typing a comment then Ctrl+Z doesn't unexpectedly wipe it). They update the present tab list directly via the history hook's `tick` setter. Deleting the last comment removes the `commentThread` field entirely so the element type stays slim.

A session that may comment but not edit (a Participant) has no autosave, so its comment changes go through the comment
endpoints. A change the server refuses goes back on screen (`useEditorComments`): a refused resolve or reopen puts the
thread back, a refused comment is taken off again with `[comments] comment not saved`, its words
back in the thread's field to send again ("Couldn’t post your comment. It’s back in the box to send again."), and a refused delete puts the
comment back in its place (ahead of the one that followed it, the thread as resolved as it was) with
`[comments] comment delete not saved`, so nothing reads as posted, or as gone, that nobody else sees that way. Each
change names the tab active when it was made, so an answer that lands after a tab switch reaches the comment's own
tab. A comment's mentions count once it is kept: at once for an Editor, once the server took it for a Participant.

## Motion and animations

The editor uses subtle, purposeful motion to feel fluid and modern. Chrome motion (menus, panels, dialogs, the entrances below) follows [Motion](../004-interface-design/motion.md): it settles within 250ms, and hovers within 150ms. Canvas motion is content and lives in `apps/live/app/canvas-motion.css`. The keyframes are exposed as Tailwind utility classes via `@theme`:

- **`element-pop-in`**: `scale(0) → scale(1.06) → scale(1)` over 360 ms with a spring-easing curve. It's canvas motion, applied to `BoxedElementView` so shapes, text and stickies **added while the tab is showing** pop into existence (yours, a collaborator's, an undo bringing one back). It carries the element's own rotation through every frame.
- **`pop-in`**: the same keyframe at the chrome `micro` token (150 ms), for small chrome surfaces entering (cluster bars, the zoom menu, toolbar-strip tiles). It's transform-based, so it must only be used on elements that don't carry their own inline `transform` style.
- **`fade-in`**: pure `opacity` 0 → 1 at `micro` (150 ms). It's used wherever the element already has an inline `transform` (the selection popover, plus buttons, mode banner, portal menus, tab-link picker, tooltips and hover cards), so the animation doesn't fight positioning.
- **`fly-up-in`**: combined `translateY(16px) scale(0.96) → 0 / 1` at `long` (250 ms). It's applied to modal-style surfaces (dialogs, template picker, empty-state card).

Animations only fire on mount, so they trigger once per element. **The board a tab opens with appears at once**: the elements that are there when a site opens or a tab is switched to arrive with the board and do not pop in; only an element added after that does. **A burst appears at once too**: more than 24 elements landing in one commit (a big paste, a duplicate, an undo or a redo, an import, or a collaborator's paste) arrive together and do not pop in, while a handful added together still do: a big batch popping in made Safari give each element a compositing layer, and froze a big board for seconds.

## Panning the canvas

The canvas can be **panned** to bring off-screen content into view.

- **Hold Space and drag the empty canvas background** (anywhere that isn't an element, palette, or popover) to pan. Same vocabulary as Figma / Excalidraw; leaves the bare drag gesture free for [marquee box-select](#marquee-box-select). A pan the system takes back (`pointercancel`) stops where it got to, as a release would, and is no tap.
- The cursor switches to `grabbing` while a pan is in progress.

**Fit-to-screen** centres the viewport on the active tab's content and picks the largest zoom level that fits every element with a small margin. Empty tabs reset to (0, 0) at zoom 1. Same gesture as Figma / Excalidraw's "Zoom to fit". Also fires automatically **once per tab entry, when the tab's content has loaded** (on design open and again on each tab switch into a non-empty tab) so a saved tab loads framed rather than at the previous session's pan / zoom. An entry onto an empty tab is spent without fitting, so what the user then adds, the **first element included, stays exactly where it was placed**: the view never jumps to recentre it. Replacing a tab's content wholesale, by picking a template or importing, frames the new content (`requestFit` in `useTabEntryEffects`); the Blank template leaves the view alone.

The bottom-right `ZoomControls` dock is deliberately minimal, with three controls: **−10% / current % / +10%**. **Clicking the percentage readout fires Fit-to-screen** (there is no separate Fit button on desktop), and **hovering it opens a popover above** (`ZoomMenu`) with the preset levels **25% / 50% / 75% / 100% / 125% / 150%** plus a **Fit** entry; the active preset is highlighted. The popover is hover-and-focus driven (mouse enter or keyboard focus opens it, with a short close grace so the pointer can travel into it); on touch there is no hover and below `sm` the percentage readout is hidden anyway, so a plain **Fit** button stands in on mobile. Resetting to exactly 100% goes through the popover's 100% entry (or `⌘0`).

On desktop the viewport also zooms on **Ctrl- or Cmd-scroll** (mouse wheel) and on a **trackpad pinch**, focused on the cursor (`useCanvasPinchZoom`). The handler runs in the capture phase and only acts while the pointer is over the canvas, so it pre-empts the browser's own page zoom there while leaving Ctrl/Cmd-scroll elsewhere (address bar, DevTools) untouched. A mouse wheel's notch **eases** to its zoom step in about 180 ms (ease-out) with the point under the cursor held still, and so do the zoom buttons and keys about the canvas's middle; a further notch retargets the ease from where it is, a trackpad or touch pinch follows the fingers at once, and Reduce Motion zooms at once ([Smooth zoom](../../../../liveworkspace/docs/specs/011-workbench/smooth-zoom.md)).

A **plain wheel with no modifier pans** the canvas (same `useCanvasPinchZoom` handler): a laptop **two-finger trackpad drag** arrives as modifier-free wheel events, so it scrolls the canvas in both axes (content follows the fingers), matching Figma / Excalidraw. Offset commits are coalesced to one per animation frame and accumulate across the events within a frame (mirroring the pointer-pan flush in `useCanvasPanAndMarquee`), so a fast drag stays smooth and loses no delta. It only acts while the pointer is over the canvas, so a wheel elsewhere keeps normal browser scrolling.

### Touch (iOS / iPad)

On a touch device, the canvas surface declares `touch-action: none` and `user-select: none` (plus the iOS-specific `-webkit-touch-callout: none` and `-webkit-tap-highlight-color: transparent`). Without those, mobile Safari intercepts a one-finger drag for native scrolling, treats a long-press as the system text-selection callout, and shows a tap highlight ring on every element press. Pointer events are then dispatched normally so the same handlers (pan in Hand mode, marquee in Select mode, move / resize on elements) work from a finger or a stylus the same way they work from a mouse. `touch-action` does not carry through a scroll container, so an element face with a scrolling body sets `touch-none` on that body too; otherwise the browser claims a finger on it as a scroll and the element can't be dragged on a phone. Finger scrolling is put back by hand (`useTouchScrollBody`): a finger that lands on the **content** scrolls the body, with a short fling on release; a finger on the body's own padding or the gaps between cards, or on the header or footer, drags the element; and when the content fits (nothing to scroll) every finger drags. A tap on a card inside therefore doesn't select the element, the header does. Mouse and pen are unaffected: a wheel or trackpad scrolls the body as before. The browser's own pinch-to-zoom is off because the canvas owns its zoom: a **two-finger pinch zooms the canvas** about the fingers (`useCanvasPinchZoom`), keeping the canvas point that was between them there and following them as they move together, so one pinch zooms and pans at once, as a phone's maps and photos do. The pinch takes over from whatever press its first finger began: a pan ends where it was and never moves the view again when the fingers lift, a marquee ends with the selection as it was, and neither is a tap. A pan and a marquee follow only the pointer that began them: another finger, resting on a panel or taken back by the system, neither moves nor ends one. It changes the view at most once a frame, however fast the touch events come.

## Marquee box-select

**Press-and-drag the empty canvas background** (without holding Space) to draw a translucent selection rectangle. On release, every boxed element whose bounding box is **fully enclosed** by the rectangle is multi-selected (containment, not intersection: you must drag a box right around an element to catch it). A rotated element is judged by the box it is **drawn** in: its four corners turned by its rotation (`drawnBounds`, `packages/design`), so a turned element is caught when the rectangle holds what the person sees, never by its unrotated footprint. Releasing inside a sub-4-pixel area is treated as a click and deselects. A marquee the system takes back (`pointercancel`: a touch interrupted, a system gesture) ends there, the selection as it was, rather than following a pointer with no button held and landing on the next release. The rectangle is outlined in the tab theme's accent over a faint wash of it. On light paper that is the accent at full strength (a 12% wash; the app's own `brand-500` when the theme sets no stroke). On dark paper the same saturated accent glares, so the border drops to 80% and the wash to 10%, and a theme with no stroke falls back to `blue-500` (`#3b82f6`), the blue of the dark selection ring, rather than the brand's own. The paper decides, not the viewer's Appearance: a Midnight-schemed tab in light chrome gets the dark treatment.

## Layer order

Boxed elements paint in **array order**: earlier in the tab's `elements` array means rendered earlier (further back); later means rendered on top. Arrows always render in a single SVG layer on top of all boxed elements (this is a current rendering limitation, not a long-term design).

New elements always land at the **front** of the z-order:

## Rotation

Any boxed element (shape / text / sticky / image / polygon) can be rotated about its centre (`supportsRotation` in `packages/design`, which gates the Rotation category, the Rotate commands and the write itself). The angle is stored as `rotation?: number`, clockwise **degrees**, normalised into `[0, 360)`; absent or `0` means unrotated. It rides in the element JSON, so copy / paste / duplicate / persistence round-trip it for free.

- **Pivot**: rotation is about the element's centre (`transform: rotate()` with `transform-origin: center`). Selection handles + arrow anchors are children of the wrapper, so they rotate with the box.
- **Arrow anchoring is rotation-aware and outline-aware**: anchors rotate with the element and sit on its drawn outline; see [Arrow anchors and auto-rebind](arrow-anchors.md) "Anchor geometry", which also owns the anchor chosen at creation and the auto-rebind.

## Text element

A free-floating text element. The text **is** the element; there is no border or fill.

- **It hugs its words**: a style's box fits its text (`sizing: 'fit'`, a heading's) or wraps at a set width
  (`sizing: 'wrap'`, a paragraph's), its height always the text's ([Design structure](../006-site/site-structure.md)).

**Text styles.** The text styles are the kinds of text a screen or a mark is set in, each a plain `text` element
whose fields are set as the style says (no style is stored: it is a starting point). The sizes are a screen's, not a printed page's: livedocuments' styles run 24 to
72 px for a written page, livesites's sit inside the Size slider's 6 to 48 px, so a style stores no `textScale` and
the slider reads it exactly. Body text wraps at 320 px (`TEXT_STYLE_WRAP_WIDTH`), a phone screen's column (390 wide,
less its margins), so a Paragraph dropped on any device reads as a block; a drag sets a wider one. livesites has a **Caption**, which livedocuments leaves out (a Caption under
its 24 px floor would be a Paragraph): a screen's small print (a picture's caption, a field's hint, a footer) is a
style of its own at 12 px.

| Style      | Size  | Weight / face | Box             | Icon             |
| ---------- | ----- | ------------- | --------------- | ---------------- |
| Title      | 40 px | Bold          | Fits its words  | Type (T)         |
| Subtitle   | 24 px | Regular       | Fits its words  | Letter Text      |
| Heading    | 32 px | Bold          | Fits its words  | Heading 1        |
| Subheading | 20 px | Bold          | Fits its words  | Heading 2        |
| Paragraph  | 16 px | Regular       | Wraps at 320 px | Pilcrow          |
| Quote      | 20 px | Italic        | Wraps at 320 px | Quote            |
| Caption    | 12 px | Regular       | Fits its words  | Picture and line |

No two styles share a size, weight and slant, so the style a text wears can be read back from its fields
(`textPresetOfElement`); a text set by hand to a size, weight or slant of its own wears none. The table is `packages/design/src/text-presets.ts`; how a style becomes an element's fields, a
restyle and the read-back are `@liveworkspace/element-model/text-presets`, shared with livedocuments, which binds the
same helpers to its own table.

Data:

```ts
type TextElement = {
  id: ElementId;
  type: 'text';
  x: number;
  y: number;
  width: number;
  height: number;
  label?: string;
  locked?: boolean;
  textColor?: string;
  // The Quick style swatch slot (1-6) the colour came from; it follows a theme change.
  textSwatch?: QuickSwatchSlot;
  // ...plus the text formatting fields (size, alignment, bold / italic / underline, font).
};
```

## Sticky note element

A yellow sticky-note element for short notes / annotations on the canvas.

- Default content: empty (placeholder "Note"). Default size: 200 × 200.
- Visual: amber-100 background, amber-200 border, soft drop shadow, slightly rounded corners.
- **Multi-line** text (unlike shapes / text elements). Wraps naturally; long text is clipped (resize to see more).

Data:

```ts
type StickyElement = {
  id: ElementId;
  type: 'sticky';
  x: number;
  y: number;
  width: number;
  height: number;
  label?: string;
  locked?: boolean;
};
```

## Groups (removed)

Groups were removed in [Web components are elements; groups are gone](../009-elements/web-components-and-no-groups.md): no `groupId`, no Group / Ungroup, no group mode, no drill-in, no `pinned-group` arrow ends. A multi-selection moves, styles, locks and deletes many elements at once, and a frame keeps a region's contents travelling together. Sites saved with groups load with the grouping dropped and any group-pinned arrow end frozen where it was (`migrateLegacyGroups`).

## Text size

Each boxed element carries a `textSize` setting controlling how its label renders:

| Value                | Behaviour                                                                                                                           |
| -------------------- | ----------------------------------------------------------------------------------------------------------------------------------- |
| `'scale'`            | Label auto-scales to fit the box (current SVG fit-to-bounds for shapes / text; multi-line wrap at a small default font for sticky). |
| a number, 6 to 48    | An exact px from the Text Size slider, the same px on every surface.                                                                |
| `'sm'` `'md'` `'lg'` | The named presets earlier sites and templates carry: fixed small / medium / large, each on its surface's own scale.                 |

```ts
type TextSizePreset = 'scale' | 'sm' | 'md' | 'lg';
type TextSize = TextSizePreset | number; // a number is a whole px, TEXT_PX_MIN to TEXT_PX_MAX
type BoxedElement = ... & { textSize?: TextSize };  // defaults to 'scale'
```

## Rich text labels (per-range formatting)

A label can carry **per-range** formatting: bold / italic / underline / strikethrough / colour applied to a **selection** of the text rather than the whole element. Scope: **shape / text / sticky** labels (the in-place editor). Arrow captions + table cells keep whole-element formatting only.

**Saved trimmed.** A label is saved without whitespace at either end: leading and trailing newlines, blank lines and spaces are dropped on commit (`trimLabel`), its formatting runs sliced to match, so neither the label nor its editor shows a dangling line. Blank lines and spaces inside stay. An arrow label left blank has no label.

**Runs-as-delta model.** Per-range formatting is stored as `richText?: TextRun[]` on the element; each run is a slice of text plus only the attributes that **differ** from the whole-element `text*` fields:

```ts
type TextRun = {
  text: string;
  bold?: boolean;
  italic?: boolean;
  underline?: boolean;
  strikethrough?: boolean;
  size?: 'xs' | 'sm' | 'md' | 'lg'; // per-run size; no 'scale'. Renders but has no setter UI today.
  color?: string; // hex
};
```

**Extra-small runs.** A run's `size` has one step below the element presets: `xs`, drawn at 10 px on every
label scale (`RUN_XS_PX` in `../packages/model-core/src/label-font.ts`), where `sm` is 14 px on a
single-line label, 12 px on a multi-line one and 11 px in a note. It exists for text that
reads smaller than any preset (a subtitle at 8 px); no control sets it today, and the element-level text size stays
`sm` / `md` / `lg` / `scale`. An `xs` run keeps the label's own text colour, so it meets the same
contrast as the rest of the label (4.5:1 against its fill, the normal-text bar, which applies at every
size below large text). The canvas, the SVG export and the PNG and PDF exports drawn from it render it
at the same 10 px.

An unset run attribute **inherits** the element field (`run.bold ?? el.textBold`, `run.color ?? el.textColor`, `run.size ?? el.textSize`), so the existing whole-element controls keep working as the base layer untouched, and an explicit per-range override wins over a later whole-element toggle (same precedence as table `cellStyles`). `element.label` is always kept equal to the runs' concatenated plain text, so search, auto-rename and every legacy reader work unchanged. When `richText` is absent (or a single override-free run) the label renders via the legacy whole-element path; applying any per-run override opts the label out of `scale` SVG auto-fit into fixed-px rendering (mixing per-run sizes with whole-element auto-fit is contradictory). The pure runs algebra (`runsPlainText` / `normalizeRuns` / `applyFormatToRange` / `toggleFormatInRange`) lives in `../packages/model-core/src/rich-text.ts`; the DOM ↔ offset mapping in `../packages/workbench/src/components/label-editor/rich-text-dom.ts`. The field is additive + optional, so it syncs to peers + persists with no backend change, and visual exports (PNG / SVG) render the runs span-by-span on one baseline.

## Double-tap to zoom

**A finger's double-tap on the empty canvas zooms in on the tapped spot**, and the next one fits the whole tab back into view: on a phone or an iPad the canvas is usually shown small, and a finger has no wheel to zoom with.

- **What decides it is the pointer that pressed**, not the device: a finger (`pointerType` `touch`) zooms; a mouse, a trackpad or a pen does not.
- **Anywhere on the empty canvas**: the content layer is scaled with the zoom, so on a zoomed-out phone most of the empty canvas is the surface around it (`<main>`), and a double-tap there zooms too.
- **The view glides** (`glideViewport`, eased over `VIEW_GLIDE_MS`; at once under reduced motion) so the tapped point lands in the **middle of the canvas** at the new zoom.
- **The new zoom** is twice the current one, and never less than **100%**, so one double-tap on a phone's zoomed-out view lands at a readable size; capped at `ZOOM_MAX` (500%). At the cap, the double-tap only centres the spot.
- **In, then out to the whole tab**: a double-tap never zooms in twice running. After a double-tap has zoomed in, the next double-tap on the empty canvas **fits the whole tab** into view instead, the same view as Fit to Screen, gliding there; the one after zooms in again on its spot. So a person can double-tap out to the overview, then double-tap where they want to go. If they have pinched back out to the whole-tab view or wider since, there is nothing to fit, and the double-tap zooms in. A new tab starts afresh.
- **Every share role zooms**: it only moves this person's view, so a Viewer and a Participant zoom as an Editor does.

## Element links

Any element can carry a **link**: to another **tab**, another **design**, or an **external URL** (`ElementLink` kinds `tab` / `design` / `element` / `url`). Clicking the link jumps to the tab, opens the site, or opens the URL in a new tab (`noopener`).

On a wireframe tab an element can also link to another **screen** of the tab (kind `page`) or **back** to the screen shown before (kind `back`), each with an optional transition; those links are specified in [Wireframe pages](../007-editor/wireframe-pages.md) "Clickable prototypes".

### Data model

```ts
type ElementLink =
  | { kind: 'tab'; tabId: TabId }
  | { kind: 'element'; tabId: TabId; elementId: ElementId }
  | { kind: 'design'; siteId: string; name: string }
  | { kind: 'url'; url: string }
  | { kind: 'page'; pageId: string; transition?: PageLinkTransition } // a screen of this tab
  | { kind: 'back'; transition?: PageLinkTransition }; // the screen shown before
```

## Not in livesites

- **Slide decks and presenting**: no Slide Deck tool, Slides button or Present button. How a site's stored deck
  still loads is in [Presentation mode](../012-collaboration/presentation-mode.md).
- **The Tab Window**: no palette tile, menu, tour or agent `add`; a stored window draws as a still frame named for
  its tab ([The tab window](../009-elements/tab-window.md)).
- **The isometric view**: no Isometric canvas tool, orbiting or isometric export; every image export is flat and
  top-down (livediagram has it). Nothing a site stores is isometric, so nothing migrates.
- **The Isometric background pattern**: the shared `BackgroundPattern` (`@liveworkspace/model-core/basics`) does
  not list it, so the api's OpenAPI `BackgroundPattern` enum does not either. The **Studio** look wears Crosshatch.
  - **A tab saved wearing Isometric opens in Crosshatch.** `packages/design/src/retired-patterns.ts` names the value
    (`RETIRED_PATTERNS`, `isometric` to `crosshatch`) and binds it with the generic `bindRetiredPatterns`
    (`@liveworkspace/model-core/retired-patterns`), so the product's `isBackgroundPattern` refuses it, and
    `migrateRetiredPattern` (run by `migrateStoredTab`, so by every stored and incoming tab) moves the tab onto
    Crosshatch on read, its pattern colour, opacity and size kept, with a `[tab-migrate] retired-pattern` log.
    Crosshatch is the nearest pattern: a lattice of diagonal lines in the same colour. The next save writes it.

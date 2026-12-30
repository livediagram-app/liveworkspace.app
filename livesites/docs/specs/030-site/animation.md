# Animation

Every section and node may carry an **animation**: an entrance it plays as it scrolls into view, and, for a button,
a group (a card) or a picture, a small **hover** effect. Thomas, 2026-12-29: "I want you to make it possible to add
the sort of animations one might expect on a website, like fades etc and then let me configure them in the right
sidebar". They are set in the Design panel's **Motion** group ([Site editor](../004-interface-design/site-editor.md)
"Right panel"), drawn by the one renderer for the editor and the build alike, and played on a published page by one
tiny script ([Publishing](../040-publishing/publishing.md) "Script").

How a whole page gives way to the next when a visitor follows a link is the theme's **Page Transitions**, not a
node's animation ([Theme Studio](theme-studio.md) "Page Transitions"): CSS View Transitions on the published site,
the same keyframes played from the editor's side in Preview and on the canvas, and nothing under reduced motion.

## The model

`NodeProps.anim` (absent: none), `NodeProps.hover` (absent: none) and `NodeProps.reveal` (absent: none), on Desktop's
props only: an animation is the same at every size, so an override never holds one (`parseOverrides` drops them from
Tablet and Phone, and `MOTION_KEYS` writes an agent's to Desktop's base).

- `anim.effect`, the entrance, from `ANIM_EFFECTS`:

  | Effect     | Label      | From                                             |
  | ---------- | ---------- | ------------------------------------------------ |
  | fade       | Fade       | transparent                                      |
  | fade-up    | Fade Up    | transparent, 24 px lower                         |
  | fade-down  | Fade Down  | transparent, 24 px higher                        |
  | fade-left  | Fade Left  | transparent, 40 px to the right, moving left     |
  | fade-right | Fade Right | transparent, 40 px to the left, moving right     |
  | zoom-in    | Zoom In    | transparent, at 90%                              |
  | zoom-out   | Zoom Out   | transparent, at 110%                             |
  | blur-in    | Blur In    | transparent and blurred 12 px                    |
  | slide-up   | Slide Up   | transparent, 72 px lower                         |
  | flip       | Flip       | transparent, turned 70 degrees back from its top |
  | rise       | Rise       | a heading's words one by one, each from below    |

  **Rise** draws a heading's (Display, Heading 1 to 3) words each in a span of its own, rising 0.6 em in turn, 60 ms
  apart; on anything else it is Fade Up. A Rise heading does not hyphenate (each word is a box of its own); its
  words wrap and balance as before. A **typewriter** is not offered: typing words out one letter at a time hides
  them from a reader for seconds and reads badly to a screen reader.

- `anim.duration`: ms, 100 to 3000. Absent takes the theme's: its Motion's duration, Calm's 700 ms when the Motion is
  None.
- `anim.delay`: ms before it starts, 0 to 3000. Absent is none.
- `anim.easing`: `smooth`, `bouncy`, `snappy` or `linear`. Absent takes the theme's Motion easing (Calm's when None).
- `anim.repeat: true` plays it every time it comes into view; absent plays it once.
- `anim.stagger` (a group or section): ms between its children, 20 to 1000. With it the box itself stays put and
  each child plays the entrance in turn (a section's: each child of its content), so a features grid cascades.
  Twelve steps at most: a thirteenth child and on start with the twelfth.
- `hover`, from `HOVER_EFFECTS`, on a button, a group or a picture: **Lift** (up 4 px with a soft shadow), **Grow**
  (to 103%), **Glow** (an accent halo) or **Tilt** (a slight turn in 3D).
- `reveal: 'theme'`, the **Theme Reveal**: the node fades and rises in as it comes into view with the theme's own
  Motion (its duration, rise and easing), so every node with it moves alike and follows a change of Motion in Style,
  where an entrance is the node's own and keeps its settings. With the theme's Motion None it stays still. A node has
  one or the other: both would play at once, so the Design panel turns the other off when one is chosen; a node an
  agent gave both plays its entrance.

The theme's Motion ([Theme Studio](theme-studio.md) "Shape and Motion") gives each animation its default duration
and easing, and is not a switch over them: an animation chosen on a node plays whatever the Motion, None included.
The Motion still governs the theme's own reveals and button hovers.

Swap Layout and Shuffle keep animations where the node survives: a section's own goes with it, and each node's goes
to the new layout's node of the same slot (its name), in order (`carryMotion`). Agents set them with `change_site`
like any prop (`anim`, `hover`).

## Rendering

Plain data attributes and CSS, the same in the editor and on the published page (`site/animation.ts`):

- A node with an animation carries `data-anim="<effect>"`, and `data-anim-each` when it staggers (or is a Rise
  heading, whose words are its children), `data-anim-repeat` when it plays every time. A node with a hover carries
  `data-hover="<effect>"`.
- Its duration, delay, easing and step are custom properties in its own node rule (`--ls-a-dur`, `--ls-a-delay`,
  `--ls-a-ease`, `--ls-a-step`); each staggered child's place is `--ls-a-i`, set by `:nth-child` rules the renderer
  writes for the children it has.
- The shared rules (`animationCss`) are added to a page only when a node on it animates. They animate `opacity`,
  `transform` and `filter` only, never a box's size or place, so nothing on the page moves around it (no layout
  shift). The entrance is one keyframe (`ls-a`) played when the node gets `.ls-a-in`, filled backwards so it waits
  out its delay in its first frame.
- **A node's own Opacity** ([Site model](site-model.md) "Opacity") is kept: the entrance and the theme's reveal fade
  from nothing to the opacity the node is set to (their keyframes name no end opacity), so a 60% picture fades in to
  60%, never to full and back. Its waiting state is transparent over the node's own rule (`!important` in the base
  layer). Hovers never change opacity; a logo's own Colours do, multiplied by its Opacity.
- **Visible without script.** Nothing is hidden by the CSS alone: a node waiting for its entrance is transparent only
  under `.ls-site.ls-anim-ready`, the class the script puts on the root once it runs. A crawler, a visitor without
  script, a script that fails and a printed page see everything.
- **Reduced motion.** Under `prefers-reduced-motion: reduce` nothing moves: every entrance is a plain 200 ms fade
  with no delay or stagger, and hovers do not move (Glow still lights).
- **The first screen.** What is already in view when the script runs (the hero, usually, and the page's LCP) is
  shown as it is (`.ls-a-seen`), never hidden to be faded in: it was painted before the deferred script ran, and
  hiding it then would flash it and hold back the LCP. Entrances play for what scrolls in after. A node in view at
  load that plays every time plays when it next comes in.

## The script

`ANIM_JS`, written to `_assets/motion.<hash>.js` and linked, deferred, only from the pages whose HTML holds a
`data-anim`; well under 1 KB, counted in the page's script weight by the speed checks. It marks what is in view as
seen, puts `.ls-anim-ready` on the root, and watches the rest with one `IntersectionObserver` (its bottom 8% left out,
so an entrance starts once a node is properly in view): a node coming in gets `.ls-a-in` and, unless it repeats, is no
longer watched; a repeating one leaving loses it, so it plays again. A browser without `IntersectionObserver` runs
nothing and shows everything.

## The editor and Preview

- **The canvas plays them as the page does** (Thomas, 2026-12-29: "motion animations and hover animations should also
  work in build mode btw"). Each frame watches its own nodes with one `IntersectionObserver` of its own
  (`canvas-motion.ts`), against what the canvas shows, which is zoomed and panned rather than scrolled: a node scrolled
  or panned into view plays its entrance once (every time with Every Time), and hovers play under the pointer as on the
  published page, the selection's outline and the hover's fading with them, picking and the toolbar as before.
- **The theme's own Motion plays there too** ([Theme Studio](theme-studio.md) "Shape and Motion"; Thomas,
  2026-12-29): the button lift, moving gradient fills and designs, and running marquees, by the published page's own
  rules. A **reveal** (`reveal: 'theme'`), which a published page drives from its scroll (`animation-timeline: view()`),
  cannot follow a canvas that is zoomed and panned rather than scrolled: on the canvas it is one of the observer's
  nodes like an entrance, rising in over the theme's Motion duration as it comes into view, under the same rules
  below.
- **Nothing waits hidden where it can be seen.** What a frame shows when it is first drawn is shown as it is, as the
  published page's first screen; only what is drawn off the canvas's view waits for its entrance. A redraw (an edit,
  undo, a section moved or swapped) plays nothing: each node keeps the state it had (played, shown or still waiting),
  and a node new to the frame (an element just added, a Motion just chosen) is shown as it is. Words being typed are
  never touched.
- **Changing any of a node's Motion, or Play,** plays its entrance once on the canvas, in every frame that draws it
  (`replayAnimation`).
- **Measured at rest.** When an entrance or a hover finishes moving a node, the frame says so
  (`livesites:frame-moved`) and the selection's toolbar and an item's controls measure again, so they sit at the node's
  resting place, not where it was mid-movement.
- **Reduced motion** (the system's setting or the editor's own) leaves the canvas still: nothing waits or plays as it
  scrolls in or is changed (Play still plays it, as a short fade under the system's setting), hovers do not move
  (Glow still lights), and the theme's Motion stops (marquees stand still and unrepeated, fills and designs hold).
  The editor's own setting reaches the frames as `ls-still` on their root, which the system's media query does not
  need.
- A frame that is only a picture of a page (a template's, a preset's, Remix's) plays no entrance: it is drawn still.
- Preview runs the same entrances on its document from the editor's side (`startAnimations`), its sandbox running no
  script of its own.

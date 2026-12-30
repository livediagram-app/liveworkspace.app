> **Not in livesites's editor.** A site holds no canvas elements, so the editor neither draws nor edits this. It stays as the rule the stored element, the api, the agents' element tools and the exports keep. See [Not in livesites](../002-project-scope/not-in-livesites.md).

# Element indicators

The marks on an element that say it carries something you cannot otherwise see: a **link**, a
**note**, an open assigned **action** ([Assigned actions](../012-collaboration/assigned-actions.md))
or unresolved **comments**.

## Why

They are not a chip of buttons on the element's corner: that would read as a toolbar parked on the
canvas, louder than the element's own label, and mix what an element **has** (a note) with what you
can **do** to it, all at equal weight, all the time. Indicators are status: they should
read as part of the element, quiet until you look for them, and commands should appear only when
you are working on that element.

## Placement on any shape

Both styles sit **inside the element's outline**, never across it, on every shape:

- The outline is the one the canvas already hit-tests against: a circle's ellipse, a diamond's,
  hexagon's or triangle's polygon, a cloud's curve, a pill's rounded ends, and for an element
  that paints its own face (a card, a panel) its box with its own corner radius.
- The cluster keeps **at least 6px clear of the outline** on every side.
- Top on a box starts tight in the top-right corner and slides **inward along the diagonal**
  until it fits, so on a rounded rectangle it sits about 9px in. Centred, it starts at the top and
  slides **down** until it fits inside the curve or point: just under a circle's or cloud's top,
  inside a hexagon's top edge, a little way down a diamond from its apex.
- Footer starts on the bottom edge and slides **up** until it fits.
- Neither passes the element's vertical centre. Each first looks for a spot **clear of the
  content**: the label's text and an inline icon beside or above it, estimated from the label's
  length, size, padding and alignment and the icon's size and side. So a short node with a short
  label ("HTML") keeps its content where it is.
- When no such spot exists, the cluster takes a spot out of the element's **middle band** (Top
  above, Footer below, a line 14px short of the centre) and the **content moves out of its way**:
  down for Top, up for Footer, just far enough to leave 6px between them. Centred content moves by
  re-centring in the smaller area; top- or bottom-aligned content by the overlap. If the content
  cannot move that far and still fit, or would have to move against its alignment (bottom-aligned
  content under Top), the indicators fall back to the pip instead.
- A **scale-to-fit label** (which grows to fill its element) pulls in from its top and bottom by
  the band the cluster takes, so it shrinks to clear the indicators and stays centred.

### When it does not fit

On an element too small, too thin or too spiky for the cluster (a small pill, a progress bar, a
star, an actor, a small diamond), the indicators fall back to a **pip**: a small chip centred on
the element's outline, half in and half out, drawn in the element's own fill with a hairline ring
(no shadow), holding the same glyphs at 11px with no dividers. On a box it sits where a 45° line
in from the box's top-right corner meets the outline; on a round or pointed shape, at the top of
the outline down its middle (a circle's top, a diamond's or triangle's apex), never in the empty
box corner beside it. Footer tries its compact row before falling back.

Bare words (a text with no fill or border, its box sized to its words, as a tab bar's labels are) have no outline to
sit on: centred on their box's corner the pip would cover the last letter. Their pip sits just past the right edge
instead, 4px clear of the last letter and level with the first line (`pipPosition` in the workbench's
`packages/workbench/src/lib/badge-anchor.ts`, shared by every product).

Their chip follows the paper under the words, not the app's theme: a white chip with a slate-700 glyph on light paper
(a wireframe screen is white paper in dark mode too), a slate-800 chip with a slate-200 glyph on dark paper. Chip and
glyph are set together (`PIP_CHIP`), so the glyph never keeps the words' own ink and vanishes. Both read at 3:1 or better.

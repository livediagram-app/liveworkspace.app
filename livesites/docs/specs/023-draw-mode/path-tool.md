> **Not in livesites's editor.** A site holds no canvas elements, so the editor neither draws nor edits this. It stays as the rule the stored element, the api, the agents' element tools and the exports keep. See [Not in livesites](../002-project-scope/not-in-livesites.md).

# Path tool

Status: specified

The **Pen** (the Path tool) is a vector pen in the manner of Figma's and Illustrator's: click to
place corner points, drag to pull out curves, and edit every point and handle afterwards. It is
built apart from the Shape Pen (Two pens instead of a pen and a mode),
whose icon it wears.

## Why

Markers draw by hand ([Drawing tools](drawing-tools.md)) and shapes are fixed forms. Between them
sits the deliberate line: a clean curve, a custom outline traced over a sketch, the contour of a
mark. The polygon tool ([Multi-point line / polygon tool](../008-canvas/polygon-tool.md)) places
straight segments only and cannot be reshaped; the Pen places true Bézier curves and keeps them
editable.

## Where it lives

- livesites's palettes offer no Draw category: the Pen sat in livedesign's logo palette, which livesites does not
  have ([Not in livesites](../002-project-scope/not-in-livesites.md)).
- A path element anywhere (an imported SVG, paste, a site carried in from livedesign, an agent's edit) renders,
  selects, moves, styles and edits like any element.

## The path element

A path is a new element type, `path`: an ordered list of **nodes** (anchor points), each with an
optional incoming and outgoing **handle**, and a `closed` flag. Freehand strokes keep their own type:
their points carry no handles and are not edited point by point ("Freehand strokes" below).

- Nodes and handles are stored normalised to the element's box, like freehand points, so resizing
  scales the whole path, handles included. Rotation, lock, layers, opacity, links, comments and the
  rest of the boxed-element fields apply as to any boxed element.
- Each node has a **handle mode**:
  - **Corner**: no handles, or handles that move independently (a cusp).
  - **Mirrored**: both handles on one line, equal length (a smooth point).
  - **Aligned**: both handles on one line, lengths independent.
- A segment between two nodes is a cubic Bézier through their facing handles; with neither handle
  it is a straight line.
- At least **two nodes**; a closed path at least **three** or two with a handle. Anything less is
  never committed.
- The box always wraps the drawn curve (its extremes, not just its nodes and handles), so selection,
  hit-testing, snapping and export bounds match what is seen.

## Style

- A path lands as plain ink: an **Ink** outline stored by name, at the default border width, **no
  fill**, so it looks the same to every collaborator and in both appearances.
- Markers never colour it.

## Export, sharing and import

- Paths render in the SVG and PNG exports and in thumbnails exactly as on the canvas.
- Real-time collaboration, history, copy and paste, duplication and the design format carry
  paths like every element.
- Import never creates paths.

## Non-goals

- Text on a path; stroke caps, joins, arrowheads and variable width on paths.
- Pressure, and a pen-pressure-aware Pen.
- Partial erasing of paths.

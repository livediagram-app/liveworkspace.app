# Template quality

Status: shipped (Work Tracker 1721)

Every livediagram template scores **at least 8.5 out of 10** on the shared
[template quality guide](../../../../liveworkspace/docs/specs/022-interface-design/template-quality.md): five criteria
(First screen, Economy, Layout, Content, Finish), two points each, scored from a screenshot of the template as the
editor opens it on a 1440x900 desktop, in light and dark. This spec adds what is particular to livediagram's
templates. Each template's own content is in [Canvas and palette](canvas-and-palette.md) "Templates".

## How a template is looked at

- Through the real path: `/new?template=<kind>` on the router, as a person picking it from the gallery. The template
  opens on `templateOpeningView` (Fit to Screen on a desktop) and its example content is still untouched, so the example tray is showing.
- The **opening zoom** is the first screen's measure. Body text (`sm`, 14 px) reads at about 65% and up; under 50% a
  template's body text is too small to read and it loses First screen points, however good the drawing.
- Blank, Whiteboard and Blank Session are not scored: they are empty on purpose.

## What the opening view leaves clear

The fit a template opens on keeps its content clear of the chrome that lies over the canvas, so nothing a template
draws is hidden when it opens:

- the toolbars and the palette strip (the fit's padding);
- the **example tray** under the palette strip, while the template's examples are untouched
  ([Minimap](minimap.md) "The opening fit leaves the example tray clear");
- the **Map** in its corner ([Minimap](minimap.md) "Fit leaves the Map clear").

## Supporting panels

A Workshop template's **Run the session** kit (a Timer, and a Vote when the method dot-votes) is part of what opens,
so where it stands decides how large the board opens:

- It stands **beside** the board (a column at its right) or **under** it (a row along its bottom), whichever opens
  the board and its kit larger in the opening view: the room beside the Map (1010 by 664) or above it (1290 by 432), with the example tray showing.
  A tie goes beside. A tall board takes it beside, a wide one under.
- It only adds the tools the board does not already have, and a board that has both gets no kit.
- The decision is `kitPlace` in `template-session-kit.ts`, pure, so the editor, the api and the MCP package land the
  same kit.

The same goes for a key, a legend or a how-to: it sits close to the content, no taller or wider than the content it
explains, so it never pulls the fit out.

## Text in a template

- Every text box is as wide as its words ([Canvas and palette](canvas-and-palette.md) "Text sized to its words").
  Hand-lettered text sets wider than Inter, so a one-line hand-lettered box is sized for that face: one sized for
  Inter wraps, and its second line is cut off.
- A label never sits on a line, a fruit, a node or another label; one hung under its mark is centred on it.

## Mind maps

A Bubble Map's spokes run centre to centre and meet each round bubble on its circle
([Mind node](../009-elements/mind-node.md) "Connectors"). An org chart's reports hang off one trunk under their
manager, every line leaving the same exact point, so the run reads as a bracket rather than parallel lines.

## Keeping it there

- `template-text-widths.test.ts`: every text box is fitted, and a wrapping one is no wider than the template.
- `diagram-lint` `templates.test.ts`: no template has a lint warning (a line through a box, text over text).
- `template-kits.test.ts`: the session kit only adds missing tools, and stands beside or under the board by
  `kitPlace`.
- `template-title-notes.test.ts`: no template puts a note on its title, or on any other element.
- `mind-map-spokes.test.ts`: the Bubble Map's spokes run centre to centre and end on each bubble.
- A change to a template is rescored from a fresh screenshot against the guide before it ships.

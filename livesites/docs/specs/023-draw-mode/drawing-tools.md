> **Not in livesites's editor.** A site holds no canvas elements, so the editor neither draws nor edits this. It stays as the rule the stored element, the api, the agents' element tools and the exports keep. See [Not in livesites](../002-project-scope/not-in-livesites.md).

# Drawing tools

Status: specified

The hand-drawing tools beside the Pen ([Path tool](path-tool.md)): the three **markers**, shape recognition while
a marker draws, how a marker stroke is picked, the quick Style bar's marker buttons, and the **Fill tool**, a paint
bucket. livedesign offered them in its logo palette, which livesites does not have
([Not in livesites](../002-project-scope/not-in-livesites.md)): no livesites palette holds them, and a stroke that
reaches a site (carried in from livedesign, pasted, or made by an agent) keeps every rule below. The Freehand Pencil, the Shape Pen and the Polygon are
Two pens instead of a pen and a mode and
[Multi-point line / polygon tool](../008-canvas/polygon-tool.md); the eraser is the canvas's
(Eraser panel).

## Markers

- **Three markers**, **Marker 1**, **Marker 2** and **Marker 3**, named by their place, never by a
  colour, because Markers 2 and 3 can be any colour. The Toolbar strip's Search offers them on any
  page
  ([Toolbar layout](../007-editor/toolbar-layout.md)), each as this
  browser last set it.
- **Marker 1 always draws in the Ink**, the canvas's adaptive ink; its width is adjustable like any
  marker's, so its flyout offers the width only. **Markers 2 and 3** change colour and width; they
  start as **Blue** and **Red**.
- **Widths**, six in all (`WHITEBOARD_PEN_WIDTHS`, the width at medium pressure): **Fine** (1 px),
  **Medium** (1.5 px, the default), **Bold** (2.5 px), **Thick** (4 px), **Heavy** (6 px) and
  **Broad** (9 px). A marker stores its width as the preset's name, not its px, so retuning the px
  never reinterprets a stored choice. Each width is pictured the same wherever it is chosen (the
  flyout and the Quick Style bar, `PenWidthIcon`): a line in six even steps, not to scale.
- **Ink like Excalidraw's, with pressure.** A stroke is drawn with
  [perfect-freehand](https://github.com/steveruizok/perfect-freehand) (MIT) from its raw samples,
  streamlined, as a filled outline with round ends. A pen (stylus) swells the line as it is pressed
  harder, from under half the width at the lightest touch to about 1.35 times it at the firmest;
  without pressure a stroke keeps the preset width all along. A mouse is streamlined more (0.5)
  than a pen or a finger (0.2); a stroke keeps the streamline it was drawn with.
- **What you draw is what lands.** The stroke being drawn is drawn in the canvas itself, laid out
  exactly as the stroke it becomes, so release moves no pixel; ink the smoothing has settled never
  moves while drawing. The landed stroke stores its samples packed
  ([Stroke points](../006-site/stroke-points.md)).
- **A marker's width is ink on the canvas**, in canvas px, so a stroke zooms like everything else.
- **A tap is a dot**: a press lifted where it went down leaves a round dot as wide as the line.
- **A marker lines up as the pencil does**: its first point snaps to nearby alignments and its
  stroke shows alignment guides as it grows.
- **Strokes stay open**: a stroke that ends near its start is ink, not a filled shape, until the
  Fill tool fills it (below).
- **Input:** only the pointer that started a stroke draws it; a stroke a second finger turns into a
  pinch, or the browser cancels, is discarded; putting the marker down mid-stroke (Escape) discards
  it.
- The markers are the person's, not the site's: they persist device-locally in `localStorage`
  (`livesites:v2:whiteboard-pens`).
- A stroke records its marker's colour and width on its `freehand` element (`penColour`,
  `penWidth`), with its samples, a pressure per sample when a pen drew it, and its streamline. The
  Ink records no colour, so it follows the appearance; a stock colour is recorded by name, so it
  adapts to each viewer's canvas; a custom colour as its hex.

## Non-goals

- Shape recognition that snaps on its own: a stroke becomes a shape only when asked (Alt or the
  chip).
- A partial (stroke-splitting) eraser: the canvas's eraser removes whole elements.
- Filling a region bounded by several strokes or shapes, a gradient or pattern from the bucket.

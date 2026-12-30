# Annotations

A lightweight way to pin an explanatory note to a spot on the canvas without
cluttering it: a small themed circle holding a fixed note glyph. Hover it to
read its note floating above everything; double-click it to edit the note.

Annotations are a first-class element type. They build on the existing
per-element **note** feature (`note?: string` on every boxed element, edited
through `NotePopover` / `useEditorNotes`, see [Canvas and palette](../008-canvas/canvas-and-palette.md));
an annotation is just the dedicated, palette-addable element whose entire
purpose is to carry one. The note is a small **rich-text** design
([Rich-text notes](rich-text-notes.md)): formatting lives in `noteRich?: TextRun[]`
and `note` is the plain-text mirror.

## What it is

- **Visual:** a fixed-size circle (~44 px), themed like a shape (fill +
  stroke from the active theme), with a single **note glyph** centred inside,
  tinted by the stroke colour. There is no inline label; the content lives in
  the note.
- **Fixed marker, not a box.** The circle does not resize: no corner / rotate
  handles. You can still move it (drag), recolour it (Colours accordion),
  re-layer it (bring to front / send to back), lock it, link it, and
  delete it like any other element. It keeps a consistent marker size so a
  canvas full of annotations stays tidy.
- **Glyph is fixed.** Every annotation shows the same note marker glyph; it
  is not per-annotation pickable (keeps them visually uniform).

## Model

`AnnotationElement` is a boxed element (`type: 'annotation'`), so it flows
through every generic boxed path (selection, drag, layering, lock,
link, colours, comments, the note feature). It carries the shared boxed
fields plus `note?: string` (and `noteRich?: TextRun[]`, [Rich-text notes](rich-text-notes.md)). `createAnnotation(x, y)` (in
`../packages/design-model/src/factories.ts`) returns one at the default 44×44 marker
size. `isBoxed` and the `BoxedElement` union include it.

- **Colours / theme:** annotation themes its `fillColor` (circle) and
  `strokeColor` (ring + glyph) via `THEME_COLOUR_FIELDS`, exactly like a
  shape's fill + stroke; it has no themed text (the note is not drawn on the
  marker). The
  per-type colour defaults live in `../packages/design-model/src/colors.ts`
  (`defaultFillColor` / `defaultStrokeColor` / `defaultTextColor` /
  `defaultPadding`) and `supportsColours` returns true for it.
- **Controls hidden:** the Shape morph grid, Border accordion, and aspect-lock
  are hidden (an annotation isn't a morphable box); this falls out of those
  controls being gated on `type === 'shape'`. The Colours accordion (fill +
  stroke) and the Layer controls apply.

## Persistence / export

- Persists like any element; the wire format treats element `type` as an open
  string, so no schema change is required.
- **Visual exports** (PNG / SVG) render an annotation as its themed circle
  (the note text is not drawn; it's a hover affordance, not page content).

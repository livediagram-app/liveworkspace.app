# Shape markers

A **marker** is a small status glyph shown inside a shape: a traffic-light dot
or a checkbox. It lets a user flag state at a glance (red/amber/green status, a
to-do that's done or not) without adding a separate element.

## Markers

Five markers, plus a **None** option that clears it:

- **Green circle**, **Orange circle**, **Red circle**: filled status dots.
- **Checkbox (unchecked)**: an empty box ("To do").
- **Checkbox (checked)**: a ticked box ("Done").

## Placement + size

- The marker sits **just to the left of the element's text**. When the shape
  has **no label**, it is **centred** in the shape. It composes with the
  existing inline icon (drag-an-icon-onto-a-shape); the marker hugs the label;
  the icon keeps its chosen side.
- **Size** is a `TextSizePreset`: **Scale / Small / Medium / Large** (never a px: the
  [Text Size](../004-interface-design/fonts.md#text-size) slider sizes type, not a marker's dot). `Scale`
  (the default) tracks the element's text size, so the marker grows and shrinks
  with the label; the fixed buckets are small / medium / large dots.
- Self-drawing shapes (`isSelfDrawingShape`: progress, charts, rating, code
  block, checklist and the rest) draw their own content, so they don't show a
  marker.

## Implementation notes

- Data model: `ShapeElement.marker?: ShapeMarker` and
  `ShapeElement.markerSize?: TextSize` (`../packages/model-core/src/shape-marker.ts`
  defines the `ShapeMarker` union + `SHAPE_MARKERS` order).
- Telemetry ([Telemetry + public transparency dashboard](../017-telemetry/telemetry.md)): `track('Element', 'Changed', 'Marker' | 'MarkerSize')`.
- Every export and preview (SVG, PNG, PDF, thumbnails, live images) draws the marker where the canvas does:
  `inlineIconLayout` in `../packages/element-model/src/svg-render-inline-icon.ts` lays out the icon, marker and label as
  one group, at the sizes `inlineMarkerMetrics` gives both. A shape with a marker rasterises from its SVG in a PNG or PDF.

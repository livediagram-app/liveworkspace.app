> **Not in livesites's editor.** A site holds no canvas elements, so the editor neither draws nor edits this. It stays as the rule the stored element, the api, the agents' element tools and the exports keep. See [Not in livesites](../002-project-scope/not-in-livesites.md).

# Multi-point line / polygon tool

A click-to-place vertex tool that fills the geometry gap left by the fixed shape kinds: clean irregular regions (zones on an architecture diagram, floor plans, highlighted areas) and straight multi-segment polylines.

## Model

A committed polygon **is a `FreehandElement`**: normalised `points`, `closed` flag, everything inherited (selection, resize, rotate, lock, layers, theming via `strokeColor`/`fillColor`, history, sync, export). No new element type and no new fields: a polygon is just a freehand whose points happen to be sparse straight-line vertices.

One rendering nuance: freehand paths are smoothed through `catmullRomToBezierPath`, which would round off deliberate corners. Both renderers (canvas `FreehandSvg`, headless `svgFreehandShape`) therefore render **straight `M/L` segments when the element has ≤ some vertex-count heuristic?** No: heuristics drift. Instead the element carries one new optional field:

```ts
straightEdges?: boolean; // true = render M/L segments, no Catmull-Rom smoothing
```

Set by this tool at commit; absent on other freehand elements (an imported or older stroke). Both renderers branch on it: `straightEdges` draws `M/L` segments, anything else goes through the same `catmullRomToBezierPath` smoothing, so an export draws a pen stroke with the curve the canvas shows. A freehand of fewer than two points draws nothing on either. Wire validation accepts the optional boolean.

## Telemetry

`track('Element', 'Added', 'Polygon')` for closed commits, `track('Element', 'Added', 'Polyline')` for open ones.

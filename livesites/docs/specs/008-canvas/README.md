# Canvas

A site holds no canvas elements, so livesites's editor has none of the canvas on screen ([Not in livesites](../002-project-scope/not-in-livesites.md)). These specs hold for the stored element model: the api, the agents' element tools, the exports and the shared pickers.

Follow the references below only as needed; never upfront.

- ./canvas-and-palette.md - when working on Canvas and palette: The canvas and its palette strip: canvas tools, the Pages palette, the element kinds, rich-text labels
- ./arrow-anchors.md - when working on Arrow anchors and auto-rebind: The sixteen anchor ids, the anchors each shape offers and where they sit, outline projection, the creation anchor, the converging fan, and the auto-rebind that moves an end to the facing side (same position class) only when its drawn path runs through a shape, plus same-side crossing swaps
- ./blueprints/README.md - when implementing a canvas spec that has a blueprint (arrow anchors, labels, corner radius, finish)
- ./layout-cleanup.md - when working on Auto Layout, the graph layout the agents' `layout` operation runs: fewer crossings, long-edge lanes, neighbour placement, flow-face anchors, two-bend angled lines
- ./arrow-to-arrow.md - when working on Arrow-to-arrow connections: Snap an arrow endpoint to evenly-spaced points along another arrow's line
- ./polygon-tool.md - when working on Multi-point line / polygon tool: Click-to-place vertex tool committing a FreehandElement with `straightEdges` (no Catmull-Rom smoothing): click near start closes + fills, double-click/Enter finishes open, Backspace removes last vertex, Escape cancels
- ./element-shadows.md - when working on Element shadows: A Shadow category in the element style menu (shapes / stickies / images / link cards): preset tiles (None / Soft / Drop / Lifted / Hard) with hover preview + Offset X/Y, Blur, Opacity sliders on the debounced one-undo-step policy; fixed ink colour, numeric `shadow` field, box-shadow or drop-shadow() per wrapper transparency, feDropShadow defs for export parity, copied by the format painter
- ./arrow-route-behind.md - when working on Arrows pass behind intervening boxes: Arrows break around unrelated boxes they cross (default on, `routeBehind: false` opts out): an SVG mask punches margin-inflated holes per crossed box, frames/text/endpoint-owners never cut, hit band stays unmasked, per-arrow toggle in the Line section; every export draws the same gaps
- ./arrow-labels.md - when working on Arrow labels: labels sit on the line with a knockout gap, wrap to a width set by the arrow shape, fall beside the line when too short; export matches
- ./element-indicators.md - when working on Element indicators: the link / note / action / comment marks on an element; Top (default, centred on round shapes), Footer or Off, placed inside any shape's outline with a pip fallback
- ./corner-radius.md - when working on corner presets and how a corner is drawn: None / Small / Medium / Large / Full, never more than a quarter of the shorter side (Full exempt), one shared `cornerRadiusPx` for canvas, exports and hit outlines; where corners are set
- ./quick-style-panel.md - when working on the swatch colours a tab stores
- ./canvas-performance.md - when a change touches how the canvas renders or reacts to a gesture: the budget, the reference board, and the rules that keep cost following what a gesture touches
- ./drag-preview.md - when working on how a move, resize or reshape draws while it lasts, writes on release, and shows live to collaborators
- ./finish.md - when working on Finish: the Flexible / Professional / Sketch / Marker drawing style of a tab and its elements (element follows its tab unless set), what each changes, where it is set, roles
- ./accent-edge.md - when working on Accent edge: A coloured bar along the left, top or bottom of a box shape (square, stadium, card), clipped to its outline, set from Border, drawn the same in every export
- ./highlighter.md - when working on Highlighter: Wide semi-transparent marker stroke, in no page kind's palette (a site's existing highlights load and restyle): a FreehandElement with `pen: 'highlighter'` (multiply blend, marker yellow), no shape recognition, no close-to-fill; not a selection mode (no panel)
- ./template-quality.md - when working on a template's look: every template scored out of 10 on the shared guide (pass 8.5), read for sites of pages (first page, each page, light and dark), white template paper in dark, and the tests that keep it there

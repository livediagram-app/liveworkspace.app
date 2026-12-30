# Canvas blueprints

> Blueprints here that name `apps/live/components/canvas`, the palette, the page panel or `canvas-motion.css` describe the
> canvas editor the fork came with, gone from livesites ([Not in livesites](../../002-project-scope/not-in-livesites.md)). What they say
> of `packages/`, the api and the exports holds.

Follow the references below only as needed; never upfront.

- ./arrow-anchors.md - when implementing or changing anchors, outline projection, the creation anchor, the fan, or the auto-rebind and its swaps
- ./arrow-labels.md - when implementing or changing arrow label layout, wrap, knockout, or the label editor
- ./corner-radius.md - when implementing or changing how a corner preset is drawn (`cornerRadiusPx`, the quarter cap)
- ./canvas-performance.md - when implementing or changing the gesture store, element view stability, the element grid, the Map's settled drawing, or the performance probe
- ./viewport-store.md - when implementing or changing where the pan and zoom live, or who renders for a pan or zoom
- ./selection-store.md - when implementing or changing where the selection lives, who re-renders on a selection change, or the canvas boundary
- ./tidy-up.md - when implementing or changing Auto Layout's tidy profile or its cost
- ./finish.md - when implementing or changing finishes: resolution, Professional fallbacks, sketch strokes, hatching, sketched arrowheads, the Finish menu and dialog tab
- ./accent-edge.md - when implementing or changing the accent edge: kinds, geometry, colour, the Border row or its export
- ./text-styles.md - when implementing or changing the Write text styles, their tiles and placement, or the Text menu's Text Style
- ./DEFAULTS.md - when a canvas blueprint applies a default the spec leaves open
- ./COMPLETENESS.md - when checking which completeness categories a canvas blueprint covers

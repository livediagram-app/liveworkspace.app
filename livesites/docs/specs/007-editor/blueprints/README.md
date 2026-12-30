# Editor blueprints

> Blueprints here that name `apps/live/components/canvas`, the palette, the page panel or `canvas-motion.css` describe the
> canvas editor the fork came with, gone from livesites ([Not in livesites](../../002-project-scope/not-in-livesites.md)). What they say
> of `packages/`, the api and the exports holds.

Follow the references below only as needed; never upfront.

- ./appearance.md - when implementing or changing light / dark / system appearance, its boot script or the Dark Reader lock
- ./pages-mode.md - when implementing or changing pages: the page model and its parsing, page kinds and adding a page, sizes, backgrounds, the page panel, layouts, page edits, the page navigator, snapping, re-fit, pagination and page export
- ./wireframe-pages.md - when implementing or changing wireframe pages: devices and their geometry, the safe area, the device frame and its looks, the Frame popover, device edits and re-fit, wireframe layouts and their fit, and framing
- ./load-recovery.md - when implementing or changing the load watchdog, the self-healing reload, the offline-store and session-token limits, the diagnostics report, the browser repair or its kept list
- ./bulk-create.md - when implementing or changing Bulk Create: its data, fields, the row into elements, the pages edit, the run, preview, chips, export, and the relay too large for the room
- ./ui-scale.md - when implementing or changing the UI scale preference, its resolver, or how a scaled surface converts screen px
- ./DEFAULTS.md - when an editor blueprint applies a default the spec leaves open
- ./COMPLETENESS.md - when checking which completeness categories an editor blueprint covers

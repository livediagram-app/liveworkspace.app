# Highlighter

A wide, semi-transparent freehand marker stroke, for calling attention to things during a review (circling a region, underlining a label), not for sketching shapes: it has none of the Pencil's shape-recognition or close-to-fill behaviours.

## Not in the palette

No page kind's palette offers a Highlighter ([Pages mode](../007-editor/pages-mode.md) "The palette's kind"), and Search offers only what the current page's palette offers ([Canvas and palette](canvas-and-palette.md) "Search panel"), so livedesign has no way to start a highlight. A highlight a design already holds, or one that arrives another way (pasted from another board, written by an agent), is a full element: it loads, renders, selects, restyles and exports as below. A logo page draws with its Pen, Pencil and markers instead ([Drawing tools](../023-draw-mode/drawing-tools.md)).

## Model

A highlighter stroke **is a `FreehandElement`** with one optional field:

```ts
pen?: 'highlighter'; // absent = ordinary pencil sketch
```

No new element type. The stroke reuses the freehand pipeline end to end: normalised `points`, RDP simplification, bbox, history, sync, layers, eraser, export. `closed` is always `false` for highlighter strokes (no auto-close, no fill). Wire validation (`../packages/design-model/src/validate.ts`) accepts the optional literal. `penWidth?: number` (wire-validated 1..100) carries the stroke's width when it is not the default 14 px (Thin or Bold, an earlier Strength setting, imported highlighter ink).

## Visual treatment

Both renderers (the canvas `FreehandSvg` and the headless `svgFreehandShape` used by share thumbnails and the MCP render) apply the same recipe when `pen === 'highlighter'`:

- **Stroke width**: a wide round stroke (`penWidth ?? 14` px, `vector-effect: non-scaling-stroke`), ignoring the `strokeWidth` border presets (they only reach hairline widths).
- **Round caps + joins**, never dashed, never filled.
- **Translucency**: `stroke-opacity: 0.45` plus `mix-blend-mode: multiply`, so text and shapes underneath stay legible and overlapping strokes darken like a real marker. This is part of the pen recipe, independent of the user-facing `opacity` field, which still composes on top.
- **Colour**: its own `strokeColor` (marker yellow, `#fde047`, unless restyled) regardless of theme; recolourable from the Quick Style bar or the context menu's Colours category like any element. The theme's `elementStroke` is deliberately not used: a highlight keeps its colour until someone changes it.

## Settings: the Quick Style bar

A highlight's colour and width live in the [Quick Style bar](quick-style-panel.md), as a marker's do ([Drawing tools](../023-draw-mode/drawing-tools.md)): two rows, **Highlighter colour** and **Highlighter width**, inline in the desktop sidebar (on a phone, the Appearance rows **Highlighter**, its icon a chip of the colour in force, and **Thickness**, its icon a line of the width in force, each opening its row in a sheet). Two rows:

- **Highlighter colour**: five marker swatches, **Yellow** (`#fde047`, the default), **Green** (`#86efac`), **Pink** (`#f9a8d4`), **Blue** (`#93c5fd`), **Orange** (`#fdba74`). Fixed hexes, not theme colours: a highlight that changed colour with the theme would stop reading as one. The row ends with **More colours**, opening the [colour picker](../004-interface-design/colour-picker.md) with the soft standard colours, Custom colours and **Add a custom colour** (four coloured dots).
- **Highlighter width**: **Thin** (8 px), **Medium** (14 px, the default), **Bold** (22 px), each drawn as a preview of its band.

The rows show while one or more unlocked highlight strokes are selected, and restyle them (`strokeColor`, `penWidth`; Medium clears `penWidth`), one undo step per choice. A choice is marked only when every selected highlight shares it. In a mixed selection its rows sit before the rows for everything else and touch only the highlights; nothing else is counted. A stroke whose colour or width matches no option (recoloured from the context menu, imported) marks none. With no highlight selected there are no Highlighter rows. Nothing here is stored except on the strokes themselves.

**Width is a bar-only setting.** The context menu offers a highlight's colour (Colours) but not its width; the bar holds both, as it holds a marker's width. This is a deliberate exception to the bar's "the menu stays complete" rule, scoped to the highlighter's two rows.

## Not a selection mode

`'highlighter'` is not on the editor's `CanvasTool` union, not in the tool dropdown, and not a `SelectionMode` (`../packages/model-core/src/selection-mode.ts`).

## Everything else is inherited

Selection, move/resize (non-scaling stroke keeps the marker width), rotation, lock, layers, duplicate, copy/paste, undo, realtime sync, and the eraser's bbox hit-testing all treat it as the freehand it is (the Eraser Panel's "Drawings only" filter covers marker strokes too). The element display name (`element-names.ts`) reads "Highlight" instead of "Sketch" when the pen field is present.

## Telemetry

A highlight is reported as `Highlighter` wherever an element's telemetry type is read (`element-telemetry.ts`). A Quick Style choice on selected highlights fires `Element·Changed·QuickStroke` (colour) or `Element·Changed·QuickStrokeWidth` (width), the bar's existing tokens. There is no `Canvas·Used·Highlighter`: it is not a mode.

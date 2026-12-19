# The Shapes gallery's groups: blueprint

Derived from [Palette top-level categories](../palette-top-level-categories.md) "The Shapes gallery's groups" and
[Canvas and palette](../../008-canvas/canvas-and-palette.md) "Shapes category". Work Trackers 1965 and 1970 (Network
dropped for the Icons gallery, Entity Relationship renamed Entities).

| File                                                                                | Role                                                                                           |
| ----------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------- |
| `../packages/workbench/src/components/palette/shapes-sides.ts`                      | `SHAPES_SIDE_DEFS`: each group's name, glyph, listed ids (own and shared) and own-id prefix    |
| `../packages/workbench/src/components/palette/PreviewGalleryTab.tsx`                | Search over each tile once; a hit grouped under the first group holding it                     |
| `packages/document/src/notation-variants.ts`                                        | `applyNotationVariant`: the UML and ER tiles' variants on existing kinds                       |
| `packages/document/src/connector-looks.ts`                                          | `ConnectorFlow`, `CONNECTOR_LOOKS`: BPMN's flows and the UML and ER connectors as arrow fields |
| `packages/document/src/shape-variants.ts`                                           | The variant chain: C4, BPMN, notation, then shared                                             |
| `apps/editor/components/palette/tile-defs/notation-tiles.tsx`                       | The `uml:`, `erd:` and `arch:` tiles                                                           |
| `apps/editor/components/palette/palette-layouts.ts`                                 | Diagram's Shapes: its shapes, BPMN, the notation tiles and the shared tiles they borrow        |
| `../packages/icons/src/icon-catalog-3.ts`, `../packages/workbench/src/lib/icons.ts` | The new line-art icons and their place in the Computing group                                  |

## Domain and naming

| Term         | Identifier                          | Meaning                                                                                  |
| ------------ | ----------------------------------- | ---------------------------------------------------------------------------------------- |
| Group (side) | `ShapesSide`, `SHAPES_SIDE_DEFS`    | One notation down the rail                                                               |
| Own tile     | `prefix`                            | A tile whose id starts with the group's prefix; a notation group needs one to be offered |
| Shared tile  | an id in `tiles` without the prefix | A tile another group also shows, the same `PaletteTileDef`                               |
| Flow         | `ConnectorFlow`                     | A connector tile's look, spread onto the arrow it arms                                   |

## Behaviour and state

- **Grouping.** `shapesBySide(tiles)` returns, for each def in rail order, every palette tile it holds (`tiles`
  lists it, or its id has the def's `prefix`), Other also taking every tile no def holds. A def with a `prefix` is
  offered only when one of the palette's tiles has that prefix; a def without one when it holds any tile. A group's
  tiles are sorted by their place in `tiles`, the rest after in the given order. The same tile object goes into every
  group that holds it.
- **Search.** `PreviewGalleryTab` searches the groups' items once each (by id, first seen), and groups a hit under
  the first group holding it, so the rail's counts and the result list agree. The footer names a hovered tile while
  the open group holds it.
- **Placing.** A notation tile's `{ type: 'shape', kind, variant }` runs the chain `applyC4Variant`,
  `applyBpmnVariant`, `applyNotationVariant`, then the shared one; `applyNotationVariant` returns null for another
  variant or another kind. Architecture's icon tiles are `{ type: 'icon', iconId }`; their glyph is the
  catalogue's own (`CatalogIconThumb`).
- **Connectors.** A connector tile's `{ type: 'arrow', flow }` arms the arrow intent; `CONNECTOR_LOOKS[flow]` is
  spread onto the drawn arrow (`buildDrawnArrow`) and onto one pinned from a selected shape (`connectArrowTo`). A tile
  is pressed when the armed intent's flow is its own.

## Data and persistence

No new field and no new kind: every tile writes fields the model already validates (`entityFields`, `colorPreset`,
`borderRadius`, `aspectLocked`, `iconId`, arrow head shapes and `strokeStyle`). The remembered group stays
`palette:shapes-side`; a stored side this build does not know opens Basic, as a stored `network` does since Work
Tracker 1970. Documents holding icons placed from the old Network group are untouched: the icons are the catalogue's.

## Performance and limits

Grouping is a pass over the palette's Shapes tiles per group (eight groups, under a hundred tiles), done when the
gallery renders. The gallery's unseen sizers lay out every group once, as before. Icon tiles read the icon catalogue
the editor loads on mount, showing the placeholder glyph until it lands.

## Testing

`shapes-sides.test.ts` (workbench): order, offering by own tile, shared tiles in each group as the same object,
Other's catch-all. `shapes-gallery.test.ts` (each editor): every group offered has shapes, every tile is in at least
one, and a tile in several is one definition. `notation-variants.test.ts`: every variant places its kind and fields.
`connector-looks.test.ts`: every flow's look uses heads the canvas draws. `palette-tile-defs.test.tsx` covers the new
tiles' names and glyphs.

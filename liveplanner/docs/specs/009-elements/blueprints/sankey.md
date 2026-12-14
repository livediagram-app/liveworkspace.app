# Sankey diagram: blueprint

Derived from [Sankey diagram](../sankey.md). The spec decides; this file only adds engineering precision.

Scope, by file:

| File                                          | Role                                                                                   |
| --------------------------------------------- | -------------------------------------------------------------------------------------- |
| `packages/project/src/retired-sankey.ts`      | `dropRetiredSankeys`: a stored `sankey` element dropped, arrow ends pinned to it freed |
| `packages/project/src/stored-elements.ts`     | `migrateStoredElements` runs `dropRetiredSankeys` first, over the whole list           |
| `packages/project/src/element-fields.ts`      | `PLAN_DATA_SHAPE_FIELDS`: the shared `DATA_SHAPE_FIELDS` without the `sankey*` fields  |
| `packages/project/src/retired-sankey.test.ts` | The tests below                                                                        |

## Domain and naming

- The retired kind is the string `'sankey'`, matched on `type === 'shape'`. It is no member of `ShapeKind`, so the
  match reads `el.shape` as a string.

## Behaviour and state

- `dropRetiredSankeys(elements)`: when no element is a Sankey, returns `elements` itself. Otherwise returns the
  elements without every Sankey, passed through the shared `freeDanglingEnds(kept, elements)`
  (`@liveworkspace/element-model/arrow-free-ends`): an arrow end (`pinned` or `on-arrow`) naming an element no longer
  in the list becomes `{ kind: 'free', x, y }` at the point it resolved to over the original list.
- It runs in `migrateStoredElements`, before `migrateStoredElementsUnsettled`. It is not in the unsettled pass:
  `normaliseElement` runs that on ONE element and reads its first result, so a drop there would leave it nothing.
  An agent's Sankey is refused by the Plan-kind check instead ([Edit operations](../../024-agents/edit-operations.md)).

## Data and persistence

- Nothing is written back on read: the drop is a read-time migration, like the others in `stored-elements.ts`. The
  next save of the tab stores it without the Sankey.

## Errors and edge cases

- A malformed incoming tab that makes a migration throw is handed back unchanged for validation to refuse
  (`readableOr` in `stored-tab.ts`), as for every other migration.

## Testing

`retired-sankey.test.ts`:

- a stored tab with a Sankey loads through `migrateStoredTab` without it and passes `isValidTab`;
- an arrow pinned from a box to the Sankey keeps its pinned box end, and its Sankey end is free at the Sankey's west
  anchor;
- an incoming tab (`migrateIncomingTab`) drops it too;
- a list with no Sankey comes back as the same array.

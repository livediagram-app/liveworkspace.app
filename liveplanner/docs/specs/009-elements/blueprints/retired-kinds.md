# Diagram kinds Plan has no: blueprint

Derived from [Diagram kinds Plan has no](../retired-kinds.md). The spec decides; this file only adds engineering
precision.

Scope, by file:

| File                                         | Role                                                                                                       |
| -------------------------------------------- | ---------------------------------------------------------------------------------------------------------- |
| `packages/project/src/retired-kinds.ts`      | `RETIRED_KINDS` and `dropRetiredKinds`: retired kinds dropped, arrow ends freed, flowchart fields stripped |
| `packages/project/src/stored-elements.ts`    | `migrateStoredElements` runs `dropRetiredKinds` first, over the whole list                                 |
| `packages/project/src/stored-tab.ts`         | `migrateStoredTab` runs `migrateStoredElements`; no diagram-key or stack settling                          |
| `packages/project/src/element-fields.ts`     | `PLAN_DATA_SHAPE_FIELDS`: the shared `DATA_SHAPE_FIELDS` without the retired kinds' fields                 |
| `packages/project/src/retired-kinds.test.ts` | The tests below                                                                                            |

## Domain and naming

- The retired kinds are the strings in `RETIRED_KINDS`, matched on `type === 'shape'`. None is a member of
  `ShapeKind`, so the match reads `el.shape` as a string.
- The flowchart's fields are `flowchartId`, `flowDirection` and `flowLaneId`; no `ShapeElement` field names them.

## Behaviour and state

- `dropRetiredKinds(elements)`: when no element is of a retired kind and none carries a flowchart field, returns
  `elements` itself. Otherwise returns the elements without every retired one, each kept shape stripped of the
  flowchart fields, passed (when anything was dropped) through the shared `freeDanglingEnds(kept, elements)`
  (`@liveworkspace/element-model/arrow-free-ends`): an arrow end (`pinned` or `on-arrow`) naming an element no longer
  in the list becomes `{ kind: 'free', x, y }` at the point it resolved to over the original list.
- It runs in `migrateStoredElements`, before `migrateStoredElementsUnsettled`. It is not in the unsettled pass:
  `normaliseElement` runs that on ONE element and reads its first result, so a drop there would leave it nothing.
  An agent's retired kind is refused by the Plan-kind check instead ([Edit operations](../../024-agents/edit-operations.md)),
  and the MCP's normaliser coerces an unknown kind to a square.

## Data and persistence

- Nothing is written back on read: the drop is a read-time migration, like the others in `stored-elements.ts`. The
  next save of the tab stores it without them.
- A stored tab's `tagColours`, and a stored element's other retired fields on a kept kind, are left as stored and
  read by nothing.

## Errors and edge cases

- A malformed incoming tab that makes a migration throw is handed back unchanged for validation to refuse
  (`readableOr` in `stored-tab.ts`), as for every other migration.
- A `check` delta (the retired checklist tick) falls to `applyElementDelta`'s default and changes nothing; the
  collaboration ledger records none.

## Testing

`retired-kinds.test.ts`:

- a stored tab holding an element of each retired kind loads through `migrateStoredTab` without them and passes
  `isValidTab`;
- an arrow pinned from a box to a retired element keeps its pinned box end, and its other end is free where it was
  drawn;
- a shape with the flowchart's fields keeps its place without them;
- an incoming tab (`migrateIncomingTab`) drops them too;
- a list with none of them comes back as the same array.

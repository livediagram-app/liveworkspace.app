# Sankey diagram

**Plan has no Sankey diagram.** A Sankey (flows between named nodes, each band as wide as the amount it carries)
is a diagramming element of the other liveworkspace apps; a Plan tab is a Board, Sheet, Dashboard or Form, and none of
them places, edits or draws one.

So `sankey` is no shape kind of liveplanner's:

- `ShapeKind` and the runtime `SHAPE_KINDS` set leave it out, and `ShapeElement` carries none of the `sankey*` fields.
  The shared field lists (`DATA_SHAPE_FIELDS`) are taken without them, so an edit operation's `set` names none.
- Nothing makes one: no palette tile, menu, template, agent element kind (the edit operations take only the Plan kinds,
  [Edit operations](../024-agents/edit-operations.md)) or clipboard (a paste reads only the `liveplanner.elements`
  payload).
- Nothing edits or draws one: no Flows dialog, menu section, animation tiles, Show Me tour or help article, and the
  export, thumbnails and the agents' text views (outline, find, diff, content summary) know nothing of it.

The Sankey's shared code (`@liveworkspace/element-model`'s `sankey-*` modules, the workbench's Flows dialog parts)
stays in `packages/` for the products that use it; liveplanner imports none of it.

## Stored Sankeys

A tab that holds an element of kind `sankey` still loads. Wherever stored elements come in (the api's tab read and
thumbnail render, the offline store, a file import, a peer's tab, a paste) the stored-element migrations drop it
first (`dropRetiredKinds`, `packages/project/src/retired-kinds.ts`, with every other
[diagram kind Plan has no](retired-kinds.md)), before validation reads the tab. An arrow end
pinned to the dropped diagram is freed where it was drawn, so the arrow stays put rather than naming an element that is
gone; its other end is left as it was. A tab with no Sankey passes through unchanged (the same array).

# Diagram kinds Plan has no

**Plan has none of the diagram kinds.** liveplanner was forked from a diagram editor, and its model once kept that
editor's element kinds: mind maps, flowcharts, sequence diagrams, entities, cards, concept graphics and the rest. A
Plan tab is a Board, Sheet, Dashboard or Form ([Plan tabs](../026-plan/plan-tabs.md)), and none of them places,
edits or draws one, so they are retired entirely: no shape kind of liveplanner's names them.

## The retired kinds

The set is `RETIRED_KINDS` in `packages/project/src/retired-kinds.ts`:

- **Diagrams that lay themselves out**: `mind-node` (mind maps and org charts), `lane`, `entity`, `sequence`,
  `sankey` ([Sankey diagram](sankey.md)), `stack`, `boundary`.
- **Diagram nodes and the marks that attach to them**: `card`, `callout`, `badge`, `step`, `pointer-note`,
  `diagram-key`, `portal`, `tab-window`.
- **Concept graphics**: `layer-stack`, `pyramid`, `cycle`, `hub`, `onion`, `chevrons`, `timeline-rail`.
- **Web components**: `banner`, `stat-row`, `process`, `site-header`.
- **Data shapes with no sheet behind them**: `code-block`, `checklist`, `legend`, `rating`, `progress-bar`,
  `progress-ring`, `page`.
- **Collaboration panels**: `temperature` (the temperature check), `decision` (the decision record).

Two things that were never kinds of their own go with them:

- **The flowchart**: ordinary shapes tagged with `flowchartId`, `flowDirection` and `flowLaneId`. No shape carries
  those fields any more.
- **Tag colours**: the tab's `tagColours`, a card tag mapped to a colour. Plan has no card tags, so the tab field is
  gone and a stored one is ignored.

## Nothing makes, edits or draws one

- `ShapeKind` and the runtime `SHAPE_KINDS` set leave every retired kind out, and `ShapeElement` carries none of
  their fields, so validation checks none and an edit operation's `set` names none.
- Nothing makes one: no palette tile, menu, template, agent element kind (the edit operations take only the Plan
  kinds, [Edit operations](../024-agents/edit-operations.md)) or clipboard (a paste reads only the
  `liveplanner.elements` payload). An off-vocabulary kind an agent hands the MCP's element normaliser is coerced to
  a square, as any unknown kind is.
- Nothing edits or draws one: no menu section, dialog, face, growth gesture, animation, tour or help article, and
  the export, thumbnails and the agents' text views (outline, find, diff, content summary) know nothing of them.
- The checklist's realtime `check` delta and the collaboration ledger's ticks are gone with the checklist.
- A Participant adds stickies, text and images only: the mind-map branches and flowchart steps a Participant could
  once grow are gone ([Share roles](../013-workspace/share-roles.md)).

The shared code these kinds were built on (`@liveworkspace/element-model`, the workbench's parts) stays in
`packages/` for the products that use it; liveplanner imports none of it for them.

## Stored ones

A tab that holds an element of a retired kind still loads. Wherever stored elements come in (the api's tab read and
thumbnail render, the offline store, a file import, a peer's tab, a paste) the stored-element migrations drop it
first (`dropRetiredKinds` in `migrateStoredElements`), before validation reads the tab:

- An arrow end pinned to a dropped element is freed where it was drawn, so the arrow stays put rather than naming an
  element that is gone; its other end is left as it was.
- A shape carrying the flowchart's fields keeps its place and look, the fields taken off: it stays the plain shape
  it is drawn as.
- A tab with none of them passes through unchanged (the same array).

Nothing is written back on read; the next save of the tab stores it without them.

## What Plan keeps

- **The Plan kinds**: `plan-board`, `plan-card`, `plan-view`, `plan-sheet` and the `bar-chart`, `line-chart` and
  `pie-chart` a Sheet or Dashboard draws.
- **The collaboration marks** `session-button`, `picker`, `comment-pin` and `action-card`: Plan never places one,
  but they are tied to the session tools, comment threads and assigned actions Plan's collaboration runs on, so
  they are kept until that machinery is separated from them.
- **Plain geometry**: the basic shapes, `actor`, `final-state`, `frame`, the device frames, `icon` and `sticker`,
  drawn by the shared geometry table with no model of their own.
- **The other element types** (text, sticky, table, image, freehand, arrow, annotation, link card, video): plain
  elements, not diagram kinds.

# Undo with others: blueprint

Derived from [undo-with-others.md](../undo-with-others.md). The spec decides; this file only adds engineering precision.
Paths are relative to the repository root.

| File                                                       | Role                                                                            |
| ---------------------------------------------------------- | ------------------------------------------------------------------------------- |
| `packages/element-model/src/peer-change.ts`                | `peerChange`, `withPeerChange`: one element's change, and it on an older copy   |
| `packages/element-model/src/table-change.ts`               | `tableChange`, `withTableChange`: the same for a table's grid                   |
| `packages/element-model/src/table-tracks.ts`               | Which row and column is which between copies of a table                         |
| `packages/workbench/src/lib/follow-tables.ts`              | `followTables`: the same from each state of the tabs to the next                |
| `packages/model-core/src/three-copies.ts`                  | `slotsOf`, `settled`: a list and a value of three copies put together           |
| `packages/article/src/article-peer-ops.ts`                 | `articleOpsOnSnapshot`: a peer's article ops for an older copy of the article   |
| `livesites/packages/design/src/site/site-change.ts`        | `siteWithChange`: a peer's whole site for an older copy of it                   |
| `packages/workbench/src/lib/peer-element-ops.ts`           | `createPeerElementOps`: a tab's ops, bound to a product's merge and apply       |
| `packages/workbench/src/lib/remote-op-log.ts`              | The undo history: applies the ops to a snapshot, and knows what a step left     |
| `packages/workbench/src/hooks/editor/useUndoLeftNotice.ts` | The toast: `useUndoLeftSignal` in the history hook, `useUndoLeftNotice` by Undo |
| `packages/editor-suites/src/undo-with-others-suite.ts`     | The two-person suite every product runs over its own history and room ops       |

Each product binds it in its `room-op-apply.ts`: `remoteRoomOp(op, base)` for an op, `remoteTabOp(op, base)` for a whole
tab, and `peerElements.wholeTabs` for its `useRoomResync.ts`. Its `historyCommit` hands `stacksAfterStep` the new tabs.

## Interfaces and contracts

- **The base** is the save baseline as it was before the op (`saveBaseline.tabs.current`), which is what everyone had:
  this editor's unsaved edits are not in it. For an element this editor is writing, it is the element as it was before
  that write ([two-people-one-element](two-people-one-element.md)). The change is `peerChange(base element, merge(base element, incoming))`.
- `peerChange(before, after, quiet?, named?)`: `null` for another `type`, which is taken whole. Otherwise `steps`, each a
  group of fields with their values before and after, and `table`. `quiet` are `LIVE_ELEMENT_FIELDS`: applied, never told.
  `named` are the fields of a room `patch` (a Participant's change), set even where the base holds them already.
- `withPeerChange(mine, change, leave)`: for each step, nothing when `mine` has the new values; otherwise the new values,
  with `leave(field, mine's)` when `mine` did not hold the values from before. `mine` itself when nothing changes.
- An op with a `run` is always applied to a snapshot through the run, alone or with its neighbours, so `items` may carry
  the change. A run still walks the tab once.
- An update with no base element is taken whole, as before. A patch with none is applied alone, as before.

## Behaviour and state

- **Groups** (`FIELDS_TOGETHER`): the box (`x`, `y`, `width`, `height`, `textScale`, a path's `nodes`, `subpaths` and
  `closed`, a stroke's `packedPoints`, `attachedTo`, `attachAt`, `pointerAnchor`, `pointerTip`, `roomOutline`,
  `wallEnds`); an arrow (`from`, `to`, `arrowStyle`, the bends, `exactStart`, `exactEnd`); `label` with `richText`; `note`
  with `noteRich`; `code` with `codeLanguage`; each colour with its swatch and pen colour; chart data; Sankey flows and
  nodes; sequence participants and messages; an agenda and where it is; a quiz's options and answer, and its clock;
  `startField` with `dueField`; `swimlaneBy` with `swimlaneField`; a Q&A board's notes and revision; a round and its
  answers; a picture and what was made from it; a link and what was read from it.
- `colorPreset` and `tablePreset` name a look only while every colour is the look's, so a change of any colour by the peer
  leaves them as the peer has them, untold.
- **A table's box**: when the peer's change to it is a greater `height` alone, the growth is added to the snapshot's own
  height and nothing is told. Any other change is the group's.
- **Which row is which** (`table-tracks.ts`): each `cells` array in memory has ids for its rows and columns, kept beside it
  in a `WeakMap`, never stored or sent. Copies handed down from one another share a family, and two copies of one family
  are matched by id alone.
  - The helpers in `element-model/table.ts` note exactly what they did (`keepTracks`).
  - Every other change of the tabs is one step and is followed as it happens (`followTables`): a commit
    (`stacksAfterStep(h, limit, next)`), a tick (`withPresent`), a peer's op (`withRemoteOp`; `tableChange` for the base;
    `wholeTabs` for a whole tab or a resync). An entry of several edits is followed tick by tick.
  - A table put together for a snapshot takes the ids everyone had, else its own, else theirs (`joinTracks`).
  - So nothing depends on which entries the stacks still hold: one dropped at the limit, one without the table, another
    tab, or one the log's limit brought up to date early are all the same.
- **Reading one step** (`placesAfter`), for what no helper noted:
  - Same size: in place. Else, and only for an exact reorder by whole-row or whole-column keys (words, looks and the
    size): one moved past others by the shortest way, rows before columns, then any other order, as many as can staying
    in place. One changed cell is never a reorder and is settled by one pass.
  - Another count: lined up in order by the fewest edits (one for each that came or went, one for each cell written in a
    new one, one for each cell changed in one that stayed), in place first on a tie. Rows are known by their words alone
    where columns came or went too; columns are compared over the rows that stayed. Past 100,000 cells compared, equal
    ends are set aside first, then pairs go by place.
  - Two copies of no common family, which the editors never make, are read as one step.
- **Putting three together** (`slotsOf`): the snapshot's order, unless the peer moved any; what the peer removed is out;
  what was added here since is out unless the peer wrote a word in it; what either added goes after the one before it in
  its own copy. A row or column brought back or kept this way has the cells it has in the peer's table.
- **A row's height** both changed is told only where the peer changed none of its words: otherwise it grew to fit.
- **Telling** (`leftAsIs`): a snapshot remembers what it gave up, by the change object and the part, with the value it
  held (`givenUpBy`, kept with its log position when the log's limit brings it up to date early, and void once that snapshot
  is pushed again). A step is told when a part it gave up was not
  also given up, with the same value, by the snapshot stepped to before it on that side (`met`): then another step made
  that edit. Two orders are the same when the rows both hold
  stand in one (`HeldOrder`), and a removed row gave up nothing new when each cell, look and size it held otherwise than
  everyone was held so before (`HeldCells`). `leftAsIs` is a new object each time; cleared by the next step.

## Errors and edge cases

- A whole-`tab` op and a resync put the snapshot's own edits back over the peer's tab field by whole field. `underSnapshot`
  then puts what the peer changed into each such element again (and `sitesUnderSnapshot` into a site). A table's grid is
  taken whole from the snapshot for that, never half from each side.
- An element gone from a snapshot, or deleted by the peer, is a no-op for an update, as on screen.
- livediagram's Q&A board keeps the newer `qaRev` on a snapshot too (its `applyElementOps`).

## Performance and limits

- On arrival: one element found and compared, never the page. A changeset indexes the tab once.
- On a restore: at most `REMOTE_OP_LOG_LIMIT` (500) changes, one walk of the tab for a run.
- The two-person suite holds an arriving edit of a 1,000-cell table to 3 ms of CPU, and an undo under 500 of
  them, on a tab of 2,001 elements with a row added in between, to 1,000 ms. CPU time measured with 50 undo steps held: a
  typed cell arrives in 0.03 ms in a 200-cell table and 0.06 ms in one of 1,000 cells, a row added at the top in 0.08 ms and
  0.6 ms; undo under 500 ops in 7 ms. `table-change.test.ts` holds one change to a
  50,000-cell table whose rows must be matched to 150 ms.

## Testing

- `undo-with-others-suite.ts`, bound in every product's `hooks/canvas/*.with-others.test.ts`: a different cell, the same
  cell, several undos, rows and columns added and removed by each, resizes, a cell's look, a whole tab, moves and
  colours, a deleted element, a cancelled drag, a changeset, a patch, and the CPU budgets.
- `room-op-undo.test.ts` in livedocuments, liveknowledge (an article's table) and livesites (a site);
  livediagram's `participant-undo.test.tsx` (a Participant's cell); `save-over-newer-suite.ts` (a resync).
- `remote-op-log.tables.test.ts` plays 1,200 seeded histories of two people in one table of few words against an exact
  model with ids (`table-undo-model.test-support.ts`): every undo and redo gives the exact table, every word the other
  person wrote stays in its row and column, and nothing is said unless they changed what was taken back.
- `table-tracks.test.ts` holds the reading of one step. `table-change.test.ts` runs 2,000 random pairs of edits: no word the other person wrote is ever lost.
- In the browser: `livediagram/apps/editor/e2e/realtime-undo.spec.ts` (a table), and each other canvas editor's
  `realtime-same-element.spec.ts` (a move).

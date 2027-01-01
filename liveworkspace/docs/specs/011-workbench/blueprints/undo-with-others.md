# Undo with others: blueprint

Derived from [undo-with-others.md](../undo-with-others.md). The spec decides; this file only adds engineering precision.
Paths are relative to the repository root.

| File                                                       | Role                                                                            |
| ---------------------------------------------------------- | ------------------------------------------------------------------------------- |
| `packages/element-model/src/peer-change.ts`                | `peerChange`, `withPeerChange`: one element's change, and it on an older copy   |
| `packages/element-model/src/table-change.ts`               | `tableChange`, `withTableChange`: the same for a table's grid                   |
| `packages/model-core/src/three-copies.ts`                  | `slotsOf`, `settled`: a list and a value of three copies put together           |
| `packages/article/src/article-peer-ops.ts`                 | `articleOpsOnSnapshot`: a peer's article ops for an older copy of the article   |
| `livesites/packages/design/src/site/site-change.ts`        | `siteWithChange`: a peer's whole site for an older copy of it                   |
| `packages/workbench/src/lib/peer-element-ops.ts`           | `createPeerElementOps`: a tab's ops, bound to a product's merge and apply       |
| `packages/workbench/src/lib/remote-op-log.ts`              | The undo history: applies the ops to a snapshot, and knows what a step left     |
| `packages/workbench/src/hooks/editor/useUndoLeftNotice.ts` | The toast: `useUndoLeftSignal` in the history hook, `useUndoLeftNotice` by Undo |
| `packages/editor-suites/src/undo-with-others-suite.ts`     | The two-person suite every product runs over its own history and room ops       |

Each product binds it in its `room-op-apply.ts`: `remoteRoomOp(op, base)` for an op, `remoteTabOp(op, base)` for a whole
tab, and `peerElements` for its `useRoomResync.ts`.

## Interfaces and contracts

- **The base** is the save baseline as it was before the op (`saveBaseline.tabs.current`), which is what everyone had:
  this editor's unsaved edits are not in it, and a peer's update of an element this editor is writing is never applied
  (`own-element-writes.ts`). The change is `peerChange(base element, merge(base element, incoming))`.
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
- **Matching rows and columns** (`matchTracks`): equal ends first, then the same place, then the same words elsewhere (a
  move), then, with as many as before, what is left in order; with more or fewer, the one sharing most words (up to
  10,000 pairs compared), then the one beside the same neighbour. A track's words leave blanks out, so a blank column
  added changes no row. Grids of one size with at most one cell apart are taken as in place.
- **Putting three together** (`slotsOf`): the snapshot's order, unless the peer moved any; what the peer removed is out;
  what was added here since is out unless the peer wrote a word in it; what either added goes after the one before it in
  its own copy.
- **A row's height** both changed is told only where the peer changed none of its words: otherwise it grew to fit.
- **Telling** (`leftAsIs`): a snapshot remembers what it gave up, by the change object and the part, with the value it
  held (`givenUpBy`, kept when the log's limit brings it up to date early). A step is told when a part it gave up was not
  also given up, with the same value, by the snapshot stepped to before it on that side (`met`): then another step made
  that edit. `leftAsIs` is a new object each time; cleared by the next step.

## Errors and edge cases

- A whole-`tab` op and a resync put the snapshot's own edits back over the peer's tab field by whole field. `underSnapshot`
  then puts what the peer changed into each such element again (and `sitesUnderSnapshot` into a site).
- An element gone from a snapshot, or deleted by the peer, is a no-op for an update, as on screen.
- livediagram's Q&A board keeps the newer `qaRev` on a snapshot too (its `applyElementOps`).

## Performance and limits

- On arrival: one element found and compared, never the page. A changeset indexes the tab once.
- On a restore: at most `REMOTE_OP_LOG_LIMIT` (500) changes, one walk of the tab for a run.
- The two-person suite holds an arriving edit of a 1,000-cell table to 3 ms of CPU, and an undo under 500 of
  them, on a tab of 2,001 elements with a row added in between, to 1,000 ms (measured at 214 ms; 0.2 to 0.4 ms an arrival). `table-change.test.ts` holds one change to a
  50,000-cell table whose rows must be matched to 150 ms.

## Testing

- `undo-with-others-suite.ts`, bound in every product's `hooks/canvas/*.with-others.test.ts`: a different cell, the same
  cell, several undos, rows and columns added and removed by each, resizes, a cell's look, a whole tab, moves and
  colours, a deleted element, a cancelled drag, a changeset, a patch, and the CPU budgets.
- `room-op-undo.test.ts` in livedocuments, liveknowledge (an article's table) and livesites (a site);
  livediagram's `participant-undo.test.tsx` (a Participant's cell); `save-over-newer-suite.ts` (a resync).
- `table-change.test.ts` runs 2,000 random pairs of edits: no word the other person wrote is ever lost.
- In the browser: `livediagram/apps/editor/e2e/realtime-undo.spec.ts` (a table), and each other canvas editor's
  `realtime-same-element.spec.ts` (a move).

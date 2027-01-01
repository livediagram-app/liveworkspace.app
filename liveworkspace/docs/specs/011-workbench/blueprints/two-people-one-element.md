# Two people, one element: blueprint

Derived from [two-people-one-element.md](../two-people-one-element.md). The spec decides; this file only adds engineering
precision. Paths are relative to the repository root.

| File                                             | Role                                                                                          |
| ------------------------------------------------ | --------------------------------------------------------------------------------------------- |
| `packages/element-model/src/peer-change.ts`      | `mergeEdits`: one element two people changed since the copy both had                          |
| `packages/element-model/src/table-change.ts`     | `tablePatchNow`: a patch made from the table last drawn, on the table as it is now            |
| `packages/article/src/article-peer-ops.ts`       | `rebaseArticleFlow`: the same for writing; `articleOpsAsSaved`                                |
| `packages/workbench/src/lib/unsaved-edits.ts`    | `createUnsavedEdits`: `rebase`, `wholeTab`, `afterOp`; `rebaseRecord`, `byOps` for tab fields |
| `packages/workbench/src/lib/away-edits.ts`       | `watchRoom`, `sideOf`, `sayEditLeft`: whether the edits here were made without the room       |
| `packages/workbench/src/lib/own-writes.ts`       | `peerOpBeforeOwnWrite`: an op ordered before a write of ours that is still out                |
| `packages/workbench/src/lib/api/tab-stamps.ts`   | `tabsStoredSince`: what was stored between a page's read and its join                         |
| `packages/editor-suites/src/keep-words-suite.ts` | The two-person suite every product runs over its own receiver, save and rebase                |

Each product binds its rules in `rebase-local-edits.ts` and calls them in `room-op-apply.ts` (`remoteRoomOp`,
`remoteTabOp`) and `useRoomResync.ts`.

## Interfaces and contracts

- `mergeEdits(was, mine, theirs, { keep, live, apart }, leave)`. `was` is the element in the save baseline, `mine` the
  one on screen, `theirs` the op's or the one read. With `keep: 'mine'`, my change since `was` goes on `theirs`; with
  `'theirs'`, theirs goes on `mine`, and `leave` is told of each part of mine that gave way. Both are `peerChange` and
  `withPeerChange`, which Undo uses. `live` fields both wrote are theirs; `apart` fields are the caller's.
- `createUnsavedEdits(rules)`: `live`, the `shared` field rules, `rounds`, `settle`, tab `fields` with a merge of their
  own, `byOp` (the field each op kind changes) and `whole` (fields a `tab-meta` carries whole).
- `Side`: `{ keep, leave }`. `MINE_LATER` is live. `sideOf()` is the side now.

## Behaviour and state

- **Away** starts when a joined room drops, or the browser goes offline, and ends when the catch-up replay has been
  applied or a whole resync after that drop is on screen. A tab read again for a refused save inside that time is away
  too; so is the later read of a tab that resync missed.
- **An op for an element this editor is writing** (`isSupersededByOwnWrite`) was ordered before our write. It is merged
  against what our write was made over, kept with the hold and moved on with each such op. It goes into the save baseline
  only while our write has not landed, and is marked `overtaken`, so a save that lands does not put it back on top:
  everyone else ends on our write, and the next save gives them both.
- **A peer's `tab-saved` is not adopted** while a write to that tab is held: the save going out was made over the copy
  before it, and is refused and made again.
- **A notice** is said from a timer, never from inside a state update, which React may run twice: one for everything
  within 1.5 s.

## Joining

`useRoomConnection` asks for `resyncFromServer({ joined: true })` at the first roster. It reads the item's own answer,
which lists its tabs with the time each was last stored, and then only the loaded tabs whose time differs from the copy
shown (`noteTabStamp`, from the tab's read or its save). Nothing stored in between: one request, and no state is set.

## Performance and limits

- An op costs what it did, plus a comparison of the elements it names with the baseline's. With an edit waiting in a
  200-cell table, under 3 ms of CPU in all (`keep-words-suite.ts`).
- Nothing runs per keystroke or per frame. Nothing is stored or sent that was not before.

## Testing

| Rule                                             | Test                                                                            |
| ------------------------------------------------ | ------------------------------------------------------------------------------- |
| Both stay, live; the later of the same cell      | `keep-words-suite.ts`, in all seven products                                    |
| Disconnected: a cell, words, a move, a new shape | the same, and `livediagram/apps/editor/e2e/realtime-keep-words.spec.ts`         |
| Theirs stands after a gap, and it is said        | the same                                                                        |
| No word lost, whatever arrives when              | `keep-words-suite.ts`, 60 seeded histories comparing both screens and the store |
| Joining                                          | `save-over-newer-suite.ts`, in all seven products, and the two e2e specs        |
| Writing                                          | `packages/article/src/article-peer-ops.test.ts`                                 |

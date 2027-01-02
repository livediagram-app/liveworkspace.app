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
| `packages/workbench/src/lib/api/tab-stamps.ts`   | `tabsStoredSince`: what was stored between a page's read and its join; `tabsCopiedSince`      |
| `packages/workbench/src/lib/held-changes.ts`     | `createHeldChanges`: what a room client holds while its socket is down, and what it then says |
| `packages/editor-suites/src/keep-words-suite.ts` | The two-person suite every product runs over its own receiver, save and rebase                |

Each product binds its rules in `rebase-local-edits.ts` and calls them in `room-op-apply.ts` (`remoteRoomOp`,
`remoteTabOp`) and `useRoomResync.ts`. The reading again itself is one copy, `createRoomResync`
(`packages/workbench/src/hooks/collab/useRoomResync.ts`), and the stored tab list it applies is
`packages/workbench/src/lib/resync-tab-list.ts`: a product's `useRoomResync.ts` hands it its rebase, its reads and what
its item keeps beside the tabs, every one required, and `packages/editor-suites/src/room-resync-suite.ts` runs over each.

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

## Held changes

Every room client (`packages/workbench/src/lib/room-client.ts`, and livediagram's, liveplanner's and livehuddle's
`lib/api/room.ts`) keeps one `createHeldChanges` and decides nothing itself.

- **Each op kind is one of three** (`heldAs`; a new kind fails `held-changes-suite.ts` until it is named there). `save`:
  `tab`, `tab-meta`, `el`, `article`, `photo`, `model`, `dashboard-delta`, `tab-saved`, each derived from a tab's save.
  `list`: the item's `*-meta`. `once`: `vote`, `el-delta`, `poll-*`.
- `hold(msg)`, socket down: a `save` op becomes "this tab was saved", one per tab, so a long gap holds no elements. List
  ops become one, their `added` and `removed` joined. `once` ops queue, at most `HELD_ONCE_MAX` (500).
- `sending(msg)`, socket up: a `save` or `list` op goes with a `ref`, and is forgotten when the room's `cursor` or
  `op-refused` frame answers it (`answered`). `dropped()` holds what was never answered.
- `opened(reconnect)`: the `once` ops in order, then `tab-saved` with `refetch: true` and the zero digest for each tab
  (each product's delta-saves.md). The list waits for the catch-up, except on the first open, which has none.
- `heard(op)`: each op of a save names the revision the save wrote (`savedRev`, `opsOfSave`). One at or under the
  revision of the copy here (`copiedRev`: the tab as read, or as saved over a copy the api checked) is in that copy, and
  is left out. A read leaves out the same ones of those that arrived during it (`opsNotIn`). A tab deleted here or by a
  peer's list forgets its revision (`forgetTabCopy`): one that comes back starts again at 1.
- `catchUp(frame, ...)`: of the ops missed, a `save` op from an older editor, which names no revision, is left out when
  its tab was copied here (read or saved, `noteTabCopied`) since the room was last heard, and `onReadAgain` runs, which
  is the join's read (`resyncFromServer({ joined: true })`). It starts before the other ops are applied, so it counts as
  a read after a gap. It also runs when a list is held. Then the held list goes, with the name and tabs of the save
  baseline (`savedList`).
- **A dot or comment around a read**: a tab told to be read while `once` ops for it were held has its next `tab-saved`
  sent with `refetch`; one left out of a catch-up that also brought `once` ops for it takes the next `tab-saved` heard
  as one.
- **A save knows whether it crossed a gap** (`watchForGap`, taken in `prepareTabSave`): if the room was gone at its
  snapshot, or has been since, `saveTabAndRelay` sends `announceSaveAfterGap` in place of its ops.

No new message: every room relays `tab-saved` and echoes a `ref`, and every editor reads the tab on `refetch`.
`savedRev` is a field an older room relays and an older editor does not read.

## Joining

`useRoomConnection` asks for `resyncFromServer({ joined: true })` at the first roster. It reads the item's own answer,
which lists its tabs with the time each was last stored, and then only the loaded tabs whose time differs from the copy
shown (`noteTabStamp`, from the tab's read or its save). Nothing stored in between: one request, and no state is set.

## Performance and limits

- An op costs what it did, plus a comparison of the elements it names with the baseline's. With an edit waiting in a
  200-cell table, under 3 ms of CPU in all (`keep-words-suite.ts`).
- Nothing runs per keystroke or per frame. Nothing is stored that was not before.
- A save's ops carry a `ref` and a `savedRev`, some 30 bytes, and sending or hearing one costs a map write or read.
  After a gap in which a tab was saved here, each peer with that tab open reads it once, where it used to be sent every
  element held. The one who was away asks for the item's list, and for each tab stored since, only when the catch-up
  brought changes to a tab copied here or a tab list was held.

## Testing

| Rule                                             | Test                                                                            |
| ------------------------------------------------ | ------------------------------------------------------------------------------- |
| Both stay, live; the later of the same cell      | `keep-words-suite.ts`, in all seven products                                    |
| Disconnected: a cell, words, a move, a new shape | the same, and `livediagram/apps/editor/e2e/realtime-keep-words.spec.ts`         |
| Theirs stands after a gap, and it is said        | the same                                                                        |
| No word lost, whatever arrives when              | `keep-words-suite.ts`, 60 seeded histories comparing both screens and the store |
| Held changes, each rule                          | `packages/workbench/src/lib/held-changes.test.ts`                               |
| The live connection alone down, every order      | `held-changes-suite.ts`, in all seven products                                  |
| Joining                                          | `save-over-newer-suite.ts`, in all seven products, and the two e2e specs        |
| Writing                                          | `packages/article/src/article-peer-ops.test.ts`                                 |

# Peer activity: blueprint

Derived from [peer-activity.md](../peer-activity.md). The spec decides; this file only adds engineering precision.
Defaults are cited as `PAn` ([DEFAULTS.md](DEFAULTS.md)). Paths are relative to the repository root.

| File                                                                  | Role                                                                          |
| --------------------------------------------------------------------- | ----------------------------------------------------------------------------- |
| `packages/workbench/src/lib/changeset-reveals.ts`                     | The reveal store: agent and peer reveals, items, kinds, the frame flush       |
| `packages/workbench/src/lib/peer-reveals.ts`                          | `peerRevealItemsOf(op)`: a room op to the elements it added, changed, removed |
| `packages/workbench/src/hooks/collab/usePeerEditReveals.ts`           | The editor's half: who sent it, the setting, ghosts, the drag skip            |
| `packages/workbench/src/components/canvas/ChangesetRevealOverlay.tsx` | The one overlay: rings, name tags, ghosts, the off-screen chips               |
| `packages/workbench/src/styles/peer-activity.css`                     | The reveal keyframes, imported by each editor's `app/globals.css`             |
| `packages/workbench/src/lib/cursor-glide.ts`                          | The glide's maths: `glideStep`, `GLIDE_MS`, `CURSOR_REST_MS`                  |
| `packages/workbench/src/components/canvas/RemoteCursor.tsx`           | Each cursor glides by transform and rests after `CURSOR_REST_MS`              |
| `packages/workbench/src/lib/drawn-cursors.ts`                         | Whose cursors this screen draws now, for the name tag's "One name per person" |
| `packages/workbench/src/components/chrome/TabPresenceStack.tsx`       | `createTabPresenceStack`: the stack, its join pulse and leave                 |
| `packages/workbench/src/lib/collaborator-roster.ts`                   | The roster's groups, counts and badges                                        |
| `packages/workbench/src/hooks/collab/peer-drag-previews.ts`           | `createPeerDragPreviews`: a peer's drag preview's timers and roles            |
| `packages/workbench/src/hooks/collab/useFollowMe.ts`                  | Follow-me, the one copy (the three product copies are gone)                   |
| `packages/workbench/src/lib/presence-coalescer.ts`                    | The coalescer every editor but livehuddle uses                                |

## Domain and naming

| Term      | Identifier       | Meaning                                                                                        |
| --------- | ---------------- | ---------------------------------------------------------------------------------------------- |
| Reveal    | `Reveal`         | One author's marks on one tab: `{ id, source, presenceId?, tabId, color, name, items, until }` |
| Reveal id | `Reveal.id`      | A changeset's id, or `peer:{presenceId}:{tabId}` for a person                                  |
| Item      | `RevealItem`     | One element's mark: `{ id, kind, at, until, box? }`                                            |
| Kind      | `RevealKind`     | `'added' \| 'changed' \| 'removed'`                                                            |
| Ghost     | `RevealItem.box` | A removed element's old bounds, captured before the op is applied                              |
| Glide     | `glideStep`      | The cursor's eased step from where it is drawn to where it was last sent                       |

## Behaviour and state

- `createRevealStore(now?)` keeps `readonly Reveal[]`, frozen-empty when there are none. `add(changesetReveal)` is the
  agent's call, unchanged: it replaces any reveal of that changeset, every item `changed`, for `until - now`.
- `addPeer({ presenceId, tabId, color, name, items })` buffers items and schedules one flush per animation frame
  (a 16 ms timer where there is none, PA1). The flush merges into the reveal `peer:{presenceId}:{tabId}`: an item
  still within its cycle keeps its `at` (its kind moves on only to `removed`); one past its cycle, or new, starts at
  `now`. Each item lasts `PEER_REVEAL_MS` (1500); the reveal's `until` is its latest item's.
- One timer per store, set for the earliest `until`, prunes spent items and empty reveals; `clear()` drops all.
- `peerRevealItemsOf(op)`: `el` add to `added`, update or patch to `changed`, remove to `removed`; `el-delta` to
  `changed`; everything else (reorder, vote, tab, tab-meta, presence) to none.
- `usePeerEditReveals({ store, readElements, boundsOf })` returns `{ receivePeerEdit(from, op), setPeers(rows) }`.
  `receivePeerEdit` runs before the op is applied (so a removed element's box can still be read), and does nothing
  when `from` is `system`, unknown (our own echo), the setting is off, or the op names no element. Items of kind
  `changed` from a peer whose drag preview is live are dropped.
- The overlay reads the store with `useSyncExternalStore` and draws, per item on the active tab: `added` a ring over a
  fade-in, and a name tag unless the reveal's `presenceId` is in `drawnCursorIds()` (a `RemoteCursors` on this screen
  draws that person's cursor, so it names them already); `changed` a ring pulse; `removed` a dashed ghost. Keys carry `at`, so a new cycle remounts
  and its CSS animation starts again. A peer item on an element not in view (the viewport store's visible rect) adds
  an edge chip for that reveal, one per reveal, placed where the line from the view's centre to the items' box meets
  the view's edge, inset 12 px.
- `TabPresenceStack` reconciles slots during render as before; an arrival after the first render carries `joined`, a
  leaver `leaving`. Both are class names; the leaver is held `MOTION_MS.short` then dropped.
- `RemoteCursors` publishes the ids it draws (none while this screen hides cursors) to `drawn-cursors.ts`, one entry
  per mounted list, cleared on unmount; the overlay subscribes, so a cursor coming or going re-renders the overlay
  alone, and a cursor moving re-renders nothing there.
- An agent's name: each product's changeset feed names a changeset written through a token (`agentKey`) by
  `agentRowName(author.name)` from `packages/workbench/src/lib/agent-presence-rows.ts`, for the reveal and the toast alike
  (`changesetAuthorName`); the join check's catch-up does so for a listed changeset with `agent`; an `article` op's
  `by` (always an agent's write) through `usePeerEditReveals({ nameAgent })`; liveplanner's `items` and `sheets` ops
  with `agent` in `lib/peer-write-marks.ts`.
- liveknowledge's page in edit mode is its draft shown under the saved flow's id (its `lib/page-edit/lens.ts`), while a
  co-editor's ops name the draft's own flow (`draft`): its `ArticleEditor` reads the marks under both prefixes while
  editable, so a co-editor's paragraph takes the bar.
- `RemoteCursor` (with `live`, as `RemoteCursors` draws it; a replay's cursor is placed as given) keeps the drawn
  position in a ref and runs one `requestAnimationFrame` loop while a cursor is short
  of its target, writing `transform` directly (no React render per frame), and stops when it arrives. The rest timer
  is reset on each new position.

## Interfaces and contracts

- `type RevealKind = 'added' | 'changed' | 'removed'`.
- `RevealStore.addPeer(input: PeerRevealInput): void`, `PeerRevealInput = { presenceId, tabId, color, name,
items: { id, kind, box? }[] }`.
- `peerRevealItemsOf(op: unknown): { tabId: string; items: { id: string; kind: RevealKind }[] } | null`.
- `ChangesetRevealOverlay({ elements, tabId, boundsOf, dark? })`, `ChangesetRevealContext` (the store) and
  `RevealShowContext` (the editor's `showReveal(tabId, ids)`, its changeset feed's `revealInView`, for the chip). Each
  editor's `components/canvas/ChangesetRevealOverlay.tsx` binds its `elementBounds` and canvas surface.
- `RoomConnectionOptions.receivePeerEdit?(from, op)` and `receivePeers?(participants, selfId)`, wired from
  `usePeerEditReveals` in each editor's room state.
- `createTabPresenceStack<P>({ Avatar, badges, tourId? })` returns the editor's `TabPresenceStack`.
- `createPeerDragPreviews({ parsePatches, parseRide?, setPeerPreview, clearPeerPreview, peerPreviewIds,
canDrag? })` returns `{ receivePeerDragPreview, endPeerDragPreview, prunePeerDragPreviews, isDragging,
resetPeerDragPreviewsForTests }`.
- Off the canvas: `usePeerMarks(store, tabId | null, prefix)` and `usePeerMark(store, tabId, prefix, id)`
  (`hooks/collab/usePeerMarks.tsx`) read only the marks under a prefix, as a string key, so a reveal elsewhere
  re-renders nothing; `PeerMarkSpan({ mark, variant: 'ring' | 'flash' })` draws one, keyed by its start. Prefixes:
  `card:` (tab key `cards`), `cell:<sheetId>:` (ids `row|col`), `article:<flow>:` (`articleBlockRevealId`).
  `PeerEditFeed.receiveWrite(by, tabId, items)` marks a relayed write that names its writer; liveplanner's
  `lib/peer-write-marks.ts` reads the `items` and `sheets` ops' `by` and leaves out its own (`planItems.self.id`).
  `ItemsRoomOp.by?: ItemPerson` is new: the api's `relay` looks the writer up after the answer, in `waitUntil`.
  The article bar is `@liveworkspace/article/article-peer-changes` (`articlePeerChangesPlugin`,
  `setArticlePeerChanges`, `onlyPeerChanges`), node decorations with `data-peer-changed` and `--peer-changed`.
- Preference: `highlightPeerChanges?: boolean` in each editor's `UserPreferences` and in `COMMON_SETTING_KEYS`; read
  as `!== false`.

## Performance and limits

- At most one store notification per animation frame from peer edits, whatever the op rate.
- The overlay renders only on a store change or a new `elements` array; it draws nothing when no reveal is on the tab.
- A reveal holds at most `PEER_REVEAL_MAX_ITEMS` (200) items (PA2): a select-all delete marks the first 200.

## Presentation and UX

- Ring: 1.5 px solid border in the author's colour at opacity 0.45, 4 px outside the element, radius 6 px.
- Name tag: 10 px semibold white on the author's colour, 2 px by 6 px padding, at the ring's top-left, counter-scaled
  so it keeps its screen size.
- Ghost: 1.5 px dashed border at opacity 0.35.
- Keyframes (`peer-activity.css`), each at most 1500 ms (the cap): `changeset-reveal` 1500 ms; `peer-reveal-ring` 0 to 0.45 to 0 over 1500 ms ease-out; `peer-reveal-in` 0 to 1 over
  the first third; `presence-join` a box-shadow ring 2 px at 0.45 opacity out to 0 over 1200 ms; `presence-leave`
  opacity to 0 and 4 px down over `MOTION_MS.short`.
- Card ring (`.peer-mark-ring`): 1.5 px box-shadow round the card's edge, radius inherited. Cell wash
  (`.peer-mark-flash`): the author's colour at 40% under a 1.5 px inner edge, the whole at 0.45 opacity at its peak.
  Article bar (`[data-peer-changed]::before`): 2 px wide, 8 px left of the paragraph, with no label. All three run
  `peer-reveal-ring` and carry no name.
- Edge chip: a 20 px disc with the author's initials, white 2 px border, a shadow; a focus ring when focused.

## Accessibility

- Rings, tags and ghosts are `aria-hidden`. The edge chip is a `button` with `aria-label="Show {name}'s change"`.
- Reduced motion: `.reduce-motion` on the root or `prefers-reduced-motion` turns each animation off; the mark shows
  statically for its item's life and is removed by the store's timer.

## Testing

- `changeset-reveals.test.ts`: a burst extends one reveal, a pulsing item keeps its `at`, a spent one restarts, kinds
  merge to `removed`, items expire, agent reveals unchanged, one notification per frame.
- `peer-reveals.test.ts`: each op kind's mapping.
- `cursor-glide.test.ts`: the step converges, snaps when close, and snaps under reduced motion.
- `TabPresenceStack.test.tsx`: an arrival after mount is marked `joined`, a leaver `leaving`, then dropped.
- `ChangesetRevealOverlay.test.tsx`: an added element's tag shows for an agent and for a person whose cursor is not
  drawn, and not for a person whose cursor is.
- `usePeerMarks.test.tsx`: marks under a prefix, newest per id; a card re-renders only for its own mark, which goes
  with the reveal. `usePeerEditReveals.test.ts`: `receiveWrite` marks, and not with the setting off.
- `article-peer-changes.test.ts` (packages/article): a bar per named block, kept through an edit, no text changed.
- liveplanner `lib/peer-write-marks.test.ts`: a card or cell write marks under its writer; our own, a nameless one,
  a title and a refetch mark nothing.

## Defaults ledger

- PA1: with no `requestAnimationFrame` (a test, a worker), the flush runs on a 16 ms timer.
- PA2: a reveal marks at most 200 elements.

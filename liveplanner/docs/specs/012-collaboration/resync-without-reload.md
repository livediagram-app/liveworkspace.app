# Resync without reloading the page

Status: shipped

## What

A shared project sometimes reloaded itself with no user action, losing the
viewport, the selection, and the undo history (issue #28). Two independent
faults, both fixed here:

1. The realtime room minted a **new epoch on every hibernation wake**, so
   reconnecting clients were told to resync when nothing was actually wrong.
2. A resync was implemented as **`window.location.reload()`**, so the correction
   was far more destructive than the problem it corrected.

Live telemetry pointed straight at it: `RealtimeResync` was the single most
common client error.

## Fault 1: the epoch didn't survive hibernation

Reconnect catch-up ([Realtime conflict resolution](realtime-conflict-resolution.md), Level 1) is scoped by an `epoch` + a monotonic
`seq`. Both lived **in memory only** on the Durable Object, with a comment
arguing the reset was harmless because it "only ever forces a resync".

The reasoning was sound and the premise was wrong. The room uses the WebSocket
**Hibernation API** (hibernating is the normal, intended lifecycle, not an
exceptional event), and a wake re-runs the constructor, so
`epoch = crypto.randomUUID()` produced a room that no returning client could
recognise. Any reconnect after any wake fell through `sendCatchup`'s final
`else` and resynced. That is the "backgrounded tab" case in the issue: the tab
sleeps, the DO hibernates, the tab wakes, the socket reconnects, the page
reloads.

`epoch` and `seq` are now persisted to DO storage and restored in the
constructor under `blockConcurrencyWhile`, so no request can observe the
pre-restore values. A client that reconnects fully caught-up matches the epoch
**and** satisfies `lastSeq >= this.seq`, so it gets an empty delta.

Cost is one storage `put` per mutation op, un-awaited; the DO output gate
holds outbound messages until pending writes land, so a peer can never see an
op whose seq failed to persist. The original comment rejected this as "a
storage write per mutation for no correctness gain"; the gain isn't
correctness, it's not reloading the user's page, and the write is dwarfed by
the fan-out broadcast beside it.

**`opLog` stays in memory.** It's a replay buffer, not identity: a client that
fell behind across a wake genuinely did miss ops that can no longer be sent to
it. `floor` already reports an empty log honestly, so that client still
resyncs, correctly, and now only when it really must.

## Fault 2: resync meant reloading

Even a legitimate resync only ever needs the **project's content** back: the
tabs' content and the tab list. Everything else the editor holds is either
unaffected (viewport, selection, active tab, undo stack) or re-established by
the reconnect itself (presence, cursors). A
page reload threw all of it away, and with it any edit not yet autosaved:
exactly the worry the issue raised.

`useRoomResync` re-fetches the loaded tabs from the plan's store and merges them through
`applyRemoteOp`, the same path a peer's edit takes, which preserves undo/redo
rather than clearing it. Each undo and redo step takes what the resync brought as it is restored, under the same rules
as the screen below, so Undo takes back only the person's own edits and never what others changed during the gap.

Three details it has to get right:

- **It replaces tabs that already hold content**, unlike `usePerTabLoad`'s
  merge (which skips a tab the user has touched). That guard exists to stop a
  lazy load clobbering local work; here the whole premise is that we missed ops,
  so the server's copy is the base.
- **Unsaved edits go back on top** (`rebaseLocalEdits`). What was edited here and
  not yet saved (offline, or inside the debounce) is not on the server, so each
  element changed, added or deleted since the last save, judged against the save
  baseline by content, is applied to the fetched copy, as is each tab field
  changed here, including one cleared here (a look reset's font, an ended vote or timer), which the fetched
  copy loses too. The next save then sends exactly those edits. A reconnect after
  offline work keeps it.
- **What everyone shares on an element is never taken back with it** (`rebaseSharedFields` in
  `@liveworkspace/workbench`): its comments and cell comments, answers, assigned actions, and a board's set-up, column by column. An element changed here holds that content as it was before the gap, so each
  such field is settled on its own against the save baseline: unchanged here, the fetched value; changed on both sides, both
  sides' additions and removals. Moving a box offline loses no comment a peer left on it meanwhile. Answers of two rounds are never mixed: a round started on either side brings its own.
- **A vote changed on both sides is merged by voter** (`mergeVote`, the same module). In one round, each person's
  dots on each element come from the side that changed them since the save baseline (both: the larger change, so a
  dot both sides have seen counts once), and End, Show results and the walkthrough from the side that pressed them. A
  round that ended while this editor was away takes none of its late dots; a round started on either side stands, and
  one cleared by a peer stays cleared.
- **An element both changed keeps both changes** (`@liveworkspace/workbench/lib/unsaved-edits`): told against the save
  baseline field by field, a table cell by cell. It used to go back whole, over what someone else had changed in it
  ([Two people, one element](../../../../liveworkspace/docs/specs/011-workbench/two-people-one-element.md)).
- **`lastSavedTabsRef` moves with it.** Otherwise the next autosave tick diffs
  fresh server content against a stale baseline and PUTs the pre-resync tabs
  straight back over it.
- **A tab that can't be read is read again.** The room says `resync` once per gap, so a tab whose read failed would
  stay as it was before the gap. What is on screen stays, as the better copy for now, and the tabs (and the tab list)
  that could not be read are read again after 2 seconds, then 4, 8 and so on up to a minute, until they are
  (`useResyncRetry` in `@liveworkspace/workbench`).
- **A peer's change that lands during the read is kept.** The copy may have been read before it was stored, so each
  op that arrived since the read began goes onto it (`withOpsSince`, `save-baseline.ts`). An element changed again here
  after such an op, and saved, keeps that later change: the element goes on as the save baseline has it (`opAsSaved`).
- **A peer's whole-tab op keeps unsaved edits the same way** (`keepUnsavedEdits`). A change of more than 20 elements at
  once (a paste, a tidy, a theme) goes out as the whole tab, which replaced everything on the receiver's screen and
  save baseline: what they had edited and not saved yet was gone, and never saved.
- **A refused autosave reads one tab this way too**
  ([A save over a newer copy](../006-project/delta-saves.md#a-save-over-a-newer-copy)).
- **A save from here that nobody answered is this editor's own work.** Its connection dropped after it was stored: the
  copy read holds it, the save baseline does not, and it must not read as someone else's change
  ([A save nobody answered](../006-project/delta-saves.md#a-save-nobody-answered)).
- **A copy older than this editor's own save is not applied.** A save from here
  can land between a tab's fetch and the apply. The baseline then already holds
  the edit, so the fetched pre-save copy looks unedited: it would replace the
  edit on screen and in the baseline, and the next save would write it back over
  the stored one. Each tab save's revision is noted (`useTabRevisions`), and a
  fetched copy older than it is fetched once more (`loadResyncTabs` in
  `@liveworkspace/workbench`); a copy still older at the apply, checked in the
  same synchronous block, is left out as a failed fetch is: the tab keeps what
  is on screen and its baseline.

Only tabs already in the loaded set are refetched; an unvisited placeholder
has nothing to correct and would just race its own lazy load.

## The tab list

The ops a gap loses are not only content: a peer's tab added, deleted,
renamed or moved travels as a `project-meta` op, and refetching the content of
the tabs held here never brought it back (a deleted tab stayed on screen, an
added one never appeared, until a reload). A full resync also reads the
project (through the share link for a visitor) and applies its stored tab
list exactly as that op is applied (`resync-tab-list.ts`): to the screen and
to the save baseline, in order, a tab this editor added or deleted and has not
saved yet kept as it is here (`keepUnsavedTabChanges`), and an unvisited
placeholder taking its stored name (a held tab's name comes with its refetched
content). A list that can't be read leaves the list as it is; the content
refetch still runs. A refetch narrowed to named tabs (an agent's oversize
changeset) reads no list. The project's own name comes with the list, applied as that op applies it: on screen and in the save baseline, unless the name here was changed and not saved yet, which stays (and the next autosave writes it).

## Work done while disconnected

What was edited between the drop and the catch-up goes back on top like any unsaved edit, whether the catch-up is a
replay, a resync, or the tab read again for a refused save that came first. Where someone else changed the same thing
meanwhile, the edit here is the older one: theirs stays, and one toast says so
([Two people, one element](../../../../liveworkspace/docs/specs/011-workbench/two-people-one-element.md)).

Saves can go through while only the room is gone. A tab saved or read again here in that time is newer than peers'
changes the catch-up then replays, so those are left out. An older editor's changes do not say which save they came
from: then the project is asked which tabs were stored since, as at a join, and only those are read
([When only the live connection is down](../../../../liveworkspace/docs/specs/011-workbench/two-people-one-element.md#when-only-the-live-connection-is-down)).

## Joining

A page reads its item and then joins the room. What someone changed in between was relayed to the room before this
editor was in it, so on a slow connection it never arrived: the two people saw different things until one of them typed
or reloaded. So at the first join the editor asks once more for the item, whose answer lists every tab with the time it
was last stored, and reads again only the loaded tabs stored since the copy it shows (`resyncFromServer` with `joined`).
With nothing stored in between that one small request is all it costs, and nothing on screen changes. What was typed here
before the join goes back on top, as live edits do.

## A save the room never heard of

An editor tells the room of its own saves, so a save made with no room open reached nobody else: the page was closing or
reloading, or had just come back online. Someone who reconnected and reloaded at once left everyone else with the old name on
a tab, or without the new tab (Work Tracker 2224). So the others learn of it from what was stored. A tab save says where its
editor stood in the room (`X-Room-Cursor`); one that says nothing had no room, and the api tells the room itself once the
tab is stored, with the same `tab-saved` an editor sends for a save it could not relay (`refetch`).

An editor asked to read a tab it has open reads that tab. One that has not opened it shows its name alone, and a tab added
since not at all, so it reads the item's stored list instead, as at a join, once for all the tabs saved within
300 ms (`readSavedTab`, `LIST_READ_MS`). A name given by hand, one a template gave and a new tab all arrive this way.

## No toast

The recovery is silent, but for an edit made here that gave way to someone else's (above). It's an internal correction the user didn't cause and
can't act on, and the content simply becoming current is the right outcome to
present. The `RealtimeResync` telemetry still fires, which is how we'd notice a
regression, and now the metric measures something real rather than counting
routine hibernation.

## Out of scope

- **Persisting `opLog`**, per above.
- **A CRDT for same-element concurrent edits**: still deliberately dropped
  ([Realtime conflict resolution](realtime-conflict-resolution.md)); the advisory selection lock makes the case rare, and it stays last-writer-wins.

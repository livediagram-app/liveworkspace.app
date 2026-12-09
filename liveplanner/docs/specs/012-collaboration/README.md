# Collaboration

Follow the references below only as needed; never upfront.

- ./session-tools.md - when working on Session tools (timer + voting): Per-tab countdown/stopwatch + live dot-voting, synced to every participant
- ./assigned-actions.md - when working on Assigned actions: Implemented: Assign Action tile attaches a named/described action on an element to a teammate (any joined team), optional opt-out email notification, on-element badge + popover (complete/edit/delete), a merged Collaborate Panel listing open/resolved actions + comment threads, and the menu's collaboration band split into Collaborate (actions/comments) + Resources (link/note)
- ./realtime-conflict-resolution.md - when working on Realtime conflict resolution: Robust simultaneous editing: element-level ops derived from each commit's before/after diff, applied by id, so same-tab/different-element edits stop clobbering; plus an ordered Durable Object (per-epoch seq + bounded op log) for convergence + clean reconnect catch-up. The plan's stored tabs stay the system of record. A full field-level CRDT for same-element concurrent edits was scoped and deliberately dropped; such edits stay last-writer-wins, made rare by the advisory selection lock ([Editor app](../007-editor/editor-app.md))
- ./vote-layer-scope.md - when working on Scoping a vote to one layer: A dot-vote can be scoped to one layer, picked before Start vote (active layer preselected, "All layers" available, hidden on single-layer tabs) and locked for the vote; off-layer elements dim to 0.35 while votable ones get a brand ring, both only while casting is open
- ./resync-without-reload.md - when working on Resync without reloading the page: A shared project never reloads itself: the realtime room persists its epoch/seq so a hibernation wake stops forcing spurious resyncs, and a genuine resync re-fetches tab content in place (preserving viewport, selection, and undo) instead of calling window.location.reload()
- ./session-button.md - when working on Session button: A canvas button that starts a session tool for the room when pressed: a countdown timer, a stopwatch or a dot vote. A `session-button` shape kind carrying a `session` config, a fixed-size button face; a view-role visitor sees it inert (starting is edit-role) but can still take part
- ./picker.md - when working on Picker: A card that chooses at random when pressed: one of the people in the room, or one of the options written on it. Spins for a second over a result decided at press time, and writes it to the element so everyone lands on the same answer
- ./participant-responses.md - when working on Per-participant responses: A shared `responses` field recording ONE value per participant, persistently, the primitive under the temperature check. At most one response per person (a re-cast replaces), a string value so consumers can disagree about what an answer is, edit-role only, and deliberately not undoable so one person's Ctrl+Z can't retract another's answer
- ./temperature-check.md - when working on Temperature check: A fist-of-five gauge: everyone registers 1-5 and the element shows the distribution and the average live. Deliberately never hidden, because watching the bars move IS the reading
- ./decision-record.md - when working on Decision record: A decision on the diagram beside the thing it decided: statement as the label, a status chip (proposed / accepted / rejected / superseded), a date, and the drivers. The chip is tinted, never the element fill, so the theme still owns the box
- ./comment-pin.md - when working on The Comment Panel (retired: a stored one reads its thread, no composer): A Collaborate card that shows a whole comment thread on the canvas, so a remark can be about a PLACE rather than whichever shape is nearest and, attached to an element by an ordinary arrow, can be read by everyone in the export and the session rather than in one reader's popover. No comment machinery of its own: it holds the ordinary commentThread
- ./comment-mentions.md - when working on Comment mentions: `@handle` a teammate from the project's team in a comment; stored as structured `mentions` on the comment, drawn as chips, put on the mentioned person's Inbox, and emailed by the api when the comment is saved, server-verified against the plan's team, behind the `notifyMentions` setting
- ./comment-reactions.md - when working on Comment reactions: six fixed emoji on a comment (canvas comments, Sheet cell threads and a card's threads), one of each per person, chips with counts and who, the `comment-react` delta and the card-thread `react` change and route, read only for agents
- ./collaborator-enhancements.md - when working on Collaborator enhancements: Clicking any avatar in a tab's presence stack opens a Collaborators modal: everyone in the project grouped by the tab they are on, with Go to Tab per group. Replaces the "+N" overflow popover. Built from the same per-tab presence map as the tab bar so the two cannot disagree
- ./action-panel.md - when working on The Action Panel: A Collaborate card holding a checklist of assigned actions (`actions: ElementAction[]`, read everywhere through `elementActions`), each added, ticked and edited from the card through the existing Assign Action dialog. No action machinery of its own, so the Collaborate panel, Inbox and assignment email find every action unchanged. The action sibling of the Comment panel ([The Comment Panel](comment-pin.md)).
- ./collab-race-hardening.md - when working on Collaboration race hardening: Presses on shared cards (temperature, checklist, comments, votes) must not be lost, duplicated or retracted when many people act at once. Records the six shared causes a review found and fixes them in phases: collaborative presses leave undo alone and survive it, the save baseline follows remote ops so nothing echoes or cancels a local save, a vote carries a round; then per-participant ops, server-side merge in D1, and the remaining transport gaps; a Plan board's set-up and a Dashboard's layout travel as deltas that merge

## No activity log

liveplanner keeps no per-tab activity log: nothing records each undoable commit with its author, and nothing offers a per-entry Revert.

- **One exception, per card**: a card keeps its own [History](../026-plan/items.md#history) (who made, moved and
  changed it), read in its panel, kept in the plan's Durable Object and bounded per card. It is not a tab or plan log,
  covers cards alone (never canvas elements, tabs or sheets), and offers no Revert. (The owner's decision,
  2026-10-30.)
- **Snapshots are not a log**: [Snapshots](../013-workspace/snapshots.md) are manual save points of the whole plan,
  the latest five kept, with a Revert of the whole plan to one of them. Nothing records edits one by one and there is
  still no per-entry Revert. (The owner's direction, 2026-11-15, Work Tracker 948.)

- There is no change-log table for tabs, no `/api/projects/:id/log` endpoint, and no `log` / `log-remove` room op.
- liveplanner has no `activityPanelEnabled` preference and no revert hover preview ([User preferences](../007-editor/user-preferences.md)).
- **Undo and Redo stay, unchanged in behaviour.** They are snapshot-based (`useProjectHistory`), personal to each editor and session, and sit in the bottom-right cluster and on Cmd/Ctrl+Z, Cmd/Ctrl+Shift+Z and Ctrl+Y. A continuous control (a background slider, an element colour or opacity picker) still takes one undo step per burst: the first tick checkpoints and ticks within 500 ms of the last stay in that step (`useBurstCheckpoint`).
- Project-level history (made, renamed, moved, trashed, who edited) is each item's [History](../013-workspace/history.md), kept by liveworkspace's index; the [Inbox](../013-workspace/inbox.md) is unrelated, and is liveworkspace's index's too.
- Help has no Activity Panel category.
- ./canvas-suggestions.md - retired: why liveplanner has no canvas suggestions, and what was removed
- ./walkthroughs.md - when working on Walkthroughs: a narrated recording of the canvas you choose to make (voice, a round camera bubble, the camera path, tab steps and the pointer), played back over the live canvas with pause, pan and resume; Hide From Recording; edited since recording; built once in @liveworkspace/walkthrough

## From the platform

What a person sees of the others while they work (a peer's edit revealed where it lands, cursors that glide and rest,
an avatar's pulse on arriving and its fade on leaving, and the Highlight Others' Changes setting) is the platform's,
the same in every editor: [peer-activity.md](../../../liveworkspace/docs/specs/011-workbench/peer-activity.md). This
product binds its own participant avatar to the shared presence stack and roster.

## Level with the other editors

The owner's direction (2026-12-09): liveplanner gets what livediagram's people already have.

- ./follow-me-viewport.md - Follow: pin your view to another person's tab, board scroll or canvas until you move.
  Built.
- ./bring-focus.md - Bring Focus: invite the room to look at a card. Built, on a board card's menu; Spotlight not
  built (why, in the spec).
- Live cursors on board and sheet tabs, not only canvas and Dashboard tabs: the cursor rides in the board's or sheet's
  own coordinates (its content box, scroll included), so it lands on the same card or cell on every screen.
  Specified here, not built.
- The card lock: a card someone has open to edit, or is dragging, is locked to everyone else, as an element someone
  has selected is in the other editors. Built; see [The card lock](#the-card-lock).

## The card lock

Built (branch `feat/collab-smoother`): `lib/card-lock.ts`, `hooks/plan/useCardHold.ts`, `hooks/plan/usePlanPresence.ts`,
and the room's `plan-room/plan-room-card-locks.ts`.

- **What locks.** The `plan-presence` op says `drag`, `edit` or `view`. `edit` is sent for the card you have open when
  you may change cards (an Editor or a Participant) and nobody else held it first; a Viewer, or anyone who opens a
  card somebody else holds, sends `view`. A `drag` or an `edit` locks the card to everyone else; a `view` never does.
  A state a build does not know reads as `view`.
- **What a lock does.** The card wears its holder's ring and a padlock on their name tag. It cannot be picked up, and
  a press or a double-click opens it to read: its panel offers nothing to change until the holder lets go, then
  becomes editable where it stands. Whoever held it first keeps it: a later hold never takes it from them. Two people
  opening one card at the same instant both keep it, last writer wins, as before the lock.
- **Held until the change lands.** After you close a card you edited, it stays held while a write to it is on its way
  to the api, up to the workbench's `WRITE_HOLD_MAX_MS` (10 seconds), as `selection-write-hold` keeps an element
  held in the other editors: a peer who opens it next reads what you wrote.
- **Release.** Right-clicking a locked card gives an Editor `LockedElementMenu` (workbench), "Release {name}'s Hold",
  as on the other editors' canvases; anyone else gets the card menu with Open alone. Release sends a `card-release`
  op, `{ itemId, holder }`, which the room keeps and never relays: from an Editor, not a tab-scoped link and not for
  oneself, it tells the holder's sockets alone `{ kind: 'card-released', itemId, by }`. The holder's panel closes, its
  hold ends, and they are told "{name} freed a card you were editing". No D1 migration, no new infrastructure.

### Testing

- `lib/card-lock.test.ts`: what locks, who holds each card on the tab, what we say we hold (a drag, the open card,
  a card still writing), and the write hold's cap.
- `hooks/plan/useCardHold.test.ts`: first holder keeps it, a held card opens to read and becomes editable when let go,
  the hold after closing until the write lands or the cap.
- `hooks/plan/usePlanPresence.test.ts`: locks from peers' holds, an unknown state, the release op.
- `components/plan/PlanCardMenu.test.tsx`: Release for an Editor, Open alone for anyone else.
- api: `plan-room-card-locks.test.ts` (who may release) and `project-room.test.ts` (the holder alone hears it).

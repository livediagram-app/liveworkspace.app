# Two people, one element

## What

Two people change the same table, box or paragraph, or one of them works while disconnected, and nobody's work
disappears without a word. It holds in every editor, and the same way however the other person's work arrives. Blueprint:
[two-people-one-element](blueprints/two-people-one-element.md). What Undo does with it is
[Undo with others](undo-with-others.md).

Each product's `realtime-conflict-resolution.md` ("Same-element edits converge") and `resync-without-reload.md` say where
this meets its room and its saves.

## The faults it fixed

An element travels whole. When somebody's edit arrived, it replaced the element on screen, with whatever had been typed
in it here and not saved yet, and the save baseline moved with it, so nothing was left to save. It took a half second
between two people typing in one table to lose a word (Work Tracker 2183), and one dropped connection to lose
everything typed in that table meanwhile (Work Tracker 2182). When the tab was read again instead, the copy here
replaced the element read, and the other person's words went.

## The rule

- **Everyone's changes stay.** What was edited here and not saved yet, and what the other person changed, are each told
  against the copy everyone had, and the element holds both. A shape is told field by field, a table cell by cell with its
  rows and columns followed, writing block by block, a site by page, section and node, a photo by layer, a 3D model by
  part. Fields that mean something only together go together, as Undo has them.
- **The same thing, live: the later stands.** Two people write in the same cell within the same moment: whoever's change
  reaches the room last is what everyone ends on, as it always was. An edit here that has not been sent yet will be the
  later.
- **The same thing, after being disconnected: theirs stands, and it is said.** An edit made while the room was gone is
  the older one though it is saved last, so it never goes over what somebody wrote meanwhile. One toast says so, with the
  words Undo uses: "Someone else has changed this since, so their change stays." Once for everything a reconnect brings.
- **Deleting is changing too.** What somebody deleted stays deleted, and the toast says so when it held an edit made here.
  What was deleted here while disconnected, and changed by somebody meanwhile, comes back with their change.
- **A tab's own fields** (its name, its look) changed by both: back from a gap theirs stand and it is said; live the
  later stands.

## A table being typed in

The cell open for typing is not part of any of this until it is left: it stays as it is while others' edits come in around
it. Leaving it writes that cell alone, never the table as it was last drawn.

## Not covered

Two people in the very same paragraph, photo layer or 3D part: that is one thing, and one of them gives way as above.
A paragraph is held for whoever is writing in it, so this is rare.

Where a tab is read again while several of someone's edits to one table's rows are still on their way from the room, a row
can stand twice. No word is lost.

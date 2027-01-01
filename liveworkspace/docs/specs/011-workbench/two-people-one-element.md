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

## When only the live connection is down

A network can block or drop the live connection and nothing else. Saves still go through then, so what is stored moves
on for both people while neither hears of the other. What was changed meanwhile used to be held and sent as it was when
the connection came back: whole elements, by then older than what the others had, put over their newer words on their
screens, and lost for good with their next save (Work Tracker 2208).

- **A change a save has carried is never sent again.** The stored tab holds it, put together with everyone else's: a save
  made over an older copy is refused, and made again over the newer one. So on the reconnect the others are told that the
  tab was saved and read it again, and what each has not saved yet goes back on top as above. Every content change is
  sent only once its save has landed, so nothing unsaved is dropped by this.
- **A change no save has carried** is still an unsaved edit of its author's editor. Its next save carries it, and it
  reaches the others after that save like any other.
- **A save that crosses the drop or the reconnect**, begun before one and landing after it, is told the same way: read the
  tab again. So is a save whose changes went into a connection that turned out to be dead, which nobody answered for.
- **What is no part of an element arrives once**: a dot, an answer, an idea, a tick, a comment, a poll. Each says what to
  add, and the room keeps its own count of them, so each is sent on the reconnect, in order, before the others are told
  to read. One the others read from the stored tab already is not counted twice. One no save had carried yet may be
  missing from the tab they read, so the next save from here has them read it once more.
- **The list of tabs, their order and the item's name** are sent as they are stored once the reconnect has caught up, with
  the tabs added and deleted here meanwhile: never the list as it was held, whose name or order may be the older one.
- **A change older than the copy here is left out.** Each says which save it came from, so one that is in the tab as it was
  last read or saved here is not put over it, whether it comes with the catch-up or just after. From an editor opened
  before this rule it does not say, so the one who was away then asks which tabs were stored since, and reads those.
- **A table row added in the gap stands once**, whatever the others have typed in it and not saved.

An editor opened before this rule understands being told to read again, and does. One that was itself away still sends
what it held, until it is reloaded.

## A table being typed in

The cell open for typing is not part of any of this until it is left: it stays as it is while others' edits come in around
it. Leaving it writes that cell alone, never the table as it was last drawn.

## Not covered

Two people in the very same paragraph, photo layer or 3D part: that is one thing, and one of them gives way as above.
A paragraph is held for whoever is writing in it, so this is rare.

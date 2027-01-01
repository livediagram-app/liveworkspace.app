# Undo with others

## What

Undo and Redo take back and bring back a person's **own** edits while other people change the same document, in every
editor. They never change anything somebody else did, even in the very same table, box or paragraph. When somebody has
since changed the same thing, their change stays and the editor says why. Blueprint:
[undo-with-others](blueprints/undo-with-others.md).

Each product's rule is its `realtime-conflict-resolution.md`, "Locked decisions" 1 (Undo is local). This spec says what
"own" means inside one element.

## The fault it fixed

A person's edit reaches the others as the whole element. That copy already holds every earlier edit, yours included. An
undo step that took it whole got your own edit back with it, so Undo changed nothing and said nothing. It happened for
every element once anybody else had touched it, not only for tables (Work Tracker 2179).

## The rule

- **Only what they changed.** When somebody's edit arrives, the editor works out what it changed against the element as
  everyone had it just before. Each undo and redo step takes that change and nothing else. What is on screen is
  [Two people, one element](two-people-one-element.md)'s.
- **Field by field.** You move a box and someone recolours it: Undo puts it back where it was, in their colour.
- **The same field is theirs.** You renamed a box and someone renamed it after you: Undo leaves their name.
- **Fields that mean something only together** go together: if they changed any of a group and you had changed it too,
  the whole group is theirs. They are where an element is (its position, its size, the points drawn inside that box and
  what it hangs from), an arrow's two ends and its bends, words and their formatting, a colour and the swatch it came
  from, a chart's data and its labels, a start and an end. The blueprint has the full list.
- **Everyone's content is never undone**, as before: comments, actions, answers, votes.
- **Adding and deleting a whole element** is unchanged: undoing your add takes the element away with whatever others did
  to it, and an element they deleted stays deleted.

## Tables

- **Cell by cell.** A cell they changed is as they left it. Any other cell is as your step had it. A cell's look (its
  colour, bold, alignment, link) is told apart from its words.
- **Every row and column is known for what it is.** A canvas table is stored without ids for its rows and columns, so
  the editor keeps track of them itself while the document is open: each edit made here and each one that arrives is
  followed from the table before it to the table after it. An undo step many edits old still knows its rows in the table
  on screen, whatever is written in them. A table full of the same few words, or of none, is as safe as any other.
- **Rows and columns either of you added, removed or moved.** Undo takes back your row or column and keeps theirs, and
  each of their cells follows its row and column.
- **Nothing they wrote is ever lost or moved.** A row or column you added stays once they have written in it, as they
  left it, and the editor says so. Where both of you changed the order, theirs stays. Where together nothing would be
  left, or more than a table may hold, the table stays as they left it.
- **A row or column they removed stays removed**, with what you had typed, styled or sized in it, and the editor says so.
- **Reading their edit.** What arrives is the whole table, one edit later, so their edit is read from the two:
  - As many rows and columns as before: all stand where they were, whatever the words, and the cells that differ are
    theirs. Only when the table is exactly the old one with whole rows, or whole columns, in another order, looks and
    sizes included, did they move, by the shortest way.
  - Another number: some came or went, and the rest keep their order.
  - Two rows that hold the same (two blank ones) are the same to anyone who reads them. Which of them was added or
    removed can then be read as the other one. Nothing of theirs depends on it: an undone word of yours may come back
    one blank row away.
- **Heights.** A table grows downward to fit its words. Your growth comes off and theirs stays. A table they moved,
  widened or shrank is a change of its box, which goes together as above.

## Writing

An article's blocks (livedocuments, liveknowledge) already travel one by one, and a table's cells one by one while its
shape is the same. A table whose rows, columns or widths they changed travels whole, so an undo step takes only what
changed in it, by its rows' and columns' ids. Any other block both of you changed is theirs, and the editor says so.

A row or column you added stays once they have written in it, as in a table on the canvas, with the same message. One
cell is enough, and so is a cell they wrote in while changing the table's shape. Undoing the whole table you added still
takes the table away.

## Sites

A livesites change carries the whole site. An undo step takes only what changed: the theme and the settings field by
field, pages, sections and saved components by id, and inside a section each node's properties on their own. Nodes are
where the one who added, removed or moved any left them, theirs when both did.

## Saying why

When a press of Undo or Redo leaves something because somebody else has changed it since, one toast says so:
"Someone else has changed this since, so their change stays." Once per press, and only for the step whose edit it was.
The rest of that step is still taken back. A cancelled drag says nothing. The same words say it when an edit made while
disconnected gave way ([Two people, one element](two-people-one-element.md)).

## Not covered

Several quick edits of somebody else's reach you as one when they make them within one save (0.6 seconds). If together
they look exactly like one other edit, they are read as that one: they remove a row and, in the next one, type the very
word you had typed in the removed one. Your Undo can then take that word for yours. Only the sender could say otherwise.

Two people on the **same** photo layer or the same 3D part (livedesign) keep the old behaviour there: a layer and a part
travel whole. Different layers and parts were never affected.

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
  everyone had it just before. Each undo and redo step takes that change and nothing else. What is on screen, what is
  sent and what is stored are as they were.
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
- **Rows and columns either of you added, removed or moved** are matched first. Undo then takes back your row or column
  and keeps theirs, and each of their cells follows its row and column.
- **Nothing they wrote is ever lost.** A row or column you added stays once they have written in it, and the editor says
  so. Where both of you changed the order, theirs stays. Where together nothing would be left, or more than a table may
  hold, the table stays as they left it.
- **A row or column they removed stays removed**, with what you had typed in it, and the editor says so.
- **Heights.** A table grows downward to fit its words. Your growth comes off and theirs stays. A table they moved,
  widened or shrank is a change of its box, which goes together as above.
- **No ids.** A canvas table's rows and columns have no ids, so they are matched by what is written in them, blank ones
  by their place. A wrong match can put a cell of yours back in the wrong row; it can never lose one of theirs.

## Writing

An article's blocks (livedocuments, liveknowledge) already travel one by one, and a table's cells one by one while its
shape is the same. A table whose rows, columns or widths they changed travels whole, so an undo step takes only what
changed in it, by its rows' and columns' ids. Any other block both of you changed is theirs, and the editor says so.

## Sites

A livesites change carries the whole site. An undo step takes only what changed: the theme and the settings field by
field, pages, sections and saved components by id, and inside a section each node's properties on their own. Nodes are
where the one who added, removed or moved any left them, theirs when both did.

## Saying why

When a press of Undo or Redo leaves something because somebody else has changed it since, one toast says so:
"Someone else has changed this since, so their change stays." Once per press, and only for the step whose edit it was.
The rest of that step is still taken back. A cancelled drag says nothing.

## Not covered

Two people on the **same** photo layer or the same 3D part (livedesign) keep the old behaviour there: a layer and a part
travel whole. Different layers and parts were never affected.

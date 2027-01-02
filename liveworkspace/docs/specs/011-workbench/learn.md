# Learn

The footer's **Learn** button opens **Learn**, one modal every app shares: the app's whole curriculum at a glance,
grouped by level, with what the person has already done and where to go next (Work Tracker 1938; Thomas,
2026-12-18: "Option A", the Course Catalogue). It replaces the small Learn popover each app drew from the button,
which is gone.

Each app supplies only its curriculum: its lessons, what each one teaches, its level, how long it is, and whether the
person has done it. The modal, its layout, its states, its keyboard and its motion are the workbench's, the same in
livediagram, liveplanner, livedocuments, livedesign, livehuddle, liveknowledge and livesites. livemanage has no Learn yet: its
help centre and its starters carry what a new person needs.

## Domain language

| Term                  | Meaning                                                                                                     |
| --------------------- | ----------------------------------------------------------------------------------------------------------- |
| **Lesson**            | One thing to learn: a Watch It Built replay, a tour, a track of missions. It starts the app's own tutorial. |
| **Level**             | Beginner, Intermediate or Advanced. A lesson with no level yet is Beginner.                                 |
| **Done**              | The person has taken the lesson (the app's own taken record, which follows their account).                  |
| **In progress**       | Started and left part-way: it shows how far ("6 s of 10 s watched", "Step 2 of 5").                         |
| **Done in this file** | The open file already shows what the lesson teaches (Work Tracker 1939 fills it); Untick takes it back.     |
| **Up next**           | The one lesson Learn suggests: the one in progress, else the first not done that can start here.            |
| **Unavailable**       | A lesson that can't start where the person is (a Draw replay on a Diagram tab): listed, with why.           |

## Where it opens

- **The Learn button** in the footer, left of Tools, opens it; it shows while any lesson or tour is on offer, as
  before (each app's editor-tour spec "Where it appears").
- **A Settings rerun** (a tour's switch turned back on) opens it too, where the app opened its old popover.
- **A lesson's end**: where an app came back to Learn after a lesson (Watch It Built's Your Turn and More Topics), it
  opens Learn again, its tick already in place.

## What it shows on a desktop

A centred modal, 60rem wide, at most the window's height less 2rem.

- **The header**: the dialog hero header (art `get-started`), titled **Learn**, the app's one line under it
  ("From your first shape to running a workshop."), then the **overall ring**: a ring filled by the share of every
  lesson done, beside "6 of 15" over "lessons done". Then Help and the close, one pill.
- **The level rail** on the left: **Levels**, then Beginner, Intermediate and Advanced, each with its number (a green
  tick once every lesson in it is done), "5 of 5 done" and a bar. The chosen level is a raised card. A level with no
  lessons yet reads "No lessons yet", muted, and can't be chosen.
- **At the rail's foot**: the up-next lesson, headed **Pick Up Where You Left Off** when it is in progress, **Start
  Here** when nothing is done yet, else **Up Next**; its name, its kind and length, and one filled button (Resume,
  Watch or Start).
- **The level's lessons** on the right: the level's name, its line and "1 of 6 done", with an **All | To Do** switch,
  then the lessons as a grid of illustrated cards, three across.
- **A card**: a small illustration in the app's colour (the lesson's glyph on a tile over a dotted wash), its length
  in a badge in the corner (a play mark for a replay, steps for a tour), its name and one line on what it teaches,
  then its state and its action:
  - **Not started**: "Watch · 20 s" or "Tour · 6 steps", and **Start** (or **Watch** for a replay).
  - **In progress**: a bar and how far ("6 s of 10 s watched"), and **Resume**.
  - **Done**: a green **Done** tick, the illustration faded back, and **Watch Again** (or **Again**).
  - **Done in this file**: "Already done in this file" in green, "This file already shows it." and **Untick**.
  - **Unavailable**: why, in place of the action ("Plays in a Draw tab").
    Only the up-next card's button is filled, ringed in the accent; every other is quiet.
- **A level just finished**: over its cards, "Beginner done. Nice work." and "Intermediate is next: Card Types and
  1 more.", with **Stay Here** and **Start Intermediate** (which moves to that level).
- **The footer**: "Your progress follows your account." on the left; on the right, the keys: arrows Move, Enter
  Start, 1 2 3 Level, Esc Close.

## What it shows on a phone

A sheet from the bottom with its own layout, not the desktop squeezed:

- the same header;
- a **three-way level switch** (Beginner, Intermediate, Advanced), each with a thin bar under its name;
- the level's name, line and count, then the lessons as **rows**: the illustration on the left, the name and length,
  then the state and the action, as the cards have them;
- **Up Next** pinned at the foot, above the home bar: its name, how far or how long, and one filled button.

No keys row on a phone.

## Which level it opens on

- Someone new (nothing done): **Beginner**.
- Someone coming back: the up-next lesson's level, with keyboard focus on that lesson.
- A level just finished: the level the person was on when they started its last lesson, with the finished note.
- Everything done: the last level that has lessons, **To Do** on, showing **Nothing Left to Learn Here** ("All 15
  livediagram lessons are done. Watch any again from All, or untick one to start it over.") and **Show All
  Lessons**.

## States

- **Loading**: while an app is still reading the person's progress, the rail and cards are grey placeholders in
  their places (one status region named "Loading your progress", busy), and the footer says "Loading your
  progress…".
- **Empty**: with no lessons at all here, "No Lessons Here Yet" and a line on where lessons show.
- **A level with no to-do lessons** under To Do: "Every <Level> lesson is done." and Show All Lessons.

## Starting a lesson

Pressing a card's button, the card itself, or Enter on it closes Learn and starts the app's own tutorial: the same
replay, tour or missions as before, recorded as taken as it starts (each app's own record, unchanged, so nobody loses
a tick). An unavailable lesson does nothing. When the tutorial ends the modal reads the new record at once: the next
time Learn opens (or when the app brings it back after a lesson) the tick is there.

A lesson left part-way is remembered in this browser with how far it got, and shows as in progress until it is
finished; finishing it clears that.

## Keyboard and screen readers

- Focus lands on the up-next lesson as it opens; Escape closes it and focus goes back to the Learn button.
- Arrow keys move between lessons (left, right, up and down in the grid; up and down in the phone's rows); Enter or
  Space starts the one focused; 1, 2 and 3 choose a level.
- The levels are a tab list (vertical on a desktop, across on a phone) controlling the lessons' panel; each tab is
  named with its count ("Beginner, 5 of 5 done"). The ring is a progress bar named "Lessons done". Each lesson's
  button is named for what it does ("Watch Again: The Basics").

## Motion

The modal rises 8px and fades in over 200ms; the ring and the bars fill from zero once as it opens; choosing a level
cross-fades the lessons. With Reduce Motion: no fill, no slide.

## Levels and done-state are data

Each app hands the modal its lessons as data: id, name, line, level, length, kind, glyph, state, and how far an
in-progress one has got. The modal reads only that. So:

- **Grading** (Work Tracker 1940) is setting each lesson's level; until then a lesson with none is Beginner.
- **Done in this file** (Work Tracker 1939) is setting a lesson's `doneInFile` and its Untick.
- **Filling each app's curriculum** (Work Tracker 1941) is adding lessons to its data.

## Each app's curriculum today

- **livediagram**: Watch It Built's replays for Diagram, Draw and Workshop; those for the open tab's mode start,
  the others say which mode they play in.
- **liveplanner**: the Boards tracks (Using a Board, Card Types, Board Setup), Five Small Wins (Sheets), Layout View
  (on a dashboard), and the Forms tour where a form is open. A track that needs a board or Sheet on the tab says so.
- **livedocuments**, **livedesign**, **livehuddle**: every tour on offer where the person is (the Pages tour, an
  element's tour, the Receptionist); livedesign's 3D Watch It Built replays on a model page.
- **liveknowledge**: the knowledgebase tours offered to this person (First Page, Organise, Trust, Ask, Connect, Work
  Together).

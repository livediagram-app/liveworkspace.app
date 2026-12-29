# Board layouts

A Plan board draws its cards one of two ways, its **layout**: **Columns**, the board as it has always been (a column a
status, cards side by side), or **Rows**, the same board as a dense list: each column a section that folds, each card
one row with its fields lined up under headings, and a tick circle that moves a card to the board's done column. The
layout is part of the [board set-up](plan-board.md#the-board-set-up), chosen first in **Configure Board**, the same
for everyone on the board.

Owner, 2026-12-24: "It would be nice for boards to have non column based layouts... For example a todo list is
probably more like a traditional reminders ui etc, nice to have the option in the board configuration". From four
designs (Checklist, Agenda, Rows, Gallery) the owner picked **Rows**, with the Checklist's tick circles (Work Tracker
2014; the design page "Final: Rows", drawn on a sprint board and on a reminders board). Checklist, Agenda, Gallery and
a per-person layout switch in the board's header are not built.

## Domain language

| Term            | Means                                                                               | Never called              |
| --------------- | ----------------------------------------------------------------------------------- | ------------------------- |
| **layout**      | How a board draws its cards: Columns or Rows (`layout` on the set-up)               | view, mode, display       |
| **Columns**     | The layout of columns side by side, the default                                     | Kanban layout, board      |
| **Rows**        | The layout of folding sections of one-line rows                                     | list view, table, grid    |
| **section**     | One folding group of rows: a column's, or a field value's                           | group, lane, bucket       |
| **row**         | One card in Rows                                                                    | line, entry               |
| **row field**   | A field a row lines up under its heading                                            | column (that is a status) |
| **tick circle** | The circle at a row's start that moves the card to the board's done column, or back | checkbox, done button     |
| **tick column** | The done column a tick moves a card to                                              | target                    |

## The set-up

- **Layout** (`layout`): `rows`, or absent for Columns. Every board saved before layouts existed, every board the
  palette, Setup Board or an agent makes without naming one (but the three Rows presets below), and any board whose
  stored layout this editor does not know (`"agenda"`, a typo), reads as **Columns**. A template names its boards'
  layouts ([Templates](#templates)).
- **The Rows presets**: the **To-Do List**, **All Cards** and **Archive** boards are lists people scan or tick off, so
  their presets name Rows: Start Planning, the palette and `add_board` all make them in Rows (an agent naming
  `layout: "columns"` makes them in Columns). All Cards' sections are by Status, as its swimlanes are; the To-Do
  List's and the Archive's by column. Changing a preset never changes a board already made from it. A layout is a choice of drawing only: changing it
  never changes a card, its column or its fields, and never another part of the set-up, so changing back restores the
  board exactly as it was.
- **Rows' own settings** (`rows`), kept while the board shows Columns, so a board switched back to Rows finds them as
  they were:
  - **Sections** (`sectionBy`, `sectionField`): **By Column** (absent, the default), or by a field: **Assignee**,
    **Type** (when the board shows more than one type), **Priority**, or any field the board's card types offer that
    swimlanes can group by ([Swimlanes by a field](plan-board.md#swimlanes-by-a-field)), a Choice field such as
    **List**, **Workstream** or **App** among them. **Status** groups only an All Cards board, as its swimlanes do.
    Read as swimlanes are: a field section whose field is gone, or that the set-up could not hold, reads By Column.
  - **Fields** (`fields`): the row fields, in order, at most **8**. Each is **Number**, **Priority**, **Type**,
    **Assignee**, **Status**, **Start Date**, **Due Date**, **Estimate**, **Labels**, **Repeats**, or a custom field
    by its id. Absent, the board's own default: Priority, Number, the first Choice field its types offer, Type (when it
    shows more than one type), Due Date and Assignee, each only when one of its types offers it (Number always). An
    unknown id is dropped; a custom field no type offers any more is kept and draws nothing, its heading left out.
  - **Tick circles** (`ticks`): on (absent) or off (`false`).
  - **Tick column** (`tickColumnId`): which done column a tick moves to. Absent, or not a done column of the board, it
    is the board's first done column.
- The layout and Rows' settings are set-up fields like any other: one element edit each, undone like any, sent to
  collaborators as a [set-up patch](../012-collaboration/collab-race-hardening.md) (`layout` and `rows` travel whole),
  and kept by copies, templates and exports of the plan.
- **An older editor** that does not know `layout` or `rows` ignores them and draws the board as Columns (its set-up
  reader keeps only the fields it knows, and a patch naming a field it does not know changes nothing there). Its own
  set-up changes send only the fields it changed, so a collaborator's layout is not lost by them.

## Configure Board

- **Layout** is the first group of the [Configure Board](plan-board.md#the-board-set-up) panel's home, above
  everything else, for everyone who may set the board up. Its two tiles, side by side (each at most 184 px wide; on a
  phone half the sheet each, the line left out): **Columns**, "Cards move left to right", drawn as three columns of
  cards; and **Rows**, "Dense rows with every field", drawn as three rows each led by a tick circle, the first ticked.
  The board's layout is pressed (the brand's ring and tint). A press sets the layout at once (one element edit, Undo
  puts it back), and Configure stays open, showing the new layout's parts.
- The panel's line is "Pick how it looks, then fine-tune any part."
- **Suggested for This Board** (the presets) shows on Columns only: every preset sets the swimlanes and the card size,
  which Rows does not draw.
- **Fine-Tune** is headed by the layout, **Fine-Tune Columns** or **Fine-Tune Rows**, and shows only the parts that
  layout uses:
  - Columns: **Columns**, **Swimlanes**, **Sort Cards**, **Supported Cards**, **Card Layout**, as before.
  - Rows: **Sections**, **Columns**, **Fields**, **Tick Circles**, **Sort Cards**, **Supported Cards**. Swimlanes and
    Card Layout are kept as they were, unseen, for when the board goes back to Columns.
- **Sections**' tile reads "By column", or "By Assignee" (the field's name); its popover is an option list, **Column**
  first, then the groupings and fields as Swimlanes lists them.
- **Fields**' tile lists the row fields' names ("Number, App, Type, Due Date"; "No fields" when none); its popover lists
  the row fields in order, each with **Move Up**, **Move Down** and **Remove** buttons, then **Add a Field**, every
  other field the board's types offer, a press adding it at the end. At 8 fields Add a Field is dimmed with "Up to 8
  fields". The heading notes "The fields each row lines up, in order. On a phone a row shows the first three under its
  title."
- **Tick Circles**' tile reads "On, moves to Done" (the tick column's name), "Off", or "No done column" on a board with
  none; its popover is an option list: **Off**, then **Move to <column>** for each done column (the tick column
  pressed). On a board with no done column it says so: "Mark a column Counts as Done to tick cards off." and offers
  nothing.
- **The element menu** (a board's cog or right-click on an ordinary tab) leads its board rows with **Layout**, a
  flyout of the two layouts as an option list, then the rows of the layout's Fine-Tune parts, in the same order.
- Telemetry: `Plan` · `Changed` · `Layout`, `RowSections`, `RowFields`, `TickCircles`, as every set-up part sends.

## Rows

### What a row shows

- A row is one line: its **tick circle** (when the board shows them), then the **lead fields** among the row fields
  (Priority and Number, in their order), the **title**, then every other row field under its heading, in order; an
  Assignee shows as the person's disc. A field the card's type does not have, or that it holds no value for, leaves its
  place empty, so the fields stay lined up.
- Each field draws as on a card, at row size: Priority as its signal bars; Number in quiet semibold figures
  ("WI-2013"); Type as its name, quiet; a Choice, Labels or text value as a quiet tag cut with an ellipsis; a date in
  the board's short form ("4 Jan"), **red** once past or due today and not done, amber when due within two days; a
  person's disc (several people stacked); anything else as the one line [Card text](item-types.md#card-display) gives
  it, a [worked-out value](item-types.md#calculated-fields) and a linked card's title following the cards they read.
- A value cut with an ellipsis (a long type name, a status, a tag) shows its whole words in the shared tooltip on
  hover, as a Columns card's cut type name does; one that shows whole shows none. The Type value's tooltip also opens
  while its row holds keyboard focus. The value keeps its whole words as its text, so a screen reader reads it in full,
  and the row's own name already says the type.
- The title is one line cut with an ellipsis (two lines on a phone). A face-down card (Hide Writing) reads "Hidden
  card", its fields left out.
- **Headings**: one heading line above the sections, the row fields' names over their places ("Number", "Title",
  "App", "Due"), quiet, 12 px. It stays put at the top as the rows scroll. A phone has none.
- A row is 44 px high at the least, the board's text size scaling it. Hover tints it faintly; keyboard focus draws the
  board's focus ring; a selected row the brand ring; a row being carried fades to 35%.
- A done row (its card in any done column) draws its title struck through in the muted ink, and its tick filled.

### Sections

- **By column**: a section per column, in the board's order. **By a field**: a section per value, as the board's
  swimlanes by that field would make them (People, priorities, a Choice's options in order, then **No <Field>**), each
  section's rows in the board's column order, then rank or the board's sort.
- A section's head is a full-width bar on the column's tint: a chevron, the column's colour as a small square (a
  person's disc, a value's colour), its name, and its count; a column over its WIP limit shows "6 / 5" in the warning
  colour. Pressing it folds the section to its head or unfolds it, the chevron turning; folded sections are this
  person's, remembered on this browser, apart from the columns they fold in Columns (a column collapsed there is a
  section like any other here). Every section starts open.
- A section with no rows still shows its head and a slim space a row can be dropped into.
- **Add Card** follows each section's rows, for someone who may add (as a column's does): the title box opens there,
  and the card lands in that section (a field section: the board's first column, with the section's value; a section by
  Type makes a card of its type). Adding from a chip unfolds the section its title box opens in.
- Sorting (**Sort Cards**) orders each section's rows; while sorted, rows are not reordered by hand, as in Columns.

### Column settings in Rows

- A column's own settings (rename, colour, WIP limit, Counts as Done, Add Column After, Remove Column; [Plan board](plan-board.md#the-board-set-up)) are the same popover in Rows. On a board sectioned by column, each
  section head carries a cog at its right ("Open In Progress settings") for someone who may set the board up, and a
  right-click on the head opens them too; the popover hangs from that cog.
- Configure Board's **Columns** list ("Open <column> settings") and **Add Column** (which opens the new column's
  settings, its name selected) open the same popover: from the column's section head on a board sectioned by column,
  from the headings line over the rows on a board sectioned by a field (its sections are values, not columns, so they
  carry no cog). Closing it with Escape returns focus to the cog that opened it.

### The tick circle

- Shown at every row's start on a board with a done column and tick circles on; never on an Archive or All Cards
  board. A 22 px ring, filled with the brand colour and a tick when the card is done.
- **Ticking** a card that is not done is a real move to the tick column, the same write a drag makes, at the column's
  end: automations, repeating cards, live sync, card history and Undo all behave as they do for a drag, and the card
  remembers the column it came from (`doneFrom`, [Items](items.md#fields)). It is announced ("Done: Book eye tests").
- **Unticking** a done card moves it back to the column it came from when that is still one of the board's columns and
  not done, else to the board's first column that is not done; the remembered column is cleared in the same move.
  Announced ("To do: Book eye tests").
- Undo puts a ticked card back where it was, its column, place and remembered column with it; a mistaken tick costs
  one Undo.
- A card whose type leaves the tick column's status out is not moved; the refusal is announced, as a drag's is.
- The tick's target is at least 44 by 44 px (the ring centred in it). It is a checkbox: named by the card's title
  ("Book eye tests"), checked when done, in the Tab order after its row, Space or Enter toggles it. Pressed while
  focused, focus follows the card: it lands on the same card's tick in the section it moved to. Someone who may only
  view sees the rings but cannot press them (they are disabled).

### Moving rows

- A row is picked up and dropped as a card is ([Moving cards](plan-board.md#working-on-a-board)): by mouse, and on
  touch by holding it still a moment first where the board scrolls under the finger. The gap it would land in opens
  between rows; let go in another section and the card moves there.
- **By column**: a drop in another section moves the card to that column, in place. **By a field**: a drop in another
  section sets that field to the section's value (a person, a priority, an option; **No <Field>** clears it) and never
  changes the card's column; within its own section a row reorders within its own column. Let go among another column's rows, it lands beside
  the nearest of its own column's rows below that place, or last of them when there is none.
- A drop on another board, on the canvas or on the Trash does what a card's does.
- **Keyboard**: with a row focused, Up and Down move focus to the row above or below, across sections; Enter opens the
  card; **Shift+Up/Down** reorders it in its section; **Shift+Left/Right** moves it to the section before or after
  (folded sections included), announced ("Moved to Today"); Delete trashes it, N opens the title box in its section,
  and Shift+Space selects it, as on Columns. Moved into a folded section, focus goes to that section's head; after
  Delete, to the next row there, else the nearest drawn. A card holding several values is a row in each of its
  sections, and each key works the row that has focus.
- Several selected rows move together, as cards do.

### On a phone

- Nothing scrolls sideways. A row is its tick, its title (up to two lines), and under the title its priority bars,
  number, first other row field and due date in one quiet line, with the assignee's disc at the right. The headings are
  left out.
- On a phone (and in a board narrower than 600 px) every part keeps its 44 px target; the sections and Add Card are as
  on a desktop.
- A tablet's width (600 to 1,000 px) keeps the headings and lines up the first two row fields after the title, the
  due date and the assignee.

### Empty, loading and filtered

- **Empty**: a board with no cards never shows an empty-state message (no **No Cards Yet**). It draws as a board with
  cards does, only with no rows: the heading line, then every section with its head (colour, name, a count of 0,
  the cog for someone who may set the board up), folding as any section does, and **Add Card** at its foot for
  someone who may add. Adding from a section puts the card there: in that column by column; by a field, in the board's
  first column with the section's value (the **No <Field>** section's card takes none). A board sectioned by a field
  shows the sections a board with cards shows (its field's values and the **No <Field>** section). A card let go on a
  section lands in it, as on a board with cards. Someone who may not add (a Viewer) sees the same empty sections with
  no Add Card. Thomas (Work Tracker 2024): "when using a reminder style board, never show this message, instead show
  me all the columns etc with nothing in them but with add buttons". Columns keeps its own empty board.
- **Loading**: three skeleton rows.
- **Filtered**: the board's filter narrows the rows as it does the cards; a filter that hides every card shows the
  filter's hint in place of the rows ([Board widgets](board-widgets.md#when-the-filter-hides-every-card)).

### Everything else in Rows

- **Swimlanes** are not drawn in Rows (sections take their place); the board keeps them for Columns.
- **Card Layout** (the card size) and the board's card fields do not change a row; the row fields do.
- **Live edits**: every change anyone makes shows at once, as on Columns: a card moving, ticked or edited moves or
  redraws its row, peers' presence rings show on rows.
- **Export**: a board's picture (PNG, SVG, PDF, thumbnails and agent previews) draws the layout the board shows: Rows
  draws its sections and rows (tick, number, title and the due date), cut off at the board's foot with "+n more" as
  columns are. A row's due date shows in the board's short form and an over-limit section's count in the warning
  colour, as on screen. **CSV** is the same in both layouts: the cards, their columns and fields.
- **Dashboard slots** draw a Rows board as rows, simplified as any slot board is.
- **A busy board** (over 100 cards) builds only the rows near the view, as Columns builds its cards, so a board of
  several hundred cards opens and scrolls smoothly, a phone included.

## Who may do what

- **Editor**: chooses the layout and Rows' settings, and everything below.
- **Participant**: ticks and unticks cards, moves rows, folds sections, adds cards: what they may do with cards on
  Columns. They cannot change the layout.
- **Viewer**: sees the board in its layout, folds sections (their own), cannot tick or move.

## Agents

- `list_items` names a Rows board's layout (`layout: "rows"`) and its sections, fields, tick circles and tick
  column (`rows`); a Columns board lists as it always has.
- `add_board` (the CLI's `board add --layout rows`) and `change_board` take `layout` (`columns` or `rows`), and
  `change_board` takes Rows' settings by name: `sections` ("column", or a grouping or field by name, as `swimlanes`
  takes), `rowFields` (field names, in order), `tickCircles` (true or false) and `tickColumn` (a done column's name).
  The CLI's `board layout` takes them (`--layout`, `--sections`, `--row-fields` (or `none`), `--ticks on|off`, `--tick-column`).
  Each answers with the board's layout, and `change_board` with Rows' settings as they now are.
- Templates can name a board's layout and Rows' settings in their set-ups, as they name its swimlanes.

## Templates

Every Plan template's board names its layout, chosen by one rule (the owner, Work Tracker 2015: "review existing
templates to use the right layout choice for each"): **Rows** where people scan, tick off or compare cards;
**Columns** where cards flow through stages, or where WIP limits, voting or a row per person carry the meaning. A
board in Rows keeps its swimlanes for Columns, and its sections carry what its swimlanes did (a section per
workstream where the swimlanes were a row per workstream). Every Rows board people tick off has a done column, so its
tick circles work. Only new plans are affected: a plan already made keeps its boards' layouts.

| Template          | Board (tab)             | Sections             | Row fields                                                      | Ticks to      | Sorted by |
| ----------------- | ----------------------- | -------------------- | --------------------------------------------------------------- | ------------- | --------- |
| Reminders         | Reminders               | Column               | Priority, List, Repeats, Due Date                               | Done          | Due Date  |
| Shopping List     | List                    | Aisle                | Quantity, Shop, Status, Assignee                                | In the Basket |           |
| Bucket List       | Bucket List             | Group                | Status, Date, Assignee                                          | Been and Done |           |
| Project Planner   | Backlog                 | Parent (initiative)  | Priority, Number, Type, Status, Estimate, Assignee              | (no done)     |           |
| Sprint Board      | Backlog                 | Column               | Priority, Number, Type, Estimate, Assignee, Labels              | (no done)     |           |
| Team Retro        | Actions                 | Column               | Number, Assignee, Due Date                                      | Done          | Due Date  |
| Team Retro        | Archive (Past Retros)   | Column               | Number, Type, Assignee, Labels                                  | (Archive)     |           |
| Meeting Agenda    | Actions                 | Column               | Number, Assignee, Due Date                                      | Done          | Due Date  |
| Meeting Agenda    | Archive (Past Meetings) | Column               | Number, Type, Assignee, Labels                                  | (Archive)     |           |
| Weekly Planner    | Inbox                   | Column               | Type, Assignee, Due Date, Labels                                | (no done)     |           |
| Product Launch    | Checklist               | Parent (workstream)  | Priority, Number, Status, Assignee, Due Date                    | Done          |           |
| Product Launch    | Launch Day (Go / No-Go) | Column               | Priority, Number, Assignee                                      | Go            |           |
| Event Planner     | Tasks                   | Parent (workstream)  | Priority, Status, Assignee, Due Date, Labels                    | Done          |           |
| Client Onboarding | Tasks                   | Parent (client)      | Priority, Status, Whose Move, Assignee, Due Date                | Done          |           |
| Hiring Pipeline   | Onboarding              | New Starter          | Number, Status, Assignee, Due Date                              | Done          | Due Date  |
| Personal Goals    | Milestones              | Goal                 | Status, Due Date                                                | Done          | Due Date  |
| OKRs              | Key Results             | Objective            | Number, Status, Current, Target, Confidence, Assignee, Due Date | Done          |           |
| Trip Planner      | Bookings                | Column               | Kind, Cost, Assignee, Due Date                                  | Paid          | Due Date  |
| Trip Planner      | Packing                 | Assignee (who packs) | Bag, Status                                                     | Packed        |           |
| Study Planner     | Revision                | Column               | Course, Due Date, Labels                                        | Confident     |           |
| Help Desk         | Knowledge Base          | Column               | Assignee, Last Reviewed, Labels                                 | Published     |           |

- **Columns stay** on every other board: Kanban, both Sprint boards, Daily Standup, Bug Tracker's Triage and Fixing,
  Feedback Board, Content Calendar, Editorial Pipeline, Sales CRM's Deals, Hiring Pipeline's Roles and Pipeline, Help
  Desk's Tickets, Weekly Planner's This Week, Study Planner's Assignments, Trip Planner's Itinerary, the dated boards
  under a Gantt (Roadmap, Roles, Objectives, Timeline, Goals, Clients), and the Retro and Agenda boards people vote
  on. Sheet, form and dashboard templates have no board.
- **What the review found** (each board checked against its real columns, swimlanes, WIP limits and done column):
  - Product Launch's **Launch Day** had no done column, so its ticks could not work: **Go** is now its done column,
    after **No-Go** (Not Checked, No-Go, Go), so ticking a check is calling it Go and No-Go is never counted done.
  - Team Retro's and Meeting Agenda's **Actions** laid a row per person; in Rows each row shows its assignee's disc
    instead, the sections by column (To Do, Doing, Done), as an action list is ticked off.
  - Help Desk's **Knowledge Base** has four stages, but its work is a library people scan for what is written and
    when it was last reviewed, so it is Rows.
- The template pictures draw each template's first tab in the layout it opens in: Reminders, Shopping List and
  Bucket List as rows under their section heads, every other template as its columns. Start Planning's To-Do List,
  All Cards and Archive tiles draw their rows.

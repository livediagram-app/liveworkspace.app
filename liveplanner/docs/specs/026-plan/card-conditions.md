# Card conditions, state names and the status track

A card type can say **when one of its tabs shows** (Show When) and **what a card must hold before it moves into a
state** (Entry Rules). Both are made of the same thing, a **condition**: one test of one of the card's own fields.
The card type's States tab also **renames a state**, and the card's **status track** (the row of states across the
top of the card) gives every state the same room, ticks only the states the card has really been in, and marks a state
the card can't enter yet.

This spec adds to [Item types](item-types.md) (the type editor, its Configuration and States tabs) and to
[Plan board](plan-board.md) "The card layouts" (the status track). Where they say otherwise about a tab, a state's name
or the track, this spec wins. Blueprint: [card-conditions](blueprints/card-conditions.md).

Work Tracker 1846, 1848, 1850 and 1851. Thomas, 2026-12-15:

- "I want to make it so that I can conditionally show a tab based on some other field's property. So it could be like
  a checkbox where I check a POC is needed in order to show the POC tab. But I want it to work with any field type
  that can be used to make a conditional."
- "the overview and details tab shouldn't be changeable, because they're fixed tabs that have to be on every card."
- "I'd like to be able to rename the status there and have it carry through and rename it correctly."
- "you can only move a card to that status in the list if certain property is true ... by default, there's no rules
  ... the bars at the top of the modal need to reflect that. But it also means if I drag and drop it or use the MCP, it
  should reject it."
- "the actual boxes themselves for each status ... should all be the same width ... it says today, which is rubbish.
  So remove the today."
- "it should only really tick it if it's been in that status before."

## A condition

A condition names **a field of the card type**, **an operator** and, for most operators, **a value**. It tests the
card's own value of that field and nothing else: no other card, no clock, no time zone. So every viewer, the server and
an offline plan work out the same answer from the same card, and a change on the card (by anyone, from anywhere) shows
straight away for everyone.

The fields a condition can test, and what each offers:

| Field                                       | Operators                                                                       |
| ------------------------------------------- | ------------------------------------------------------------------------------- |
| Checkbox                                    | is ticked, is not ticked                                                        |
| Choice, Multiple Choice                     | is, is not, is any of, is empty, is not empty                                   |
| Text, Long Text, Title, Description         | is not empty, is empty, contains                                                |
| Number, Currency, Percent, Rating, Estimate | is (=), is not (!=), is more than (>), is less than (<), is empty, is not empty |
| Date, Start Date, Due Date                  | is before, is after, is empty, is not empty                                     |
| Person, Assignee                            | is not empty, is empty, includes (a person)                                     |
| Card (Parent and every Card field)          | is not empty, is empty, includes (a card)                                       |
| Status                                      | is, is not, is any of                                                           |
| Priority                                    | is, is not, is any of, is empty, is not empty                                   |
| Labels (the built-in and a Labels field)    | includes (a label), is empty, is not empty                                      |

- **Only those fields are offered.** A field of any other kind (a link, an email, a phone number, a date and time, a
  date range, a duration, a colour, a checklist, an image, comments, votes, a pull request, a calculated field) can't
  be tested and is never in the picker.
- A Multiple Choice field **is** an option while it holds that option; **is any of** holds when it holds one of them.
- **contains** ignores case. A date compares by its day. A person or a card is picked from the plan's people or cards;
  the condition keeps its id, so a rename never breaks it. A card is picked with the card picker (its search finds any
  card of the field's types, however many the plan holds; never one in the Trash). One the condition names that is in
  the Trash since reads "Old Card (in the Trash)", and one deleted for good "A card no longer here".
- A value that is missing or of the wrong shape simply doesn't meet the condition (a Number "is more than 3" on a card
  with no number is not met; "is not" is).

### A broken condition

A condition whose **field has been taken off the type** (or whose field changed to a kind that can't be tested, or no
longer offers that operator) is **broken**. It is kept with the type so nothing is lost, but it is ignored: a tab with a
broken Show When **always shows**, and a broken Entry Rule **never refuses a move**. The type editor flags it in amber
where it is set, saying what happened, with the way to remove or change it.

## Show When: a tab that shows only when it is relevant

Every **custom tab** of a card type can have one **Show When** condition. On a card whose fields meet it the tab shows
where it always did; on one that doesn't, the tab is not there.

- **Overview and Details are fixed tabs**: they show on every card, always, and offer no Show When. (Details is the
  side column, and a phone's last tab; Overview is the type's kept first tab.)
- **No condition: as today.** A tab without one shows on every card, exactly as before. Card types saved before this
  read with no condition.
- **Live.** Ticking "POC Needed" on the card shows its POC tab at once, for everyone looking at that card, as any change
  to the card reaches them.
- **Hidden tabs keep their values.** Hiding a tab never clears or changes a value in its fields. Showing it again shows
  them unchanged. Agents, exports, filters and the board keep reading and writing those fields as always.
- **A required field on a hidden tab is not required** while the tab is hidden: a new card isn't asked for it and a
  change that empties it isn't refused. Once the tab shows, the field is required again.
- **The open tab hides: the card switches to Overview** (the type's first tab that shows). Nothing is lost: the field
  being typed in had saved as it changed.
- **Where it is set:** the Configuration tab of the type editor. Each custom tab has a **Show When** line under its
  header: off, it reads "Shows on every card." and a **Show Only When…** button; on, a tinted box headed Show When
  holds the condition (**[field] [operator] [value]**, picked from lists, or typed for text, a number or a day) with a
  remove button, edited in place. A condition still missing its value says so, and Save waits for it. Overview's
  header reads "Always shown" with no button.
- An inherited type's tabs are its base's, Show When included; it changes them on the base.

## The States tab

### Renaming a state

Each state in **Order** has its name in place, as an editable field. A new name is saved with the type (Save), and it
renames that **state**, by its id, everywhere it is named: every board column that holds it on every tab, the status
track, every status menu and filter, automations, the plan views and agents' answers all read the new name. Cards stay
in it; nothing is moved, split or orphaned, because cards, filters, automations and views keep the state's id, never its
name.

- A name is put in Title Case and cut to a column name's limit, as a column's rename is.
- A name another state already has is marked in place, and Save says "Give each state its own name.", as two states
  never share a name ([One name, one state](plan-board.md)).
- A blank name puts the old one back.
- A state no board holds (listed under No Board) has no column to rename, so its name reads only.

### Entry Rules: what a card needs before it moves in

Each state can have **Entry Rules**: up to four conditions, all of which a card must meet to move into the state.
None by default.

- Set in **Order**: each state's row has an **Entry Rules** button; open, the row unfolds the state's conditions in
  place, each a **[field] [operator] [value]** sentence with a remove button, and **Add Rule**. A state with rules says
  how many on its button ("2 Rules"), tinted so it stands out. They save with the type.
- **Every door keeps them**, with one check on the server ([one check](#one-check)): dragging a card onto a column,
  the card's status track, its Status field and the phone's status pill, a board's keyboard moves and card menu, moving
  a selection of cards, a column removed with cards in it, automations, and agents (`change_items` moving a card or
  setting its status).
- **A refused move says why**, naming the state and what is missing: "Can't move into POC until POC Needed is
  ticked" (a state no board shows is "that state"). A drag snaps back; a card's menu lists the state turned off with
  what it needs ("Move to POC", "(needs POC Needed is ticked)") rather than leaving it out; a selection's refused cards stay where they are and the rest move ("1 card stayed: ..."); an automation's run
  fails at that step with the same words.
- **Cards already in a state are unaffected** when a rule is added to it; they move on and back as before (moving
  out is never refused).
- **Once the condition is met the move works at once**, with no reload: the rule is worked out from the card as it is
  now.
- **What is never refused**, as with the states a type leaves out: a card being made (in whatever column it is added
  to), an undo or redo, a card put back from the Trash into the state it was trashed from, and a move to the Trash.

## The status track

The row of states across the top of an open card (Command Center and Work Conversation; a phone's folded bar in every
layout that has one).

- **Every state's box is the same width**, whatever its name or what it shows. On a narrow screen the row keeps a
  readable width per box and scrolls sideways; no box is squashed.
- **A long name is cut** with an ellipsis in its box; its full name shows on hover (a tooltip) and is read in full by a
  screen reader.
- **The current state** is filled in the brand colour with a dot before its name, and is announced as the current
  step. It no longer says how long the card has been there ("Today", "4 days"): that shows in its tooltip ("In Review,
  for 4 days") and its spoken name, and stays in the Card Story layout's time bar and the board's Age.
- **A tick means the card has been there.** A state shows a tick only when the card's history shows it in that state
  before (it moved into it or out of it), whether that state is before or after the current one. A state the card
  skipped (On Hold) shows no tick, wherever it sits. A card with no recorded history (an offline plan, a Practice card,
  or history not read yet) shows no ticks: never by position. The states come from the history as kept, before its
  quick changes are grouped for Activity: one person's moves within a minute read there as one move (Idea to Doing),
  and a move straight back cancels out, but every state they passed through (To Do, Done) still shows a tick, after a
  reload too.
- **A state the card can't enter** (an Entry Rule unmet) is drawn muted with a lock, can't be pressed, and its tooltip
  and screen-reader name say what it needs ("POC, unavailable: needs POC Needed is ticked").
- Pressing any other state moves the card there, with an Undo, as before.
- The track reads the card's history when the card opens (one request, shared with the Activity tab and a layout's
  chat or story when they read it at the same time). The ticks and the marks follow the card live: a state this screen
  sees the card leave is ticked at once, a move (anyone's) reads the history again after a moment, and a field change
  re-marks the states at once.
- **Pressing an unavailable state** moves nothing and says why in a message ("Can't move into POC until POC Needed is
  ticked"); on a phone, Move to {next} does the same when the next state is unavailable.
- **On a phone** the track folds to one bar of equal segments (current, visited, the rest), "Step 3 of 5" and **Move
  to {next}**, where next is the state after the current one, marked with a lock when the card can't enter it.

Screen readers: each box is named "{name}, current status, for 4 days" ("since today"), "{name}, visited", "{name},
not visited" or "{name}, unavailable: needs {what}", plus ", move here" where pressing moves the card.

## Agents

- `list_items` (the card list the cards' tools read, called list_cards on the card) gives each tab's Show When as `showWhen: { field, op, value }` with its
  words, and each state's Entry Rules under `entryRules`, fields by name.
- `change_card_types` sets a tab's Show When with the tab (`showWhen`, or `null` to clear it; left out, a tab of the
  same name keeps its own) and a state's Entry Rules with `entryRules` (each state's whole list; an empty list clears
  it). A Show When on Overview or on a tab named Details is refused, as is a field the type lacks, a field that can't
  be tested, or an operator its kind doesn't offer, each saying what it can be.
- `change_items` moving a card, or setting its status, into a state whose Entry Rules it doesn't meet is refused
  naming the state and the rule it misses ("Can't move into POC until POC Needed is ticked"; "that state" where no
  board shows it): set the field first, then move it.

## One check

The server refuses a move into a state whose rules the card doesn't meet on every write that can move a card (a card's
write, a batch of moves or patches), from the card as the write leaves it. The offline store runs the same check, and
the editor runs it before it writes so the screen says why at once. Automations check it at each Move step against the
card as the steps before left it.

## Share roles

Show When and Entry Rules are part of the card type: only an **Editor** changes them (the type editor and
`change_card_types`). Everyone who can see a card sees the tabs its conditions show. Entry Rules hold for everyone who
can move a card: an Editor, a Participant moving cards, an agent and an automation alike.

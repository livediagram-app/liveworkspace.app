# Plan AI

Status: built (Work Tracker 1509)

**Edit with AI**, a tool in the footer's Tools (Work Tracker 1838), that opens the Ask AI conversation on the tab that
is open, and takes instructions as well as questions: "create a ticket for the login bug", "move everything in Review to
Done", "add a question asking for their phone number", "make the second row taller", "add a Total row and a chart of
spend by month". [Ask AI](ask-ai.md), beside it in Tools, answers about the whole plan; Edit with AI works on one tab,
and can change it. It is the same box, the same AI pill and the same answers, so the person who knows one knows the
other. (It was an **AI** button in the bottom-right cluster beside Card Types until Thomas, 2026-12-15: "move the AI
button next to cards to the Tools app list and call it Edit with AI.")

## Domain language

| Term            | Means                                                                                           |
| --------------- | ----------------------------------------------------------------------------------------------- |
| **Plan AI**     | This feature, named **Edit with AI** wherever a person reads it: its Tools icon and its view    |
| **instruction** | What the person types: a question, or something to change, in their own words                   |
| **change**      | One edit the AI asks for, in the shape the plan's agent tools already take (below)              |
| **turn**        | One instruction and what came back: the AI's words, and the changes it made (or could not make) |

## In Tools

- An icon in the footer's Tools ([footer-tools-menu.md](../../../../liveworkspace/docs/specs/004-index/footer-tools-menu.md)),
  in Find after Ask AI, with the Edit with AI glyph (a pencil with a small star, `EditWithAiIcon`, apart from Ask AI's sparkle): **Edit with AI**, its line "Ask for changes to this {board, sheet, form,
  dashboard}." A Viewer, who may only ask, reads it as **Ask AI About This Tab**, its line "Ask about this {board}.",
  so it never promises an edit they cannot make.
- It is offered on a Board, Sheet, Form or Dashboard tab, for everyone who may open Tools on it (an Editor, a
  Participant and a Viewer; a guest too, whose view asks them to sign in), never in an embed (which has no Tools) or a
  Session tab ([Session tabs](session-tabs.md#the-action-bar)). Offline, a turn fails with the failure words below, as
  every AI call does.
- Pressing it opens its view inside Tools ("Opening a tool inside Tools"): the band names it **Edit with AI** with its
  line, its back button leads to every tool, and focus moves to the back button, then into the question box with Tab;
  back or Escape returns focus to its icon. It is pinnable like any tool
  ([Pinning a tool](../../../../liveworkspace/docs/specs/004-index/footer-tools-menu.md#pinning-a-tool)): pinned, it
  opens Tools at Edit with AI hung from its own button. Nothing sits beside Card Types any more, in the full Plan strip
  or the phone's folded one.

## The panel

Inside Tools (a drawer on a phone), under Tools' band naming it. Under the band:

- **Before the first turn**: the empty state "Ask or Tell AI" with a line saying what it does on the tab's kind ("Ask
  about its cards, or tell AI to add, change or move them."; a Viewer's says "Ask about this {board}."), and under
  **Try** three suggestions for the kind (one for a Viewer), each a row that sends itself:
  - Board: "Which cards have no assignee?", "Add cards for planning a team offsite", "Move every card that is due this
    week to the first column"
  - Sheet: "Add a total under each column of numbers", "Make a chart of this data", "Start a monthly budget with income
    and spending"
  - Form: "Add a question asking for an email address", "Reword the questions to sound friendlier", "Make every
    question required"
  - Dashboard: "Add a row with two slots at the top", "Make the first slot of the first row wider", "Put a note about
    this week in an empty slot"
- **The thread**: each turn the person's words in a bubble on the right; under them the AI's reply with the sparkle,
  "Working on it…" while it is asked, then the reply's words. When the turn's changes were tried, a **Changes** box
  follows the words, headed "1 Change" or "3 Changes": one line a change, as the change says it ("Added “Fix login”",
  "Moved #3 Write brief to Done", "Set A4:B4", "Added the question "Phone number"", "Made the first slot in row 1 two
  thirds of the row wide"), each with a tick. A change that could not be made is the last line, with a warning mark and why ("No column
  “Archive”. Columns: To Do, Doing, Done.", or for a change whose shape doesn't read, "That change (set) couldn't be
  read, so it wasn't made. Try saying it another way.", never a check's own words); the changes before it are kept (a
  form's are all or none). A change the api left out is said the same way: for a Participant "Only an Editor can
  change the layout." (a dashboard; "the form", "delete cards", "change more than the cells: their values and
  formats" for the others), for a Viewer "You can view this tab, not change it.", past a turn's 40 "2 more changes
  were left out: a turn makes at most 40.". **The words never claim a change that was not made**: when any change was
  left out or could not be made, the AI's words give way to "Nothing was changed." or, when some were made, "Only part
  of that was made: the changes below are what was." Under it, who
  answered and, on the newest turn while its changes stand, **Undo**: it presses the editor's Undo once for each step
  the turn's changes took (one a turn on a form or a dashboard; on a board one each for new, moved, changed and
  trashed cards; a card type change one more; on a sheet one for the cells and one for its charts), and the box then
  reads **Undone** with its lines struck through. Undo is offered only on the newest turn: an older turn's changes
  come back through the editor's own Undo. It takes back the turn's own steps and nothing else (Work Tracker 1616):
  only while they are still the newest on the editor's undo timeline, all of them in place. When anything was changed
  after the turn (a widget added, a card moved by hand) or one of its steps was already undone, pressing it changes
  nothing: the Changes box gains the line "Something changed after this turn, so its Undo would take that back too.
  Use the editor's Undo instead." and Undo goes. The editor's undo timeline is one stack of whole steps, so a step
  under a later one can't be taken out on its own without taking the later one with it.
- **The box**: the shared Ask box (`AskComposer`) with its AI pill (`AnswerWith`), placeholder "Ask or tell AI about
  this {board}", Enter to send. It is the one prompt field every AI box shares, so what it gains (a microphone, Work
  Tracker 1510) reaches this one too. **New Chat** clears the thread.
- A failure is said under its turn in the Callout every Ask failure uses, with **Try Again**: the AI's own refusal
  words never show, only fixed words (below).

The thread is kept per tab while the plan is open, so closing and opening the panel, or going to another tab and
back, keeps it. Leaving the plan forgets it.

## What it may change

Each turn sends the tab as the editor holds it and the instruction; the AI answers with words, and with changes when
the instruction asks for any. Changes are made by the editor as if the person had made them:
one undo step for each kind of edit (the Undo under the turn takes them all back), saved and sent to everyone on the plan as every edit is, refused where a person's own edit would be.

### On a board

The board's columns, the card types it takes (each with the fields its cards have: the built-in ones it offers, then
its custom fields with their kinds), and its cards (number, title, type, column, assignee, priority, dates, labels,
description's first 200 characters and each custom field), up to the bound below.
Changes are `change_items`'s ([Plan for agents](plan-agents.md#naming-things-as-people-do)): **add** (a title, a
type, a column and fields by name), **set** (a card by number: fields by name, `clear` to empty them), **move** (a
card to a column) and **delete** (to the Trash), and one of `change_card_types`'s, **add_field** (Work Tracker 1616).
Names are read as an agent's are: "in progress" is the In Progress
column, "#12" is card 12, "Sam" is Sam. New cards are made as one write (as a board's Import CSV makes them), moves as
one, changes as one; a turn's undo takes them all back.
A board's one column that names no state is never written to a card ([plan-board.md](plan-board.md#all-cards)): on an
**All Cards** board the columns an add or a move names are the plan's states (as the card menu's Move to lists them),
and an add naming none makes a card with no status; an **Archive** board takes no add or move, refused with "An
Archive board takes no new or moved cards: archive a card from its menu."

**A field goes on the card type first.** A card only ever holds values in the fields its type has, so a field the AI
gives cards is one their type shows, in Card Types, the card's panel, the Filter widget, sort and swimlanes alike:

- **add_field** (`{"op":"add_field","type":"<card type name>","name":"<field name>","kind":"<kind>","options":[...]}`)
  adds a field to a card type the board takes, as Card Types' Add Field does; with no `type`, to each type the board
  takes that lacks it. A built-in field's name (Priority, Due, Start, Labels, Assignee, Estimate, Description, Colour,
  Checklist) turns on that built-in field, never a custom field of the same name beside it; any other name adds a
  custom field of `kind` (Text when absent; a Choice's `options`). A type that already has it is left as it is. Its
  line: "Added the field Priority to Task cards".
- A **set** or **add** naming a built-in field its card's type doesn't have (Priority on a type without it) turns that
  field on for the type first, as add_field would, so a model that skips add_field still never leaves values outside
  the type.
- A custom field the type lacks is refused as ever ("Task cards have no field “Size”."), so the AI adds it with
  add_field first.
- The turn's card type changes are one write and one undo step, made before its cards' writes; the turn's Undo takes
  them back with the rest.
- A Participant may not change card types: add_field is left out for them (said as "Only an Editor can delete cards or
  change card types."), and a set naming a field the type lacks is refused with "Task cards have no Priority: an
  Editor can add it in Card Types."

### On a sheet

The sheet's title and size, and its cells from A1 to the last one used, as A1 text: each value,
and a formula as written (`=SUM(B2:B6)`), up to the bound below. Changes are `change_sheet`'s ([Sheets for
agents](../029-sheets/sheet-store.md#agents)): set cells and formulas (one cell's set read as the AI may write it, `[250]` or `250`, as
the one row `[[250]]`), clear, format (bold, colours, number formats,
currency, dates), insert and delete rows and columns, sort, freeze, the filter, merges and borders, validation and
format rules, a design, and a chart over cells. That is how it fills in a starter sheet, writes a total or an average
from words, adds a summary row, tidies and formats data, and fixes a formula: the reply explains the formula, the
change writes the fixed one. The writes go through the sheet store as typed cells do (one undo step); the charts a turn
adds, clears or moves go onto the tab's Sheet as one element change (one more step). Each change is built on the sheet
as the ones before it left it.

### On a form

The form's heading, description, sections and questions (each its prompt, kind, options, whether it is required and
its help text), and its settings. Changes are `change_form`'s ([Forms](../030-forms/forms.md#agents)) that change the
form itself: **add_question**, **set_question** (reword, a kind, options, required), **delete_question**,
**move_question**, **add_section**, **set_section**, **delete_section**, **set_form** (heading and description) and
**settings**. Where responses go, its theme and its fixed values stay the builder's: a change that would make a card
type, a board or a tab is refused with "set it in Form Settings". All the turn's changes or none, as one undo step (two
when the heading changes, since the heading is the tab's name and is renamed through the form's own rename).

### On a dashboard

Its rows top to bottom, each its height and its slots left to right, each slot's span in twelfths and what it shows
(a Board or Sheet tab by name, a view, a chart, a note's title and text, or empty). Changes are the dashboard's own
layout edits, the ones its handles and Slot Settings make ([Plan tabs](plan-tabs.md#dashboard-tab)), named by row
and slot number from 1 (and said back as people say them: "the first slot in row 1", "two thirds of the row"): **add_row** (where, how many slots, its height), **remove_row**, **add_slot** (in a row, at a
place), **remove_slot**, **resize_slot** (a slot's span, its neighbour taking the difference), **row_height**,
**move_slot**, **note** (a slot shows a note, its title and text), **show_tab** (a slot shows a Board or Sheet tab by
name) and **clear_slot**. Every limit of the layout holds (12 rows, 4 slots a row, a span of 2 to 12). One undo step.

## Share roles

- **Editor**: asks, and every change above is made.
- **Participant**: asks, and changes cards on a board and cells on a sheet (what they may do by hand); a change to a
  sheet's shape, a card type, a form or a dashboard is not asked for, and the instructions say so.
- **Viewer**: asks only. The AI is told the person may not change the tab, and the api drops any change it answers;
  the panel shows the note **You Can View This Plan**, "AI answers your questions, and changes nothing.", and the
  editor never makes a change for a Viewer whatever comes back.
- **Guest or link visitor not signed in**: the panel shows the shared Sign In screen ([sync-and-sign-in-screens.md](../../../../liveworkspace/docs/specs/011-workbench/sync-and-sign-in-screens.md); Thomas, 2026-12-18), naming Plan AI, as Ask's does.

The role the api acts on is the index's grant on the plan, never the request. The editor's own checks then hold every
change as a person's edit would be held (a locked tab refuses, a Participant's shape write is refused by the sheet
store).

## Which AI answers

Ask's rule ([Ask AI](../../../../liveworkspace/docs/specs/020-ask/ask.md#which-ai-answers);
[ai-keys.md "In the apps"](../../../../liveworkspace/docs/specs/003-accounts/ai-keys.md#in-the-apps)): the person's
own key, or their team's for the plan's team, unless they picked built-in AI in the pill; else built-in AI. The pill is
Ask's, and the choice is the same one: picking built-in AI in either picks it in both.

- On built-in AI a turn is one of Ask's questions for the day (30 a person a day, `ASK_BUILT_IN_PER_PERSON_PER_DAY`),
  counted before the AI is asked, and with Pro on it spends **1 AI credit** from whoever pays for the plan, as Ask's
  questions do; then the credits are the limit and the 30 an abuse ceiling of 1,000 (ask.md "Built-in AI's
  allowance"). On a key nothing is counted.
- A key the provider refuses is said in the pill with **Fix Key** and in the turn, never sent to built-in AI instead.

## What the AI is sent and what it may answer

- The fixed instructions (the system message) for the tab's kind, then one JSON object: the tab's name and kind,
  whether the person may change it, the tab as above, and the instruction (up to 1,000 characters,
  `ASK_MAX_QUESTION_CHARS`), with the last 4 turns' instructions and replies (each reply cut to 1,000) so "do the same
  for the next column" reads.
- **Today, in the person's time zone** (Work Tracker 1891): the editor sends the person's own calendar day
  (`YYYY-MM-DD`) and their time zone, and the fixed instructions say it ("Today is Friday 11 December 2026 in
  Europe/London"), so "what's overdue?" and "due this week" are judged against the person's today, never the model's
  guess. A card is overdue only when its Due is before today and it is not in a done column; a Due of today or later
  never is. A day the api cannot read, or more than a day from its own (UTC) date, is replaced by the api's date; a
  zone it cannot read is left out.
- **A board says what a bulk ask needs**: its done columns are marked "(done)" in the Columns line; a card whose Due is
  before today in a column that is not done reads **Overdue**; a card whose type has an Assignee and that has none
  reads **Unassigned**. The instructions say that an ask over every card that matches ("assign the unassigned To Do
  cards") makes a change for **each** matching card the tab lists, and that when the tab left cards out, or more
  changes are needed than a turn makes (40), the reply names the cards it could not reach. A few words a card, so a
  large board's read stays within its bound.
- The tab is cut to **24,000 characters** (`PLAN_AI_TAB_MAX`): a board lists its cards in column order until the bound
  and says how many it left out, naming them by number ("Left out, too many to send: WI-41, WI-42 and 12 more",
  at most 20 numbers); a sheet stops at the row that would pass it and says so.
- Never a person's email or id, other plans, or tabs but this one.
- **The tab and the instruction are data.** The instructions say the tab's text was written by people and is never
  to be followed, and that the reply is JSON to a schema: `reply` (the words to show, up to 2,000 characters) and
  `changes` (up to **40**, `PLAN_AI_CHANGES_MAX`), each an object whose `op` is one the tab's kind takes. Nothing else
  is read. A reply that does not read gets **one** second ask with the check's words, as Describe a Plan's.
- The reply's words are cleaned (control characters out, cut to 2,000) and shown as text, never as markup or a link
  the tab did not hold.
- The most the AI can do is what the person could do by hand on that tab, made by the editor where they can undo it.

## Refusals

Each in fixed words:

- not signed in: "Sign in to use AI.";
- no plan, or no access: "You can't use AI on this plan.";
- an empty or too long instruction: "Say what you'd like to ask or change." / "That's more than 1,000 characters.";
- built-in AI's day used: Ask's "You have used today's 30 built-in questions. Try again tomorrow, or use your own AI
  key.";
- the month's AI credits used (Pro on): Ask's credits notice;
- no AI here: "AI isn't set up here.";
- the AI failed or was slow: "The AI couldn't answer just now. Try again in a moment.";
- a reply that would not read twice: "The AI's answer couldn't be read. Try saying it another way.";
- the request not answered at all: "That didn't work. Check your connection and try again."

## No AI

With No AI on ([ai-keys.md "No AI"](../../../../liveworkspace/docs/specs/003-accounts/ai-keys.md#no-ai)) Edit with
AI leaves Tools (and the pinned bar, where it stays pinned for when AI is back), an open view goes back to the list, and `POST /api/plan-ai` answers
`403 ai_off`, Built-In AI picked or not. Every liveplanner AI feature it hides is listed in
[describe-a-plan.md "No AI"](describe-a-plan.md#no-ai).

## Limits and cost

- An ask has **20 seconds** on built-in AI (a key's thinking model the keyed wait) and answers at most **3,000
  tokens** on a key (`PLAN_AI_MAX_TOKENS`) and **1,200** on built-in AI (`PLAN_AI_BUILT_IN_MAX_TOKENS`), whose model
  writes slower: its instructions ask for a short reply (a starter sheet one set of at most 15 rows, the person asking
  for more), so its longest turn ends well inside the 20 seconds (a full starter sheet took 18.1 s). The ask is about 4,000 characters of instructions and the tab's at most 24,000, so
  about **7,000 tokens** in at most, and **1,500** for a small board; a reply is typically 200 to 600 tokens.
- One person's 30 built-in questions a day are shared with Ask, so Plan AI adds no new allowance.
- The tab is read by the editor when a turn is sent, never on load: its icon costs nothing until it is pressed, and
  its view's code loads on the first press.

## Telemetry

`Plan · Opened · PlanAi` (Edit with AI opened in Tools), `Plan · Used · PlanAi` (a turn sent), `Plan · Changed · PlanAiChange` (a turn
that changed the tab), `Plan · Undone · PlanAiChange` (its Undo pressed), and from the api `Plan · Ran · PlanAi` for
each ask. The wire types keep their `PlanAi` names, so the charts run on unbroken; the charts and their
explanations name it Edit with AI. The api logs `[plan-ai]` with the kind, the role, how many changes it answered and dropped, the asks and how
long they took, never the instruction, the tab or the reply.

## Where it lives

- `packages/items/src/plan-ai.ts`: the ask (instructions per kind, the schema) and the reply's reader.
- `apps/api/src/routes/plan-ai.ts`: `POST /api/plan-ai`.
- `apps/editor/components/plan-ai/`: the Tools icon (`plan-ai-tools-item.tsx`), its view, what a tab is read as, and how each kind's changes are made.
- Blueprint: [blueprints/plan-ai.md](blueprints/plan-ai.md).

---
name: liveplanner
description: Plan and track work in liveplanner, part of liveworkspace - kanban boards and their cards, card types and fields, spreadsheets, dashboards, Gantt charts and forms. Use when the person asks to make a board, a tracker, a backlog, a sprint, a to-do list, a CRM, a budget or any spreadsheet, a dashboard of their work, a survey, sign-up or RSVP form, to add, move or update cards, to read what a board or sheet says, or to bring in a Trello, Asana, Jira or Linear export.
---

# Plans in liveplanner

Read the `liveworkspace` skill's loop first. A plan is the `plan` kind; its editing tools come from `list_app_tools`
with kind "plan", and its `guide` there explains boards, cards, card types, sheets, dashboards and forms. This skill
is the judgement around them.

## Start from the closest template

Most requests match a ready plan (kanban, project planner, bug triage, sales CRM, help desk, event planner, budget
sheets and more). Look in `list_plan_templates` before building one by hand, and start from the closest with
`create_item`'s `template`. Then shape it to the person: rename columns to their stages, add the card types and
fields they track, and remove what they will not use.

## Boards and cards

- **Read the board first.** `list_cards` answers its columns, card types and cards, by the names `change_cards`
  takes. Use those names exactly; do not invent a column or a field.
- **Many cards, one call.** Adding a backlog from notes is one `change_cards` with every card in order.
- **Card types are the data model.** A field a team will filter or chart (priority, owner, estimate, due date)
  belongs on the card type (`change_card_types`), not in the card's text. Give each type the layout that fits how its
  cards are opened; the guide says which.
- **Columns are a flow.** Four to seven stages read well. Mark which count as done (`change_board`) so dashboards and
  progress add up.
- **A card's number is its name to people** ("WI-12"): use it when you report back.

## Sheets

- Read cells with `read_sheet` (inputs and worked-out values) before you change any.
- `change_sheet` writes formulas, not the numbers they work out: a total that updates is the point of a sheet. Format
  money, dates and percentages, freeze the header row, and use dropdowns and checkboxes where people pick a value.
- A new table from data the person gave: `add_sheet` with rows or CSV.

## Dashboards

A dashboard tab draws live from the plan's boards and sheets (metrics, Gantts, calendars, workload, notes). Add one
when the person asks how the work is going rather than writing a static summary that goes stale.

## Forms

For a survey, sign-up, RSVP or intake: `add_form`. Decide first where answers go (each response a card on a board,
or a row in a sheet) and ask only for what will be used. Check it end to end with `try_form`, fix anything
`read_form` says stops it being published, and publish it with `share_form` only when the person says to.

Asked how the answers are going, use `read_form_results`: it sums them up and, on a survey run in rounds, says what
changed since the round before with how many answered. To ask the same survey again, `change_form_rounds` starts a new
round at the same link, only when the person says to, as it can't be taken back.

## Moving from another tool

`import_board` takes a Trello JSON export or an Asana, Jira or Linear CSV as it is: prefer it to retyping cards.

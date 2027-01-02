# Date fields

Status: shipped

## What

Every date and time field (`date`, `datetime-local`, `time`, `month`) in every app fits the box it is
laid out in, on a phone and a tablet as on a desktop. A date field is as wide as the column it sits
in and never wider: the Plan card panel's Start, Due and custom Date fields, the decision record's
Date, and any later one.

## Why

iOS and iPadOS Safari draw a native date field as a centred pill with an intrinsic minimum width.
That minimum beat the field's own full width, so in a narrow column (the card panel on a phone, its
two-column field grid on an iPad) the field ran past the panel's edge and pushed the page sideways.

## The rule

- **Default, everywhere.** The shared theme (`@liveplanner/tailwind-config`) gives every date and
  time field no minimum width and a maximum of its container, so a field does nothing to fit.
- **On touch WebKit** (iOS and iPadOS) the native pill is dropped: the field draws with its own
  border, padding and type like any text field, the value sits left-aligned and centred in
  the box's height, whether the height comes from padding or is fixed, and an empty field keeps one line's height. Tapping still opens the system date picker.
- **Desktop browsers** keep their native look and calendar icon.
- In the base layer, so a field's own utilities still win.

## Typing and saving

A date field (`DateInput` in `@liveplanner/ui`) saves a date only once it is whole, so typing one
in a segment at a time never loses what is already there.

- **A whole date saves at once.** Picking a day from the calendar, or typing the last digit of a
  four-digit year, saves it. A year below 1000 is still being typed (the browser reads the first digit
  of 2026 as the year 0002), so it never saves; years run from 1000 to 9999 and no further.
- **A part-typed date waits.** While any segment is empty or the year is short, nothing is saved and
  nothing is cleared: the day and month stay as typed.
- **Leaving a part-typed date puts the saved one back**, as does Escape. Nothing half-typed is ever
  kept, and the field never shows a date that is not saved.
- **Clearing every segment** (or the browser's clear button) clears the date.
- **A change from elsewhere** (a collaborator, undo) shows in the field at once, except while
  the field has focus, so it never overwrites typing in progress.
- **An empty date reads as a placeholder.** Its dd/mm/yyyy mask is muted, as a text field's placeholder is, so
  it never looks like a typed value; it takes the full ink again while the field has focus.

The Plan card panel's Start, Due and custom Date fields, the decision record's Date, a form's Date and Date Range
answers, a dashboard's Key Date, a Sprint Review's From and To, a date in Add from Photo's checklist and a Show When, Entry Rule or automation's
day all use it. Set Field on a selection takes a whole date only.

## Clearing a date

iOS and iPadOS Safari give a set date field no way to be emptied: a tap opens the system picker, which changes the
date but never removes it (its Reset puts back the date the field had), and there are no segments to delete. So a
date is cleared with the field's own control, never the browser's (Work Tracker 2013).

- **Clear, beside the box.** Every date field a person can change has a **Clear** button to its right, in words, a
  gap away from the box so a tap on the date never lands on it. A screen reader hears it with its field's name
  ("Clear Due"). On a touch screen its tap area is at least 44 × 44px ([touch-targets.md](touch-targets.md)).
- **Its place is kept.** With no date the button is hidden but keeps its room, so setting or clearing a date never
  moves the box or what follows it. A field that can't be changed (a Viewer's) has no Clear.
- **Clearing is one change**, as any edit of the field: on a card, the card face, Due Soon, sorting and due and
  overdue automations read the empty field at once, and Undo puts the date back.
- **By keyboard** Clear is the Tab stop after the box; once it clears, focus goes back to the box.
- **A Date Range has one Clear**, beside its From and To, since clearing either end clears the range.
- **A date that can't be empty says why** rather than doing nothing. A required card field
  ([item-types.md](../026-plan/item-types.md#required-fields)) answers "Launch Date is required on Release cards", as any
  required field does, and keeps its date. A date a setting needs (a repeat's Last Day, a forecast's By) answers in a
  line under the box, saying what to do instead, and keeps its date; so does emptying it from the keyboard.
- **Everywhere a date is edited**: `DateInput` (`@liveworkspace/ui`) draws it for every app, and the editor's
  Date and Time box, a Date Range, a form's Date, Date and Time and Date Range answers, a form's Close On and a
  dashboard's Key Date draw the same button (`DateClear`). A sheet's date cell clears as any cell does (Delete, or
  emptying it while editing), so its hidden picker field has none.

## A dropdown on a date opens the picker

Where a date is chosen from a dropdown rather than typed (a Start or Due column in a
sheet's card table), the dropdown opens the system date picker straight away, anchored to the cell.
There is no popover holding a second date field. Typing a date stays in the cell itself.

## Showing a date

A card's saved date reads the same way wherever Plan shows it: day, short month and year ("30 Oct 2026") in the card
panel and its custom fields; day and short month ("30 Oct") on a board card, where room is
tight; day, long month and year ("30 October 2026") on a card's slide. All of them go through one
`dayLabel` helper, in the viewer's locale.

## Times and ranges

A [Date and Time](../026-plan/item-types.md#date-and-time-fields) field and a timed
[Date Range](../026-plan/item-types.md#date-range-fields) use a date-and-time box (`datetime-local`, `DateTimeInput`
in the editor), a plain Date Range two date boxes (`DateInput`), with the same width rule and the same typing and
saving rules: a whole value saves at once, a part-typed one waits, leaving puts the saved one back, and clearing
clears it, with the same Clear button (above). A form's Date and Time answers and its Close On use the same box, so a
year being typed never closes a form or empties an answer.

- **Typing one end past the other.** Typing the 15th passes through the 1st, which may cross the range's other end.
  While the box has focus the other end is worked out from where it was as the typing began, so an end only passed on
  the way is given back; leaving the box keeps the range as it then stands.

- **Time zones.** The box shows and reads the moment in the viewer's own zone; the stored moment is UTC with the zone
  it was set in. A plain Date is a day and is never shifted by a viewer's zone; nor are a range's days.
- **Showing a moment** goes through one `dateTimeText` helper (`@liveplanner/items`), the moment's day as `dayLabel`
  draws it with its weekday and the time in the viewer's clock: "Fri 31 Oct, 17:00" on a board card, "Fri 31 Oct
  2026, 17:00" in the card panel. A line under the panel's box names the viewer's zone (`dateTimeZones`). A range goes through `dateRangeText`: "31 Oct to
  2 Nov".

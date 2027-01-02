# Date fields

Status: shipped

## What

Every date and time field (`date`, `datetime-local`, `time`, `month`) in every app fits the box it is
laid out in, on a phone and a tablet as on a desktop. A date field is as wide as the column it sits
in and never wider.

## Why

iOS and iPadOS Safari draw a native date field as a centred pill with an intrinsic minimum width.
That minimum beat the field's own full width, so in a narrow column (a panel on a phone, a
two-column field grid on an iPad) the field ran past the panel's edge and pushed the page sideways.

## The rule

- **Default, everywhere.** The shared theme (`@livedesign/tailwind-config`) gives every date and
  time field no minimum width and a maximum of its container, so a field does nothing to fit.
- **On touch WebKit** (iOS and iPadOS) the native pill is dropped: the field draws with its own
  border, padding and type like any text field, the value sits left-aligned and centred in
  the box's height, whether the height comes from padding or is fixed, and an empty field keeps one line's height. Tapping still opens the system date picker.
- **Desktop browsers** keep their native look and calendar icon.
- In the base layer, so a field's own utilities still win.

## Clearing a date

iOS and iPadOS Safari give a set date field no way to be emptied: a tap opens the system picker, which changes the
date but never removes it, and there are no segments to delete. So every date field a person can change
(`DateInput` in `@liveworkspace/ui`) has a **Clear** button to its right, in words, a gap away from the box, named
for its field to a screen reader ("Clear Due"), with a tap area of at least 44 × 44px on a touch screen.

- **Its place is kept.** With no date the button is hidden but keeps its room, so setting or clearing a date never
  moves the box. A field that can't be changed has no Clear.
- **By keyboard** Clear is the Tab stop after the box; once it clears, focus goes back to the box.
- **A date that can't be empty says why** in a line under the box, and keeps its date, rather than doing nothing.

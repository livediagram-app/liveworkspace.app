# The person page

A person's page is a banner in their own colour, edge to edge, cards on a quiet page, a sidebar of people at the left and a
foot with the views. It has no header bar. The frame is every editor's, never its own: the menu box, the docked sidebar, the
Share and account card, the tab shape and the foot's corner all come from `@liveworkspace/workbench`.

- **Colour:** each person has one of eight colours, gold by default. It draws the banner, main buttons, bars and the
  widgets. Feelings and kinds of record keep their own tints whatever the colour: green good, amber okay, orange tough, blue
  performance, teal meeting, slate comment.
- **The backdrop** (dots, grid, lines or plain) is the page's alone. No dialog or panel has it.
- **Width:** phone under 640px, tablet to 1,099px, desktop to 1,999px, and from 2,000px a wide layout with more columns,
  measured beside the sidebar.
  Past 2,560px the page stops growing and stays centred.
- **Buttons:** a gold button always has dark text.
- **Feelings are never colour alone:** a face has its word beside it or in its label.
- **Tooltips:** a control with no name on screen (an icon button, a person's two initials) shows its name in the shared
  tooltip, one line in every app's look, and never in the browser's own.

## Behind a Dialog

- **Behind every dialog, panel and phone drawer** over a person's page is one solid colour, never the page showing through: the
  page's own colour, tinted by theirs, in light and in dark. It is solid from the first frame to the last, past the edges of the
  screen, and with the keyboard up.
- **The dialog is a step away from it**: lighter, with its own edge and shadow. Text is never set on the colour behind.
- **A dialog's head** is plain: the shared head with its small picture, without the faint grid, dots or lines other apps have there.
- **A catchup's panel** is a fainter tint of the same colour. Every text colour reads at 4.5:1 or better on it, in all eight
  colours, light and dark.
- **On a phone** a form is a sheet nearly the height of the screen. A question (Delete, Leave This Form?) is only as tall as it
  needs to be.
- **New Person** has it too, in the colour being chosen for them, on a computer. On a phone the form is the whole page, so nothing is behind it.

## Something Wrong in a Form

Every form here works the same way: New Person, Details, a catchup, a record, an action, a journey, the scale, a reminder and a
review.

- **Saving is never greyed out for what is missing.** Pressing it says what is.
- **On the field:** each one at fault has a red border and, right under it, a short line with a mark that says what to do ("Add
  their name."). The line takes the place of the field's note until it is put right. Nothing is said at the foot of the form.
- **The first one is gone to.** The form scrolls to it, smoothly, or at once with reduced motion, and the cursor is put in it, clear of every bar
  and of the keyboard. In Details its tab is opened first. A field with suggestions keeps its list shut until it is typed in or
  pressed, so the line can be read.
- **Nothing is said too soon or too long.** No field is marked before the first try, and its mark goes as soon as it is right. It
  comes back only with another try. What was typed always stays.
- **To a screen reader** the field is invalid and the line describes it, so both are read together as the field is reached.
- **What belongs to no field**, such as a save that failed, is said beside the buttons or in a notification. In a catchup or a
  review it is the note with Try Again, which is scrolled to when it was a button that failed.

## The Action Bar on a Phone

The bar is the one in [On a phone](../007-editor/screens.md#on-a-phone): Log Catchup and the others on the Timeline, Complete
Review on an open review. A computer and a tablet have no bar.

- **It starts whole.** At its far left, in a box of its own, is the button that makes it small.
- **Small, it is one button** at the bottom right, just above the tabs, in the person's colour. An icon and a word say what it holds:
  Add on the Timeline, Review on a review. Pressing it brings the whole bar back and does nothing else.
- **The bar draws in to where the button is, and out again from there.** With reduced motion it changes at once.
- **The choice is remembered** in this browser, for every person and both bars. A page that opens small is never first drawn whole.
- **The room it takes at the end of the page stays the same** either way, so nothing moves as it changes and the last card always
  scrolls clear. Small, the page shows beside the button and can be pressed there.
- **Each button is at least 44px** and says to a screen reader whether the bar is open. The focus goes to the one that took its place.
- **Under 375px** Log Catchup drops its icon, so that every word and button fits.

## On a Phone, a Button Shares Its Row

- **A view's heading and its one button are in one row.** The button is a plus and a word there: Review, Journey, Action. Its full
  name is what a screen reader reads. A long name wraps beside it and is never cut.
- **Two controls share a row of their own** under the heading, such as Connect File and New File.
- **An open review** has its title and Delete in one row, then its status, whether it is saved, and Export in the next.
- **Tools and Settings on the foot** take a tap anywhere in 44 by 44px. They look no larger.

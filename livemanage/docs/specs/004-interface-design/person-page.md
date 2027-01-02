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
- **New Person** is over the page it makes, which has to be seen, so it has none of this.

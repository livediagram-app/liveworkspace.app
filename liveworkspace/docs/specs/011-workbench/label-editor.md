# Label editor

Typing a label on the canvas (a shape's label, a text box, a sticky note, a mind node, a page's title) opens one
in-place editor: a `contentEditable` over the element that paints the label's runs, takes typing, Enter, paste and
the formatting shortcuts, and commits on a click away, Escape or the page going. What the editor does for a person is
each product's spec (`<product>/docs/specs/008-canvas/canvas-and-palette.md` "Labels", and "Typing in a long label
stays light" in its `canvas-performance.md`). This page is the part all five editors (livediagram, livedesign,
livedocuments, liveplanner and livehuddle) share: one editor in `@liveworkspace/workbench`, and the small binding each
product keeps.

The five products held near-identical copies of the editor (Work Tracker 1188). A fix had to be made in each copy: the
long-text typing fix of Work Tracker 1081 (PR #1896) reached three of them, and liveplanner's and livehuddle's copies
had fallen behind (no right-to-left lines, no character cap). The copies differed only in their imports, their comments
and a few product bits; one copy now holds the behaviour, and each product hands in its bits.

## What is shared

Everything under `packages/workbench/src/components/label-editor/`:

- **The editor.** The `contentEditable`, its keys (Escape keeps what was typed and leaves; Cmd or Ctrl with B, I and U
  toggle a run; Enter inserts a newline as text; a paste goes in as plain text), the label's character cap, the
  type-to-edit end caret, the focus guards for the toolbar and the context menu riding alongside, and the floating
  toolbar's frame (counter-scaled against the zoom, flipped below the element near the top of the screen, kept on
  screen at every edge, captioned "Selected Text"; see [The toolbar](#the-toolbar)).
- **The session.** The runs it opened with, the auto-fit of a multi-line label on Scale, the live text out to a text
  box that grows with it, and the commit: on blur, on unmount when the text changed, and before the page goes.
- **The runs machine** the label editor and the note editor both stand on: paint, read-back, the selection's
  offsets, the repaint after a format apply, the toolbar's active format and the formatting commands.
- **The label's typography**: the run style, the size tables, the wordmark type, the alignment, and the auto-fit of a
  multi-line label.
- **The hug measurer**, which measures a text box's text with the real DOM so the box hugs its words.
- **The block types** (Paragraph, Heading 1 to 3, Title, Caption) and the list detection.

## What each product keeps

| Product                 | Kept                                                                                                                                                                                                  |
| ----------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| every one               | its `RichTextEditor`, a binding: its label toolbar (its colours, contrast reading and editor context), its telemetry for a format command (`Element / Changed / TextFormat`)                          |
| livediagram             | a mind node's Tab and Enter, which commit and grow the next node, and Escape out of a placement leaving the selection too; the mind node's label measure                                              |
| liveplanner, livehuddle | nothing past the binding: their toolbar reads nothing off the element, so the binding leaves it out                                                                                                   |
| livedocuments           | Text Effects: a run's highlight and gradient painted on its span and measured with it, and the toolbar's effects control                                                                              |
| every one               | its `label-style` and `text-hug-measure` bindings at their old paths (livedocuments' carry the effects), the text box's geometry (`lib/text-hug`), and the note editor around the shared runs machine |

A run's highlight and gradient are read back from the editor in every product, as livedocuments' copy did. Only
livedocuments draws them, so nothing changes in the others.

liveplanner and livehuddle bind it like livedesign: their toolbar and telemetry, nothing more. Their labels gain what
their older copies lacked: right-to-left text read line by line while editing, and the character cap and the
uppercase look when a caller sets them.

## Someone else's change under an open editor

An open editor holds the words it opened with, and somebody else can change the same thing meanwhile. Two rules hold
for every editor that types in place (a label, an arrow's label, a one-line text, a name, a table's cell, an entity's
field, a note):

- **Opened and left as it was, it writes nothing of its own.** Leaving an editor nobody typed in used to save the words
  it opened with, over what somebody else had written since. Typed in, it saves what was typed, as last writer wins
  says for one element.
- **A cell or a field stays the one it was opened on.** A table's cell and an entity's field are known by their place,
  so a row added above one being typed in put the typing in its neighbour, over that neighbour's words. The editor and
  the selected cells now go with their row and column (`followCell` and `followIndex`,
  `packages/workbench/src/lib/open-row.ts`; `packages/workbench/src/hooks/canvas/useOpenTableCell.ts`), with what is typed so far and the caret
  after it. When the row or column itself was deleted, a table's editor closes and says so: "Someone deleted the row or
  column you were typing in, so what you typed there was not kept." An entity's field is added again at the end instead.

## Right-to-left text over several lines

A label reads right to left line by line: each line takes its direction from its own first letter. The browser's
way of saying that, `unicode-bidi: plaintext`, costs the square of a line's length, so the editor already used it
only when the lines could read in different directions (a right-to-left letter and more than one line). In that case
a very long line was still slow to type into.

Now, when the lines could differ, the editor gives each line its own isolated run in that line's direction, and the
text as a whole is isolated in the direction of its first letter, as every other label editor is. That draws the
same as line by line (alignment is the label's own Left, Centre or Right either way), and no line pays the
square-of-length cost. The lines are kept apart as they change: a new line, a joined line, a paste over several lines
or a first right-to-left letter lays the text out again with the caret where it was; typing within a line touches
only that line. While the lines are apart the editor reads in the direction of the line holding the caret, so the
caret at the end of a right-to-left line sits at its left, where the next letter goes.

## The toolbar

The floating toolbar sits centred above the label, or below it when the label is near the top of the screen. Centred
on a label near the left or right edge of a phone, it ran off the screen, and so did its first or last buttons (Work
Tracker 1313). Now it slides back in, sideways or up and down, until it and its "Selected Text" caption sit at least
8 px inside the screen at every edge. The caption moves with the bar, centred on it. The bar stops pointing at the
middle of the label once it slides, but it has no arrow to point with, and it still sits right above or below the
label. A bar wider than the screen keeps its start in view, where it is read from. The slide goes again as soon as the
label moves away from the edge, so a pan or a zoom never leaves it stranded. It is the same clamp every popover and menu
in the editors uses (`clampToViewport`).

**By keyboard** the bar is part of the edit. Tab from the text goes into it and along it; Escape there closes the panel or
menu it has open, else leaves the edit keeping what was typed, as Escape in the text does; and Tab past its last control
leaves the edit too, so nobody is left editing a label from the other side of the page.

**Past a page's edge.** In Pages mode a page clip cuts element views off at the page edges, and the toolbar renders in
its element's view, so by a page's edge (a text near an infographic page's side, a wide slide title on a phone) it was
cut off with the element, its first buttons gone. The toolbar shows whole there: it publishes its box (the bar, its
caption and any menu it holds open, or a panel marked `data-toolbar-popup` such as livedocuments' AI menu, 8 px round)
to `lib/clip-exemptions.ts` in the clip layer's own px, re-measured with every slide and as its own menus open, and
each product's `PageClip` adds those boxes to its clip path (`clipExemptionPath`). The box goes as the edit ends.
Outside Pages mode there is no clip and nothing is published.

## Performance

- A keystroke does work for the change, not the length of the text, in every case, the mixed-direction one now
  included: measured in [the blueprint](blueprints/label-editor.md#measured).
- Keeping the toolbar on screen reads the toolbar's and its caption's rectangles when the editor already reads its
  own for the flip (after a render, a scroll or a resize), so the layout is already worked out and nothing runs per
  frame.
- The shared code is the code each editor already shipped, so no editor's first-load JS grows.

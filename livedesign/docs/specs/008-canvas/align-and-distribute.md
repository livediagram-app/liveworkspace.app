# Align and Distribute

Lining elements up is the core move of every logo lockup and wireframe row. With several elements selected, **Align**
puts them on one edge or centre line of the selection, and **Distribute** spaces them so the gaps between them are
equal. One element on a page aligns to the page. Blueprint: [align-and-distribute](blueprints/align-and-distribute.md).

Every editor has it, built once in `@liveworkspace/workbench`
([liveworkspace's spec](../../../../liveworkspace/docs/specs/011-workbench/align-and-distribute.md)); this page is the
full rule set, with what is livedesign's own: Align to Page, and the locked pages that hold their elements.

## The actions

| Action                      | Moves each member so its…                        | Key |
| --------------------------- | ------------------------------------------------ | --- |
| **Align Left**              | left edge is on the box's left edge              | ⌥A  |
| **Align Centre**            | centre is on the box's vertical centre line      | ⌥H  |
| **Align Right**             | right edge is on the box's right edge            | ⌥D  |
| **Align Top**               | top edge is on the box's top edge                | ⌥W  |
| **Align Middle**            | middle is on the box's horizontal centre line    | ⌥V  |
| **Align Bottom**            | bottom edge is on the box's bottom edge          | ⌥S  |
| **Distribute Horizontally** | gap to the next member across equals every other | ⌥⇧H |
| **Distribute Vertically**   | gap to the next member down equals every other   | ⌥⇧V |

- **Align** is offered with **two or more** elements selected, or with **one** element on a page (below).
- **Distribute** is offered with **three or more**. The members are ordered by their centres along the axis; the
  first and the last stay where they are, and the rest move so every gap between one member's far edge and the next
  one's near edge is the same. Members that overlap get the same (negative) gap, as in other design tools.
- A member already in place does not move. An action that moves nothing changes nothing (no undo step).

## The box it aligns to

- **Several elements**: the box round the whole selection as it is drawn, locked members included. A locked member
  holds still and the rest line up on the box, so a locked element works as the key to align to.
- **One element** (decided for this card, as Figma and Canva do): the **page** under the element's centre: a
  wireframe page's screen, any other page's sheet. Off every page one element offers no Align. Distribute is never
  offered for one.
- **Each member's own box** is the box round it as drawn: a turned element's is the box round its turned corners, so
  a rotated shape lines up by what you see. A free arrow's is the box round its two ends.

## What moves together

What moves is what a drag would move: each member is a **unit**.

- A **frame or lane** carries everything it holds; a selected element inside a selected frame is not a unit of its
  own (it rides with the frame).
- A **host** carries its badges, step numbers and pointer notes; a selected badge on a selected host rides with it.
- An **arrow** with a pinned or attached end follows what it is pinned to; only an arrow with both ends free is a
  unit. Arrows pinned to what moved follow it, and are rebound as after a drag when "Auto-rebind arrows" is on.

## What never moves

A held member keeps its place, and the rest of the action goes ahead without it:

- a **locked** element, anything on a **locked layer**, and anything on a **locked page**;
- an element a **stack** lays out: the stack owns its members' places and hugs them, so moving one would fight it;
  align the stack itself instead;
- a badge, step number or pointer note whose host is not in the selection (it keeps to its host).

For Align a held member still counts towards the selection's box. For Distribute a held member takes no part: it is
neither moved nor spaced round, and the three-member minimum counts only members that may move.

## Where it is

- **The multi-selection bar**: an **Align** button (the align-left mark) opens a menu of the rows: Align Left, Centre
  and Right; a rule; Align Top, Middle and Bottom; with three or more selected a rule and Distribute Horizontally and
  Vertically. Each row shows its key at the right (hidden on touch, where there are no keys).
- **The selection menu** (right-click or the bar's More): an **Align** category, first in the placement band, with
  the same rows.
- **One element's menu**: **Align to Page**, after Rotation, while the element is on a page, unlocked, with the six
  align rows named by their edge alone (Left, Centre, Right, Top, Middle, Bottom).
- **The command palette**: one command per row, by the same names ("Align Centre to Page" for one element).
- **The keys** above, as Figma binds them, and the Keyboard settings list them under **Align & distribute**. Alt
  with the letter is matched on the key's position, so Option's characters on a Mac (å, ˙, ∂) do not get in the way.
  The key runs only when the selection offers the action; otherwise it does what it did before (with one element
  selected off a page, Option+A still types å into its label).

## One step, shared

Each action is **one undo step**, written through the editor's element commit (the same batch path as a nudge or a
tidy), so it reaches collaborators as one change and a locked page's guard applies as to any move. An Editor's only:
a Viewer and a Participant are offered none of it, the command palette offers none of it on a locked tab, and there the commit refuses it as it refuses any edit.

## Telemetry

`Element · Changed` with the action as its type: `AlignLeft`, `AlignCentre`, `AlignRight`, `AlignTop`,
`AlignMiddle`, `AlignBottom`, `DistributeHorizontally`, `DistributeVertically`.

## Non-goals

- Align to a key object picked by a click (lock one instead).
- Tidy Up into a grid, and spacing by a typed gap (Auto Layout and a stack cover those).

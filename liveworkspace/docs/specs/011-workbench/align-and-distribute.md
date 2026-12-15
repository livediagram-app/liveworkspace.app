# Align and Distribute

## What

With several elements selected, **Align** puts them on one edge or centre line of the selection, and **Distribute**
spaces them so the gaps between them are equal. It is in every editor whose canvas has a multi-selection of placed
elements, built once in `@liveworkspace/workbench` on the geometry in `@liveworkspace/element-model/align-distribute`
(owner's standing rule: an editor capability ships in every editor that has what it acts on). Blueprint:
[align-and-distribute](blueprints/align-and-distribute.md).

| App           | What it lines up                                                                                 | Its canvas spec                                                                                 |
| ------------- | ------------------------------------------------------------------------------------------------ | ----------------------------------------------------------------------------------------------- |
| livedesign    | A design's elements; one element also aligns to its page                                         | [align-and-distribute.md](../../../../livedesign/docs/specs/008-canvas/align-and-distribute.md) |
| livediagram   | A diagram's, a drawing's or a workshop board's elements                                          | [canvas-and-palette.md](../../../../livediagram/docs/specs/008-canvas/canvas-and-palette.md)    |
| livedocuments | A slide's, an infographic's or a document canvas's elements; one element also aligns to its page | [canvas-and-palette.md](../../../../livedocuments/docs/specs/008-canvas/canvas-and-palette.md)  |
| liveknowledge | A knowledgebase page canvas's elements                                                           | [canvas-and-palette.md](../../../../liveknowledge/docs/specs/008-canvas/canvas-and-palette.md)  |
| liveplanner   | A diagram tab's elements (Board, Sheet, Dashboard and Form tabs place none free)                 | [canvas-and-palette.md](../../../../liveplanner/docs/specs/008-canvas/canvas-and-palette.md)    |
| livehuddle    | A Space's pieces; a Room carries its Doors, Windows and contents and keeps inside the floor      | [canvas-and-palette.md](../../../../livehuddle/docs/specs/008-canvas/canvas-and-palette.md)     |

livehuddle's pieces are not element-model's elements, and a Space's Rooms carry what is theirs (their Doors and
Windows, what stands on their floor) and keep inside the Room floor they stand on, a move the shared geometry does not
make. So livehuddle binds its own **arrangement** (which members move, what each carries, the floor clamp) to the same
shared hook, menus, keys and palette entries, and the same box, align and distribute moves (Work Tracker 1826; its
canvas spec says how). It also binds the hook's optional **member count**, so "two or more" and "three or more" count
the pieces that move on their own (a selected Door, or what rides with a selected Room, is no member); an editor that
leaves it out counts every selected element.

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

- **Align** is offered with **two or more** elements selected, and in the editors with pages (livedesign,
  livedocuments) with **one** element on a page: **Align to Page**, against the page under the element's centre (a
  wireframe's screen in livedesign; a slide's, an infographic's or an article page's sheet in livedocuments). Off
  every page, or locked, one element offers none. Distribute is never offered for one.
- **Distribute** is offered with **three or more**. The members are ordered by their centres along the axis; the
  first and the last stay where they are, and the rest move so every gap between one member's far edge and the next
  one's near edge is the same.
- A member already in place does not move. An action that moves nothing changes nothing (no undo step).

## The box, the units and what holds still

- **The box** is the one round the whole selection as drawn, held members included: a locked member holds still and
  the rest line up on it. Each member's own box is the box round it as drawn (a turned element's turned corners; a
  free arrow's two ends).
- **Units.** What moves is what a drag would move: a frame or lane carries what it holds, a host its badges, step
  numbers and pointer notes; a selected element inside a selected frame rides with the frame. An arrow with a pinned
  end follows what it is pinned to; arrows pinned to what moved are rebound as after a drag when "Auto-rebind arrows"
  is on.
- **Held** (never moved): a locked element, anything on a locked layer (and a locked page, in livedesign and
  livedocuments), what a stack lays out, and a badge or note whose host is not selected. For Align a held member still counts
  towards the box; for Distribute it takes no part.

## Where it is

The same in every editor in the list:

- **The multi-selection bar**: an **Align** button (the align-left mark), after More and the kind filter, before
  Duplicate, opens the rows: Align Left, Centre and Right; a rule; Align Top, Middle and Bottom; with three or more
  selected a rule and the two Distribute rows. Each row shows its key at the right (hidden on touch).
- **The selection menu** (right-click or the bar's More): an **Align** category, first in the placement band, with
  the same rows.
- **One element's menu** (an editor with pages): **Align to Page**, after Rotation, with the six align rows named by
  their edge alone.
- **The command palette**: one command per row, by the same names ("Align Centre to Page" for one element).
- **The keys** above, matched on the key's position so Option's characters on a Mac (å, ˙, ∂) do not get in the way,
  and only when the selection offers the action (otherwise the key does what it did before). Settings > Keyboard
  lists them under **Align & distribute** (not in liveplanner, whose list holds only the keys its Board, Sheet,
  Dashboard and Form tabs answer).

## One step, shared

Each action is **one undo step**, written through the editor's element commit, so it reaches collaborators as one
change. An Editor's only: a Viewer and a Participant are offered none of it, and a locked tab's commit refuses it as
any edit.

## Telemetry

`Element · Changed` with the action as its type: `AlignLeft`, `AlignCentre`, `AlignRight`, `AlignTop`,
`AlignMiddle`, `AlignBottom`, `DistributeHorizontally`, `DistributeVertically`, in each product's telemetry.

## Non-goals

- Align to a key object picked by a click (lock one instead).
- Tidy Up into a grid, and spacing by a typed gap.

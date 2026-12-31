# Next-item ghosts

## What

Select an item of a diagram you build up piece by piece and the canvas shows, faintly, the likeliest next items:
a **ghost** of each, drawn where it would land. One tap or click on a ghost adds the real thing. A mind map node
shows a child and a sibling, a flowchart step its two likeliest next steps, a layer stack its next layer.

Ghosts are one feature with one definition. Every diagram type that has them shows the same look, the same fade, the
same timing and the same tap; a type says only **where** its next items go, **what shape** they are and **what they
add**. The rules below hold for all of them. What a mind map's ghosts add on top (levels, flows, the centre) is in
[The mind node](../009-elements/mind-node.md) "Ghost child and sibling".

## Why

The next item of a diagram is usually obvious, and so is its place. A ghost says both at once, in place, without a
menu to open or a shortcut to know (Work Tracker 2002, 2159, 2160, 2162).

## Which diagrams have them

One test decides: **is there one obvious next item, with one obvious place?** If not, there is no ghost, and the
diagram keeps the controls it had. Every diagram in the Diagrams category, in its order:

| Diagram           | Selected     | Ghosts                                                         | Where                                                |
| ----------------- | ------------ | -------------------------------------------------------------- | ---------------------------------------------------- |
| Mind map          | A node       | Child, sibling (the centre: child only)                        | Where Tab and Enter put them                         |
| Org chart         | A person     | Report, peer (the top person: report only)                     | Where Tab and Enter put them                         |
| Flowchart         | A step       | Its two likeliest next steps ([below](#the-flowcharts-ghosts)) | The next rank along the flow                         |
| Sequence          | none         | None: a message needs a sender, a receiver and words           | Edit Sequence adds it                                |
| Layer stack       | The stack    | A layer                                                        | Under the bottom layer, a layer's own size           |
| Pyramid           | The pyramid  | A tier                                                         | Under the base, carrying its slope on                |
| Pyramid, inverted | none         | None: its last tier is the point, so nothing fits after it     | The "+" adds it                                      |
| Onion             | The onion    | A ring                                                         | Round the outermost ring                             |
| Funnel            | The funnel   | A stage                                                        | Under its neck                                       |
| Chevrons          | The process  | A stage                                                        | After the last, its notch round the last point       |
| Timeline          | The timeline | A milestone                                                    | One slot past the last, on the side whose turn it is |
| Sankey            | none         | None: a flow needs a source, a target and an amount            | Edit Flows adds it                                   |
| Cycle             | The cycle    | A step                                                         | In the gap between the last step and the first       |
| Hub and spoke     | The hub      | A satellite                                                    | In the gap between the last satellite and the first  |

Outside the category: an **entity** has none (a field or a related entity, on any of four sides), nor has a C4 box or
any plain shape (its next step can go on any side, so it keeps [Next Step](canvas-and-palette.md#next-step)). An
event-storming note keeps its [next-note tabs](../021-event-storming/event-storming.md).

A layer stack, a pyramid, an onion, a funnel, chevrons, a timeline, a cycle and a hub are single elements
([Concept graphics](../009-elements/concept-graphics.md)), so their ghost shows while the graphic is selected. One that
is full (its most rows) or rotated shows none.

### The flowchart's ghosts

A step offers the shapes most likely to follow its type, the likeliest first:

| Selected step                | Ghosts                             |
| ---------------------------- | ---------------------------------- |
| Start                        | Process, Input / Output            |
| Process                      | Decision, Process                  |
| Decision, neither exit used  | Yes: Process, No: Process          |
| Decision, one exit left      | That exit: Process, that exit: End |
| Decision, both exits used    | None                               |
| Input / Output               | Process, Decision                  |
| Document                     | Process, End                       |
| Database                     | Process, Decision                  |
| Preparation                  | Process, Decision                  |
| Connector, nothing before it | Process, Decision                  |
| Connector, something before  | None: the flow jumps away there    |
| End                          | None                               |

**Start or End?** Both are the Start / End shape. It is an End when a connector leads into it, or when its label is
End, Stop, Finish or Done; otherwise it is a Start.

- **Where.** In the next rank along the chart's direction. The first ghost sits exactly where its step would land.
  The second is an alternative to it, so it stands beside it in the same rank: whichever is tapped, the chart then
  lays itself out as after any other growth.
- **Beside what is there.** A step that already leads somewhere has its ghosts beside those steps. A place a step, a
  connector or a label holds is passed over for the next clear one on that rank, near the step.
- **Recognisable by shape.** Each ghost is its real outline: a diamond, a box, a rounded end, a slanted box.
- **A Decision's branches.** A ghost names the exit it takes ("Yes: Process"), and the connector it adds carries that
  label, whichever is tapped first.
- **Add Step gives way.** While its ghosts show, a step has no "+" on the side they grow toward, and the "+" on its
  other sides offers Add Branch and Duplicate. With no ghosts it keeps all three.

### A concept graphic's ghosts

- **It grows to take it.** The graphic grows by exactly the ghost, so every row it had keeps its size and place and the
  new one lands where the ghost was drawn. A funnel re-cuts its slopes, and a cycle and a hub, whose items share a
  ring, close up evenly instead of growing.
- **No room.** When something stands where the graphic would grow, the ghost is a chip on its edge, and the new row
  fits inside the graphic's own box, as Add Layer from the toolbar does.
- **The words.** The new row's words open to type over, on a mouse and on a touch screen alike.
- **The "+" gives way.** Its one "+" offers the same add, so it is gone while the ghost shows.

## Look

- A ghost is a **dashed outline over a faint wash** with a "+" and its name in muted ink, joined by a dashed line
  where the diagram joins its items. It reads as a suggestion at a glance, in light and in dark, each with its own
  colours, and never as a real item.
- Its **name** is left out when it does not fit; a Decision's branch (Yes, No) stays as long as it fits by itself.
- **Hover or keyboard focus** brings it up to the accent colour; pressing dips it.
- **A chip**: where a ghost has no clear place, or would be too small to see, it is a small round dashed button on the
  edge of the selected item, showing a "+" (a flowchart's shows the shape, or the branch when both shapes are the
  same). Where not even a chip is clear, there is no ghost.

## Fade

- A ghost and its connector fade in together, from invisible to their faint look, over **half a second**: opacity
  alone, nothing moves. It never passes its faint look on the way, so it is never mistaken for a real item.
- It takes a tap or a click **from the first frame**, so adding quickly never waits for the fade.
- **Selecting another item** starts the fade again there; the last item's ghosts are gone at once. A zoom, a re-render
  or a collaborator's edit does not restart it.
- With **reduced motion** (the system's or the app's) ghosts appear at once, at their faint look.

## Never in the way

- At most **three** ghosts.
- A ghost never covers a neighbour, and a flowchart's or a concept graphic's never a connector or its label. Ghosts
  never cover each other.
- One exception: a cycle's ghost stands on the arrow from the last step to the first, which the new step splits. Drawn
  whole it is opaque, in the canvas's colour, and hides all of that arrow until the ghost is gone.
- On a touch screen each takes taps over at least **44 by 44** screen pixels, and no two targets overlap.
- A ghost and a "+" never offer the same thing ([Quick add + connect](canvas-and-palette.md#quick-add--connect)).
- The selection toolbar keeps clear of them.

## Adding

One tap or click adds the real item through the path that diagram already grows by (Tab, Enter, the "+"), never a
second one: in matching style, selected, its label ready to type, as **one undo step**. On a mouse a new node or step
takes the first key typed; on a touch screen its label opens with the on-screen keyboard. A label being typed when a
ghost is pressed is kept first.

## Who sees them

Only the person whose selection it is. A ghost is drawn from the selection and is never an element: never saved,
exported, printed, presented or sent to collaborators.

They show to whoever may add the item: an **Editor**, and on mind maps, org charts and flowcharts a **Participant**.
Never to a Viewer, in an embed or while presenting. And never:

- on a locked item, one on a locked or hidden layer, or on a locked tab;
- with nothing or several things selected, during a drag or resize, with the element menu open, in paint mode, or
  with a tool in hand that leaves every element inert (Spotlight, Laser, the Magnifier, Isometric).

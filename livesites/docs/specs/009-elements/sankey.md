# Sankey diagram

A Sankey diagram shows **how much moves where**. Nodes stand in columns, and a band joins two nodes for
every flow between them, **as wide as the amount it carries**. Where a quantity splits, merges, or leaks
away, a reader sees it at a glance: the wide bands are where most of it goes. It is named after Captain
Matthew Sankey, whose 1898 drawing of a steam engine's energy losses made it famous, and it is the
standard picture for energy balances, budgets (income into spending), material and supply flows, website
journeys and conversion funnels, and migration between places.

It is one element in the palette's **Concepts** category: a diagram that lays itself out from a list of
flows, so nobody has to position a band by hand.

## How it draws

- **Columns.** A node's column is its step from a start node (the longest path to it). By default end
  nodes, those with nothing leaving them, all stand in the last column (**Ends Right**), so every
  outcome lines up on the right; **By Step** leaves each at its own step instead.
- **Heights.** One scale for the whole diagram, the largest at which the fullest column fits the box. A
  node is as tall as the larger of what enters and what leaves it; a band is as thick as its amount, and
  never thinner than 1px, so a tiny flow beside a huge one is still visible.
- **Order.** Each column starts stacked in the order its nodes were first written, then six sweeps each
  way draw every node toward the height at which each of its bands would run level, measured from where
  that band actually leaves (or reaches) the node at its other end, weighted by amount and by how many
  columns the band spans; overlaps are pushed apart after each column. Siblings that leave one node pull
  to different heights, so they keep their order and the bands cross as little as the columns allow
  (the starter budget draws with none). A node's bands stack in the order of the
  nodes at their other end. The same flows in the same box always draw the same diagram.
- **Bands** curve at the horizontal middle between their nodes. Coloured by **Blend** (a gradient from
  the source node's colour to the target's; the default), **From** (the source's colour, best for "where
  does each income go"), **To** (the target's, best for "where did each cost come from") or **Grey**
  (one quiet colour, when the nodes carry the meaning). At rest they are translucent so overlaps read.
- **Node colours** take the chart colour ladder ([Data charts](pie-chart.md#chart-palettes)): a node's own
  colour, then the diagram's palette, then the tab theme's ramp, then the built-in one, by first
  appearance. So a new diagram matches the theme, and a node somebody recoloured keeps its colour.
- **Labels** face inward: a node left of the middle labels to its right, the rest to their left, so no
  label runs off the box. Each is the node's name over its **Amount** (`£3,200`), its **Percent** of
  everything entering the diagram, or nothing (**Names Only**). A node too short for two lines puts the
  amount beside the name instead. Labels are in the theme's text colour with a soft halo (white behind
  dark ink, deep slate behind light ink), so they read over the bands.
- **Crowding.** Labels never print through each other. Largest node first, a label that would cover one
  already placed puts its amount on the name's line, then drops the amount, and otherwise is not drawn;
  the node's hover readout still names it. Widths are estimated from the characters, the same on the
  canvas and in an export.
- **Unit.** An optional unit of up to 8 characters. A currency mark (`$ £ € ¥ ₹ …`) is written before
  the amount (`£1,200`); anything else after it (`1,200 kWh`).
- **Amounts** are written with thousands grouped and at most two decimals, the same characters on
  every machine whatever its locale.
- **No flows** draws a quiet dashed outline with "No flows yet" (for an Editor, "Double-click to add
  flows"), never an empty box that looks broken.

## Leftovers

A middle node that sends on less than it receives (a budget of 1,000 spending 800) keeps the rest. By
default the diagram draws it: a **leftover** band from the node to an end node named **Leftover**, as wide
as the difference, so every node's height is accounted for. Leftovers are never stored as flows: they are
worked out as the diagram is drawn, so they follow the amounts as they change.

- **Quiet.** A leftover band, and the Leftover node, are the neutral band grey whatever the band
  colouring, so they read as the remainder, not a destination someone chose. Its hover readout says
  `Budget → Leftover`, `200 not sent on`. If somebody writes a node named `Leftover` themselves, the
  leftovers join it, in its own colour.
- **For the whole diagram.** Sankey → **Leftovers**: **Show** (the default) or **Hide**. While shown,
  **Leftover Name** renames the node they run to (up to 60 characters; blank is `Leftover`).
- **Not for overspending.** A node that sends on more than it receives has no leftover; that is the
  mistake the balance notes point out.
- Leftovers are drawn after the stored flows, so past the 200-flow limit they are the ones set aside.

## Flows that cannot be drawn

A flow is **set aside**, never silently dropped: the diagram draws the rest, and the Flows dialog marks
the row and says why.

| Flow                                     | Why it is set aside                                     | What the row says                              |
| ---------------------------------------- | ------------------------------------------------------- | ---------------------------------------------- |
| A From or To left blank                  | It has nowhere to start or end                          | Needs a From and a To                          |
| From and To the same                     | A node cannot flow into itself                          | Flows into itself                              |
| Amount zero, negative or not a number    | A band cannot be zero or less wide                      | Needs an amount above zero                     |
| It closes a loop (A → B → A)             | Columns run one way; a flow back has no column to go to | Loops back to an earlier node, so it is hidden |
| Past 200 flows, or a node past 120 nodes | Past that a Sankey is unreadable, and layout cost grows | Over the limit                                 |

Of a loop, it is the flow that **closes** it that is set aside (found by walking the flows in order), so
every flow written before it keeps drawing. Names are matched after trimming and collapsing spaces, so
`Budget ` and `Budget` are one node; case is kept, so `budget` is another.

## Who may do what

| Role        | May                                                                    |
| ----------- | ---------------------------------------------------------------------- |
| Editor      | Everything: add one, edit flows, restyle, and read it                  |
| Participant | Read it (hover readouts); no menu, no Flows dialog, double-click inert |
| Viewer      | Read it (hover readouts); no menu, no Flows dialog, double-click inert |

Editing a Sankey reshapes the board, which a Participant never does. The editor gate is
`canEditSankey(can, el)`: an Editor's session (`can.level === 'edit'`) on an unlocked diagram, checked by
the double-click, the menu section and the dialog, not `isReadOnly` alone. The server gate is the ordinary
element write, which a Participant's `applyParticipantOp` refuses for every `sankey*` field, since none is
in its writable lists.

## Model

A `ShapeKind` (`'sankey'`), self-drawing (no centred label; its labels are the node names), with these
fields on `ShapeElement`, each bounded in `validate-shape.ts`:

| Field                                               | Type                                                                 | Default      |
| --------------------------------------------------- | -------------------------------------------------------------------- | ------------ |
| `sankeyFlows`                                       | `{ from: string; to: string; value: number }[]`                      | the budget   |
| `sankeyNodes`                                       | `{ name: string; color?: string; leftover?: false }[]`               | none         |
| `sankeyLinkColor`                                   | `'gradient' \| 'source' \| 'target' \| 'neutral'`                    | `'gradient'` |
| `sankeyAlign`                                       | `'justify' \| 'left'`                                                | `'justify'`  |
| `sankeyValueLabel`                                  | `'value' \| 'percent' \| 'none'`                                     | `'value'`    |
| `sankeyUnit`                                        | string, up to 8 characters                                           | none         |
| `sankeyLeftover`                                    | `'show' \| 'hide'`                                                   | `'show'`     |
| `sankeyLeftoverName`                                | string, up to 60 characters                                          | `Leftover`   |
| `sankeyAnim`, `sankeyAnimSpeed`, `sankeyAnimRepeat` | `'grow' \| 'flow' \| 'cascade' \| 'pulse' \| 'rise'`, speed, boolean | none         |

It also reads the shared `chartPalette` and `textSize`. Flows are stored by node **name**, not by id:
that is how people write them, how SankeyMATIC and every spreadsheet holds them, and how an agent
authors them, and a rename in the dialog renames every flow and the node's colour row with it.

## Everywhere else it appears

- **Export and thumbnails** draw the same diagram from the same layout (gradients included), without
  the hover or the motion.
- **Agents** (MCP and the REST element format) author it with `sankeyFlows` and the options above; the
  text views summarise it as `flows=N`.
- **Telemetry**: `track('Element', 'Added', 'Sankey')` on create; `track('Element', 'Changed', 'SankeyFlows'
| 'SankeyStyle' | 'SankeyAnim')` on edits.
- **Help**: a Sankey Diagram article.

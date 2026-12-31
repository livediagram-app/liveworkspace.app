# Next-item ghosts: blueprint

Derived from [Next-item ghosts](../next-item-ghosts.md). The spec decides; this file only adds engineering detail.

## Files

| File (`apps/editor/`)              | Role                                                                                   |
| ---------------------------------- | -------------------------------------------------------------------------------------- |
| `lib/next-ghosts.ts`               | The slot and ghost types, clearance, `placeGhosts`, sides, extent, who sees them. Pure |
| `lib/ghost-outline.ts`             | An outline path per shape, from the shared shape geometry                              |
| `lib/ghost-slots.ts`               | `ghostSlotsFor`: the one list of diagram types with ghosts, each naming its slot maker |
| `lib/mind-ghosts.ts`               | A mind node's slots (org charts too)                                                   |
| `lib/flowchart-ghosts.ts`          | A step's offers and slots                                                              |
| `lib/concept-ghosts.ts`            | A concept graphic's slot, and the box it grows to                                      |
| `hooks/canvas/useNextGhosts.ts`    | The selection's ghosts: planned once per list and selection, placed per zoom           |
| `lib/ghost-actions.ts`             | What a tap calls: the growth each diagram already has                                  |
| `components/canvas/NextGhosts.tsx` | Draws every ghost: the look, the fade, the pads, the chips                             |
| `app/canvas-motion.css`            | `--animate-ghost-in`, the one fade                                                     |

A new diagram type is one slot maker and one line in `ghost-slots.ts`; the look, fade, placement and tap come with it.

## Data

```ts
type GhostSlot = {
  key: string; // unique within the selection, and the React key
  action: GhostAction; // what a tap adds
  label: string; // its name, drawn and spoken
  short?: string; // what is drawn when the name does not fit (a branch)
  side: QuickConnectDirection; // whose "+" stands down
  rect: Rect; // where it lands
  hit?: Rect; // the part that takes the tap, when not all of it (an onion's ring)
  outline: string; // an SVG path, canvas coordinates
  connector: string; // '' for none
  hides?: { d: string; width: number }; // a line of its own graphic it covers in the canvas colour (a cycle's)
  chipOnly?: true; // no clear place at any zoom
  minPx?: number; // drawn whole only at this many screen px or more
  chips?: (chip: number, gap: number, hit: number) => Rect[]; // its own chip spots, tried first
};
type GhostSlots = { nodeId; node; slots; obstacles; marks; label; mustPlace };
```

`obstacles` are the boxed neighbours (a frame, lane or page the item sits in is left out): a ghost's **hit** box keeps
4 screen px clear of them (D224). `marks` are connector runs and labels: a ghost's **drawn** box keeps clear.

## Behaviour

1. **Shown** (`ghostsShown`): one selected element, unlocked, not on an inert layer, the tab unlocked, no gesture, no
   menu, no paint mode, no inert tool, `!readOnly || participant`, and `ghosts.can(el)`. `CanvasProps.ghosts` is absent
   while presenting.
2. **Slots** (`sharedGhostSlots(elements, id, inert)`): cached in a `WeakMap` on the list, shared by the grips layer and
   the toolbar, planned in a deferred render so the selection paints first. No zoom in it, so no zoom re-plans.
3. **Placement** (`placeGhosts(slots, zoom, hitPx)`): each slot whole when clear of obstacles, marks and the ghosts
   before it; else a chip at the first clear spot: the slot's own spots, then outside the edge, across it, inside its
   corners, beside it. Then a spot clear by sight alone. Then, only with `mustPlace` (a mind map, whose keys have no
   other control on the canvas), the inside corner; otherwise the ghost is dropped.
4. **Flowchart slots**: `planFlowchartStep` once, for the first offer, moved back by the step's own planned move. The
   rest of the search is in one direction: a chart flowing right is transposed, worked as if it flowed down, and
   transposed back. A place is taken when the ghost's box, or its connector, meets a neighbour. The scan jumps past
   each blocker, right then left, no further than `FLOW_GHOST_REACH`. A Decision's connector leaves by the corner
   its ghost lies beyond, else by the face with two bends.
5. **Concept slots**: `conceptGrowth(el)` is the box the graphic grows to and the layout of `n + 1` rows in it, by the
   layouts the face draws with; the ghost is that layout's last row, so it lands where it was drawn by construction.
   A cycle's and a hub's sits mid-gap on the ring, as big as clears both neighbours by 6 px, whole from 28 screen px
   (44 on a touch screen), else a chip just outside the ring. A cycle's carries `hides`: the arc from the last disc to
   the first, 2 px long at each end and 16 px wide, drawn in `--lvd-canvas-paper` under an opaque disc.
6. **Press**: `pointerdown` stops there and blurs a label being typed (it commits); `click` calls `ghosts.add`:
   - mind: `growMindNode(id, kind, { edit })`;
   - flowchart: `growFlowchartStep(id, 'next', type, { exit, edit })`;
   - concept: `appendWebRowTo(id, { grow })`, `grow` true for a whole ghost, after `requestConceptRowEdit(id, n)`.
     `edit` is true for a touch or a pen.
7. **Row words**: `requestConceptRowEdit` (`../packages/workbench/src/lib/concept-row-edit.ts`) leaves a request the `ConceptFace` takes
   once that row is drawn and editable: it focuses the row's line and selects its words. A request not taken in two
   seconds lapses.

8. **Reveal**: what is scrolled into view is the new item and the place its next ghosts take (the rank under a step of a
   chart flowing down, one more row of a graphic), so a diagram grows by tapping alone. A map keeps its own reveal.
9. **Toolbar**: `ghostExtent(bounds, ghosts, zoom)` grows the popover's anchor vertically over each ghost its own width
   (340 screen px) reaches, so below an item on a phone it sits past them.

## Presentation

- Drawn as SVG at 2 px, dashed 6 5: `slate-300` on a `white/50` wash (dark `slate-500` on `slate-800/60`), ink
  `slate-500` (dark `slate-300`) at 14 canvas px, connector `slate-400` at 70%. Faintness is in the colours, not in an
  opacity, so the name keeps 4.5:1. Hover and focus: `brand-400`, `brand-50/70`, `brand-700`.
- The fade is `motion-safe:animate-ghost-in`: `ghost-in 500ms ease-in-out`, `from { opacity: 0 }` with no `to`, so it
  ends at each part's own look. Each part carries it (a wrapper's opacity would drop the chips under the resize grips).
- React keys: the selected id, then the slot's key. A new selection mounts new nodes, so the fade starts; anything else
  keeps them.
- A name is drawn when it fits the ghost's room in canvas px and the ghost is at least 36 px tall and 96 px wide on
  screen (D226).

## Defaults

| Constant                   | Value | Meaning                                                  |
| -------------------------- | ----- | -------------------------------------------------------- |
| `GHOST_CLEARANCE_PX`       | 4     | Screen px a ghost keeps clear (D224)                     |
| `GHOST_CHIP_PX`, `_GAP_PX` | 28, 6 | A chip and its gap from the edge (D225)                  |
| `GHOST_TOUCH_PX`           | 44    | Touch target                                             |
| `GHOST_REACH`              | 1200  | Canvas px round the item searched for neighbours         |
| `FLOW_GHOST_GAP`           | 56    | Between ghosts of a rank, the layout's own `SIBLING_GAP` |
| `FLOW_GHOST_REACH`         | 640   | How far along the rank a place is looked for             |
| `MAX_GHOSTS`               | 3     | Most ghosts for one selection                            |

## Edge cases

| Case                                       | Result                                                    |
| ------------------------------------------ | --------------------------------------------------------- |
| A Decision's exits renamed (Approved)      | A named exit is a used one; the label rule gives the next |
| No tapped before Yes                       | The connector says No; Yes is what is left                |
| A step selected while its chart is dragged | None until the drag ends                                  |
| A collaborator takes the slot              | The ghost moves or becomes a chip; no fade                |
| A graphic with a neighbour just under it   | A chip; the row fits inside                               |
| A full graphic, a rotated one              | None                                                      |
| The list changes between plan and tap      | The growth plans again in its commit                      |

## Performance

Worked out once per list and selection. `next-ghosts.perf.test.ts` guards the plan and the placement on a board of
3,000 elements, by CPU time; `mind-ghosts.perf.test.ts` a 300-node map.

## Tests

`next-ghosts.test.ts` (placement, sides, extent, who), `mind-ghosts.test.ts`, `flowchart-ghosts.test.ts` (each type),
`concept-ghosts.test.ts` (each kind, landing), `NextGhosts.test.tsx` (press, names, pads, fade and its keys),
`useNextGhosts.test.tsx` (roles, locks, tools), `ghost-actions.test.ts` (one commit per add).

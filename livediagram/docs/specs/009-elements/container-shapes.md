# Container shapes

Any closed shape can act as a **container**, so a folder can hold the files drawn inside it and a rectangle can be a box
that carries what sits on it. Frame, Lane, Boundary and Stack are always containers; every other closed shape is one
only when its **Container** switch is on.

## Which shapes

- **Closed shapes take the switch**: the basic geometry (square, circle, stadium, diamond, parallelogram, hexagon,
  document, cylinder, cloud, triangle, trapezoid, star, speech bubble), the device frames (browser, monitor, laptop,
  phone, tablet, foldable, smartwatch) and an Icons glyph in Shape mode ([Iconography](../004-interface-design/iconography.md#acts-as-a-shape)).
- **Not the rest**: an icon in Icon mode, a sticker, text, a sticky note, a mind node (its parent is its link, not its
  box), the self-drawing shapes (charts, meters, concept graphics, the web components and the Collaborate elements)
  and every non-shape element. A stored `container` on one of them is ignored.
- **Frame, Lane, Boundary and Stack** are containers always. Their menus have no Container switch.

## Choosing it

The element menu's **Acts As** category ([Canvas and palette](../008-canvas/canvas-and-palette.md), the placement
band) holds a **Container** switch, "Holds what sits inside", under the **Shape** switch an Icons glyph has. A
rectangle's Acts As holds Container alone; a folder icon in Shape mode holds Shape then Container; a folder in Icon
mode holds Shape alone, since an icon is not a closed shape. Acts As has a glyph of its own (a box), so it never repeats
the Shape category's square.

- One flip turns one shape, or every closed shape of a multi-selection, on or off as **one undoable step**; the switch
  reads the first shape that takes it, and the selection ends all on or all off.
- **Off by default.** A shape saved before the switch existed, and every new shape, holds nothing, so no existing
  board changes what moves together.
- **Share roles**: an Editor flips it. A Participant and a Viewer never see Acts As, as with every formatting category
  ([Share roles](../013-workspace/share-roles.md)).

## What a container shape does

A container shape is a container by the same rule as a Frame, one predicate (`isContainer`), never a second copy:

- **It holds** every element whose centre is inside its box, edges inclusive, when it is the smallest container
  (of strictly greater area) holding that centre, on a tie of area, the latest such container before it in the elements (else the earliest), so a duplicated or pasted container over its original holds its own copies. Shapes nest with Frame, Lane,
  Boundary, Stack and each other in any order: the smallest holder wins, whatever its kind.
- **Moving and nudging** it carry what it holds, nested containers with their contents and loose arrows whose free
  ends lie inside, as a Frame's drag does. Resizing it leaves its contents in place.
- **Copying, cutting, duplicating and deleting** it take what it holds too, so a duplicated folder comes with its
  files and a deleted one takes them. Every container does the same (owner, 2026-12-18): a Frame, Lane, Boundary or
  Stack copied, duplicated or deleted takes its contents too, nested containers with theirs, each element once. One
  step, so one Undo puts all of it back.
- **Copies hold their own.** A duplicate or paste lands 24 px off its original, the same size, so its contents'
  centres sit inside both. A copied container is put before its copied contents, and an equal-size tie goes to the
  latest container before the element, so the copy holds the copies and the original keeps its own: dragging or
  deleting either takes only what is its own. This holds for every container kind and for nested ones.
- **Locks hold as with a Frame**: a locked element, or one on a locked layer, stays where it is when its
  container moves and survives when its container is deleted.
- **It paints behind what it holds.** Every container paints before the other elements, and among containers the
  larger paints first, so a filled shape is never a lid over its contents and a small filled container inside a big
  one stays visible. The canvas and every export share this order.
- **Agents read and write it as any field**: the outline, `move`, `wrap` and the lint read the same holders, and an
  agent sets it with `container=true` (`set` on the MCP and the CLI).

## How it looks

Design 1A, Quiet Outline:

- **At rest nothing changes.** A container shape looks exactly as drawn.
- **Selected**, it rings each element it holds directly with a faint dashed outline, so you can see what will travel
  before you drag. The rings hide while anything moves.
- **Dropping in**: while an element is dragged and its centre is inside a container shape (one that is not itself
  moving), that shape's outline turns brand blue with a soft halo; let go and the element joins it. The halo follows
  the shape's own outline (a folder's tab, a circle's curve). Frames, lanes, boundaries and stacks light the same way,
  by the same path, from the canvas and from the palette ([Drag preview](../008-canvas/drag-preview.md) "Dropping into
  a container").
- Light and dark canvases use the selection's own colour (in livediagram the brand blue on light paper, blue-500 on
  dark; livedesign and livedocuments their own selection colour), and reduced motion changes nothing: the ring and the halo appear and go without a transition.

## In the other editors

The rule is shared (`@liveworkspace/element-model`), so livedesign and livedocuments, which carry containment for their
frames and stacks, take the same Container switch on their closed shapes in their menus' Acts As category, with the
same carry and paint order (their canvas-and-palette specs, "A closed shape can hold things too"). The held rings and
the drop halo are shared too (`@liveworkspace/workbench`, Work Tracker 1967): a selected container shape rings what it
holds, and a drag from the canvas or the palette lights the container it would drop into, by the same path and the
same rule ([Drag preview](../008-canvas/drag-preview.md) "Dropping into a container", and each editor's own
drag-preview spec). Each editor lights it in its own selection colour. liveknowledge has no containment and no switch.

## Peers and exports

The field rides every element op, so peers agree on what a shape holds. A peer on an older client ignores the field
and treats the shape as before until it updates. Exports draw the shape as it is drawn; containment changes only the
paint order, which exports share.

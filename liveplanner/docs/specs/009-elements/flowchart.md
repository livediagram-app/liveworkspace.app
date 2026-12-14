# The flowchart

**Plan has no flowchart.** A flowchart (steps grown with Tab and Enter, typed in the ISO 5807 set and laid out again
after every change, with Lanes for swimlanes) is a diagramming element of the other liveworkspace apps; a Plan tab is
a Board, Sheet, Dashboard or Form, and none of them places, edits or draws one.

It is one of the [diagram kinds Plan has no](retired-kinds.md), though not a kind of its own: a flowchart is ordinary
shapes tagged with `flowchartId`, `flowDirection` and `flowLaneId`. No shape carries those fields, nothing grows or
lays out a chart, and an agent cannot write one.

On load (`dropRetiredKinds`) a stored step keeps its place and look as the plain shape it is drawn as, the flowchart's
fields taken off; its lanes are dropped, an arrow pinned to one freed where it was drawn.

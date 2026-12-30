> **Not in livesites's editor.** A site holds no canvas elements, so the editor neither draws nor edits this. It stays as the rule the stored element, the api, the agents' element tools and the exports keep. See [Not in livesites](../002-project-scope/not-in-livesites.md).

# Bending arrows and the double-press rule

Status: shipped

An arrow bends where you grab it. Pressing on the line and dragging reshapes the arrow at that
point, so there is no separate "+" target to find, and nothing sits in the middle of the line to be
hit by accident. A quick double-click anywhere on an arrow always edits its label, however fast it
is made.

## Stored bends

An arrow keeps its bends as deltas: `curveOffset` (a curved arrow's one bow), `elbowOffset` (an
angled arrow's moved elbow), each a finite `dx` and `dy`, and `curvePoints`, a list of at most
`MAX_CURVE_POINTS` (5,000, a path's node limit) such deltas. A write whose bends are not that shape
is refused by validation; one that arrives malformed anyway (stored before, a peer's op, a file) has
that field dropped on the way in, and the arrow draws with its default bend.

## Angled legs stay square

An angled arrow's bend points are stored as deltas from its chord midpoint, so moving an end
(snapping it onto an anchor, the fan, the box it is pinned to moving) shifts every corner by half
that move. The leg into a box then slanted and its head pointed in at an angle. So wherever an
angled arrow's corners are worked out (`angledCornerPoints`: the drawn path, its handles, the
export, hit-testing), the corner next to each **pinned** end is lined up with that end on the leg's
axis: an end on a top or bottom edge leaves vertically, one on a side horizontally. Only that one
coordinate moves, so the next segment keeps its direction. A free end's leg is drawn as stored.

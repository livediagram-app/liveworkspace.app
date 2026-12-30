> **Not in livesites's editor.** A site holds no canvas elements, so the editor neither draws nor edits this. It stays as the rule the stored element, the api, the agents' element tools and the exports keep. See [Not in livesites](../002-project-scope/not-in-livesites.md).

# Arrow-to-arrow connections

An arrow's endpoint can connect to a point **along another arrow's line**, not
just to a shape anchor. A branch arrow attaches to a trunk arrow at a chosen
point, and stays attached as the trunk moves.

## Model

`Endpoint` gains a third kind alongside `free` and `pinned`
(`@livesites/design`, declared in `../packages/design-model/src/arrow-types.ts`):

```ts
| { kind: 'on-arrow'; arrowId: ElementId; t: number }
```

- `endpointPosition` resolves it via the target arrow's centreline
  (`arrowLabelAnchor` at `{ t, offset: 0 }`), recursing through the target's own
  endpoints at every depth (a chain of six or more Shift-forks resolves, never at the
  canvas origin). Each arrow's ends resolve once per board (memoised against the
  element list), so a render or settle stays linear however deep the chains run; an
  end that loops back to an arrow still being resolved lands at the origin.
- `arrowSnapPoints(arrow, elements)` and `snapToArrowPoint(cursor, elements,
threshold, excludeId)` (`geometry-snapping.ts`) compute the dots + the nearest
  connection; `snapToArrowPoint` skips the dragged arrow and every arrow hanging off
  it, directly or through other arrows (no loop, which no end could resolve).
- Cascade rules mirror pinned: duplicating remaps the connection to the copied
  target when present (`factories.ts`); deleting a target arrow cascade-deletes
  the arrows attached to it, and those hung off THEM in turn, so deleting a box
  takes its connector and any arrow hung off that connector (`withAttachedArrows`,
  shared by Delete, the eraser, Combine and layer deletion).
- A duplicate of an arrow alone keeps its ends' places. Pinned to the same anchors, the two are drawn side by side (the
  fan); with both ends riding other arrows, the copy's slide a tenth along their lines so it never lies over the original.

## Out of scope (for now)

- Re-pinning a connection's `t` automatically when the target arrow is reshaped
  by adding/removing bends (it stays at the same parametric `t`, which is the
  intended "rides along the line" behaviour).
- Remapping an `on-arrow` connection onto the copy in the boxed-only
  duplicate-selection path (it stays attached to the original line).

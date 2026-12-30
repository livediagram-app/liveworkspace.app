> **Not in livesites's editor.** A site has no elements to drag. The room still relays the preview (`apps/api`), and this editor ignores it. See [Not in livesites](../002-project-scope/not-in-livesites.md).

# Drag preview

While someone moves, resizes or reshapes elements, the canvas shows the elements where the pointer
puts them without changing the site. The site changes once, when the gesture ends. Everyone
else in the room sees the movement live, as a preview, and the real change when it lands. This keeps
a drag's cost to what it moves, whatever the size of the board
([Canvas performance](canvas-performance.md)).

## Live movement for collaborators

- **The dragger's preview goes to the room as presence**: ephemeral, unordered, never logged or
  replayed, like a cursor. At most one message every 33 ms (the cursor's rate), carrying the tab,
  and for each previewed element only what the gesture changes (position and size for a box; the
  changed geometry for an arrow). A dragger who holds still repeats the latest message once a
  second, so a held gesture never expires on a collaborator's screen (it would after 2 s without a
  message). A last message says the preview has ended, and whether the gesture landed or was
  cancelled.
- **A collaborator draws a peer's preview the same way** the dragger draws their own: those elements
  from the preview, the rest of each element as the collaborator has it, nothing written. A
  cancelled gesture's preview ends on its end message; a landed one is kept until the peer's real
  change arrives (which follows the release by the autosave's wait), so the elements never jump back
  to where they started. Either way it also ends when the peer leaves, or after 2 s without a
  message. In every case the
  canvas falls back to the site.
- **Only an editor's preview is drawn.** The room relays a preview only from an editor, and a
  collaborator draws one only from an editor: other presence travels from any role, and a preview
  must never let a viewer make others' elements appear to move.
- **Two people dragging the same element** each see their own preview. Whoever releases last wins,
  as two edits to one element do today ([Realtime conflict
  resolution](../012-collaboration/realtime-conflict-resolution.md)).
- **A real change arriving mid-gesture** for an element being dragged updates the site beneath
  the preview; the release then writes the dragged result over it, as today.

## What does not change

- Snapping, alignment guides, the Shift constraints,
  Shift-duplicate and the aspect lock behave as they do; they work from the preview instead of a
  written site.
- Keyboard nudges are not gestures: each writes the site at once, as today.

## Observability

- `[drag-preview] peer ignored` (debug) for a preview dropped because its sender may only view.
- `[drag-preview] peer expired` (debug) for a peer preview that went silent.

## Non-goals

- Smoothing or interpolating a peer's movement between messages.

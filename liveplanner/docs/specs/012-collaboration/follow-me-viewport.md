# Follow-me viewport

Status: specified, owner's direction 2026-12-09 (branch `feat/collab-smoother`); not built yet. The room's half (the
`follow` op kept on the session, `followers` sent to the person followed) is built; the editor's half is not.

Pin your view to somebody else's: their tab, their pan and zoom, until you take the view back. The same behaviour as
livediagram's ([livediagram follow-me-viewport.md](../../../../livediagram/docs/specs/012-collaboration/follow-me-viewport.md)),
which this page follows except where a plan differs; the shared parts live in `@liveworkspace/workbench`
(`hooks/collab/useFollowMe`, the `followingId` and `followerCount` of the tab presence stack) and
`@liveworkspace/index-app/room/sessions/presence` (`noteFollow`, `sendFollowers`).

## Why

"Look at this card" is said in every planning meeting, and a plan answers it worse than a canvas: one person is on the
board, another on the sheet, a third scrolled to the bottom of a lane. Following moves the audience to the speaker.

## Wire

- **`viewport`** RoomOp, `{ kind: 'viewport', tabId, pan, zoom, size? }`, checked by `parseViewport`
  (`@liveworkspace/api-schema/viewport`) where the room relays it and where a screen applies it. Ephemeral presence as
  `cursor`: on change only, throttled to about 10 Hz, never logged or replayed, kept out of the editor's render in a
  store. On a board or sheet tab (the board or sheet fills the tab) `pan` is the board's or sheet's scroll and `zoom`
  its zoom, so a follower sees the same lanes or cells.
- **`follow`**, `{ kind: 'follow', target }`: who the sender now follows, or null. Presence from any role, never
  relayed; the room keeps it on the session.
- **`followers`**, `{ kind: 'followers', ids }`: sent by the room to the person followed, on their socket alone, each
  time the list changes and when a follower's socket closes. Already in `RoomServerMessage`.
- No D1 migration and no new infrastructure: the follow is held on the socket's attachment.

## Starting and stopping

- **Start** from the Collaborators panel: an avatar in the tab presence stack opens it; **Follow** on that person's
  row.
- The person followed publishes their view again whenever their followers change, so a new follower lands at once.
- While following, a pill reads **"Following Alex"** with **Stop**; the follower's own avatar in the stack is ringed
  (`followingId`).
- **Any gesture of your own breaks it** at once and silently: a scroll of the board or sheet, a pan or zoom of a
  canvas, Fit, the arrow keys.
- Following follows their **tab**, through `tab-focus`, as in livediagram.
- It ends when the person followed leaves, with one line saying so.

## Rules

- Anyone may follow and be followed, a Viewer and a Participant included: it changes nothing.
- No consent: being in the plan is the consent. The person followed sees the count on their own avatar
  (`followerCount`), and its hover card names it ("2 Following You").
- Following someone who follows you is refused with a line saying why. Following someone who follows a third person
  gives the third person's view.
- Zoom is mirrored, not fitted; the centre is kept for a follower on a screen of another size (`followedPan`).
- Reduced motion: the view jumps rather than glides.

## Testing

- The room: `follow` is kept and never relayed, the person followed hears `followers`, a closed follower's socket
  drops them (shared tests in `@liveworkspace/index-app` and `@liveworkspace/api-kit/room-follows`, plus the plan
  room's own frame test).
- The editor: `useFollowMe`'s tests in workbench; liveplanner adds one for a board's scroll followed and broken by
  the follower's own scroll.

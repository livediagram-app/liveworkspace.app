# Bring Focus

Status: built, owner's direction 2026-12-09 (branch `feat/collab-smoother`): the press on a board card's menu, the
invitation and its landing (`hooks/collab/usePlanBringFocus.ts`, `lib/plan-focus.ts`). Spotlight is not built (see
[Spotlight](#spotlight)).

Press **Bring Everyone Here** and everyone else in the plan is offered a jump to it, on your tab, at their own zoom.
The same behaviour as livediagram's
([livediagram bring-focus.md](../../../../livediagram/docs/specs/012-collaboration/bring-focus.md)), which this page
follows except where a plan differs. The shared parts are the workbench's: the invitation's rules
(`hooks/collab/useFocusInvite`), the dialog (`components/dialogs/FocusInviteDialog`) and the rule for "already
looking at it" (`lib/focus-audience`, moved there from livediagram so both use one copy).

## The invitation, not the yank

- Everyone else sees the workbench's dialog: "{name} wants you to look at something", **Not now** / **Take me
  there**. Nobody's view moves without their say.
- One invitation at a time; a second replaces the first. It expires after 60 seconds.
- Take me there is a one-off: it lands you there and your view is yours again.
- Nobody already looking at it is asked: the card's middle (or the presser's point) within a tenth of the view of
  its middle, on that tab, at any zoom.

## Where it takes you

- To the presser's tab, then the card the presser chose **where it stands on your screen** (your columns collapsed
  or not, a narrower window), scrolled into the middle of your view at your own zoom. A card your board does not show
  (filtered out, on a collapsed column) is no place: the presser's point in the board's content is centred instead.
- A tab or a board still being drawn is waited for, up to about two seconds.
- On a tab nothing covers (a general tab), the canvas point is centred, as in livediagram.

## Wire

- **`focus-here`**, `{ kind: 'focus-here', tabId, at, zoom, target? }`: a presence op, relayed like a `cursor`, never
  logged or replayed. `at` is in the space a `viewport`'s pan is in (the board's content in layout px, or the
  canvas); `target` names the card (`card:<id>`), so a receiver finds it on its own screen. `zoom` rides for the
  wire's sake; a receiver keeps its own. Checked by `parseFocusHere` (`@liveplanner/api-schema`) where the room relays
  it and where a screen offers it. The receiver names the sender from the presence it holds. No D1 migration, no new
  infrastructure.

## Rules

- An Editor can press it; a Participant or a Viewer cannot, and the room drops a `focus-here` from anyone below
  Editor. Every role is asked.
- The presser is told what the press did: "Asked 3 people to come and look" (those not already looking at it), or
  "Everyone else is already looking at it", or "Nobody else is on this plan right now".
- You never invite yourself: your own view does not move.
- Reduced motion: the jump is a cut, not a glide (every landing is).

## The element

- A plan's tabs are boards and pages rather than a canvas of elements, so Bring Focus is not a palette element here:
  a board card's right-click menu offers **Bring Everyone Here**, after Open, to an Editor in a live room (a shared or
  team plan).

## Spotlight

Not built. livediagram's Spotlight
([livediagram spotlight-panel.md](../../../../livediagram/docs/specs/008-canvas/spotlight-panel.md)) is a canvas tool,
a shroud round the pointer for the person using it alone (nothing on the wire), with its own panel. A plan's tools are
Hand and Select, and its Board, Sheet, Dashboard and Form tabs are pages over the canvas, where a canvas tool has
nothing to light. It waits for its own spec: a Spotlight over a page, and where its switch lives.

## Testing

- The room: an Editor's invitation relays, a Participant's, a Viewer's and a malformed one do not
  (`room-op-gate.test.ts`).
- The invitation's rules (one at a time, expiry, taking it) are `useFocusInvite`'s tests; "already there" and the
  presser's outcome are `packages/workbench/src/lib/focus-audience.test.ts`.
- The plan's places (`lib/plan-focus.test.ts`): a card's middle in the board's content, a zoomed Sheet read back in
  its layout px, the pan that centres a point (which then counts as already there), a card found on this screen, and
  the presser's three messages.

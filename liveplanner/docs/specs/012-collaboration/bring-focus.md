# Bring Focus

Status: specified, owner's direction 2026-12-09 (branch `feat/collab-smoother`); not built yet.

Press a **Bring Focus** element and everyone else in the plan is offered a jump to it, on your tab, at their own
zoom. The same behaviour and the same element as livediagram's
([livediagram bring-focus.md](../../../../livediagram/docs/specs/012-collaboration/bring-focus.md)), which this page
follows except where a plan differs. **Spotlight**, livediagram's tool that dims all but a circle round the pointer
for the room, comes with it, under the same rules as livediagram's
([livediagram spotlight-panel.md](../../../../livediagram/docs/specs/008-canvas/spotlight-panel.md)).

## The invitation, not the yank

- Everyone else sees a quiet card: "{name} is bringing everyone to this. **Take me there** / Not now". Nobody's view
  moves without their say.
- One invitation at a time; a second replaces the first. It expires after 60 seconds.
- Take me there is a one-off: it lands you there and your view is yours again.
- Nobody already looking at it is asked (their last `viewport` and `size` say so).

## Where it takes you

- To the presser's tab, centred on the element, at your own zoom. On a board or sheet tab, to the card or cell the
  presser chose, scrolled into the middle of your view.

## Wire

- **`focus-here`**, `{ kind: 'focus-here', tabId, at, zoom }`: relayed to the room like a `cursor`, never logged.
  The receiver names the sender from the presence it holds. No D1 migration, no new infrastructure.
- **Spotlight** travels as livediagram's does, as presence.

## Rules

- An Editor can press it; a Participant or a Viewer cannot.
- The presser is told what the press did ("3 asked to come and look").
- You never invite yourself.
- Reduced motion: the jump is a cut, not a glide.

## The element

- In the palette's **Behaviours > Navigate** group, as in livediagram; on a board, a card's menu offers **Bring
  everyone here** in its place.

## Testing

- The invitation's rules (one at a time, expiry, already there) and the element's press, as livediagram's tests.

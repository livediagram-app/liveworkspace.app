# Peer activity

Status: being built (branch `feat/collab-smoother`, owner's direction 2026-12-09). Platform behaviour for every editor:
livediagram, liveplanner, livedocuments, livehuddle, liveknowledge, livedesign and livesites. Built on the canvas in every editor,
and off it on liveplanner's board cards and sheet cells and on the article paragraphs of livedocuments and
liveknowledge.

What a person sees of the others in an item while they work: what a peer just changed, where their cursor is going,
and who has just arrived or left. Each product's `docs/specs/012-collaboration/README.md` points here; the presence
code it describes lives once, in `@liveworkspace/workbench`, and each editor binds its own avatar and roster to it.

The rule over all of it: other people's activity is a quiet accent, never an interruption. Nothing here raises a toast,
plays a sound (livehuddle keeps its own join and leave chimes, `livehuddle/docs/specs/012-collaboration`), scales an
element or loops.

## A peer's edit shows where it lands

When another person's change reaches this screen, what it changed says so for a moment, in that person's colour.

- **Whose changes**: a person's, sent over the room (an element added, changed or removed on a tab), and an agent's
  (an MCP server or any API token), relayed as a changeset ([agent-changesets.md](../024-agents/agent-changesets.md)
  "In the editor"). An agent's edit looks exactly like a person's: each element by its kind, as below, with the
  agent's name on the tag, as its presence row names it ("Webber's Agent", agent-presence.md "Presence"), and the
  token owner's colour, which is the agent's, read from the changeset's element ops (or, when the relay was
  too large to carry them, each element it touched, as changed). A change seen landing (on the tab in view, the page visible) gets the
  highlight alone; one nobody saw land (another tab, the page hidden, a catch-up) also raises the agent's toast with
  Show and Undo (agent-changesets.md "In the editor"). There is no second outline. Our own changes, echoed back by the room, show nothing; an agent's change made through our own
  token does show, since we did not make it on this screen. A vote, a poll answer, a tab's name or background, and a whole tab replaced in one go show
  nothing either: they have their own signs, or no single place to point at.
- **One name per person**: a person is named once, by what follows them: their live cursor's pill on the canvas, and
  in an article's writing their caret's tag. The marks a change leaves (a ring, a wash, a margin bar, a ghost, a held
  paragraph's outline) are in their colour and carry no name of their own. A reveal's name tag shows only where
  nothing else names its author on this screen: an agent's change (an agent has no cursor), or a person whose cursor
  is not drawn here (they work by keyboard or touch, their pointer is off the canvas, or this screen hides
  participant cursors). The off-screen chip keeps their initials, since the change it points to is out of view.
- **Added**: the element fades in (opacity only, never a scale), with a 1.5 px ring in the author's colour at no more
  than half opacity, and a small name tag at its top-left corner when nothing else names them ("One name per
  person").
- **Changed**: one pulse of the same ring, no name tag.
- **Removed**: a faint ghost of where it was (a dashed outline of its old bounds) fades out.
- **Timing**: one cycle of at most 1.5 s, easing out. Nothing repeats. This is the cap for every accent on this page:
  one ease-out cycle of 1.5 s or less, a ring of 1 to 2 px under half opacity, never a scale.
- **A burst is one reveal**: a person typing or nudging sends many changes a second. Their changes on one tab extend
  the reveal they already have rather than starting a new one; an element already pulsing is not pulsed again until
  its cycle has run, so steady typing gives at most one pulse each 1.5 s.
- **A drag is already shown**: an element a peer is dragging is drawn live by their drag preview
  (each product's `docs/specs/008-canvas/drag-preview.md`), so the change that lands the drag pulses nothing.
- **Off screen**: a change outside the view puts a small chip with the author's initials on the edge of the canvas,
  on the side towards the change, fading with the reveal. Pressing it pans there. It is a button named "Show
  {name}'s change".
- **Off the canvas**: the same one pulse, from the same store and the same setting.
  - liveplanner's **board cards** take the ring round their edge, on every board that shows the card. A card is
    written through the api, which relays the write naming its writer (`by` on the `items` op: their name and
    colour). An agent's write names the person whose token it used, and says it was an agent's (`agent`), so it marks
    even on that person's own screen, named as the agent ("Webber's Agent"). A write that names nobody (an import, a form) and our own write, echoed back
    under our own name, mark nothing. A card removed has nothing left to mark.
  - liveplanner's **sheet cells** take a wash of the author's colour with a 1.5 px inner edge, on each cell the write
    touched that is in view, from the `sheets` op's `by` the same way.
  - livedocuments' and liveknowledge's **article paragraphs** take a plain 2 px bar in the author's colour in the
    margin beside the paragraph, with no name beside it (their caret's tag names them; a held paragraph has no chip of
    its own, article-pages.md "Holding a paragraph"), from the `article` op's block puts (a table cell's change marks its table). An agent's
    article write, relayed by the api, names its author on each `article` op (`by`), so its paragraphs take the
    same bar, named as the agent. A paragraph removed has none.
- **Reduced motion** (the device's setting or the editor's Reduce Motion): no fade. A static ring (or bar, or ghost)
  shows for the cycle and goes.
- **The setting**: Settings > Collaborate > **Highlight Others' Changes**, on by default. Off, none of the above is
  drawn, an agent's edits included (an unseen change's toast still shows, under "Show notifications"). One shared key
  (`highlightPeerChanges`), the same in every app, so liveworkspace.app shows it under Common. Flipping it reports
  `UI` `Toggled` `HighlightPeerChangesOn` or `HighlightPeerChangesOff`.
- **Cost**: the reveals live in a small store outside React; only the overlay subscribes to it. Many changes in one
  frame make one update. Nothing else on the page renders for a reveal.
- **Assistive technology**: the rings are decoration (hidden from it); the change itself is already announced where
  the editor announces a peer's change. The off-screen chip is a real button.

## Cursors glide and rest

- A remote cursor moves smoothly between the positions the room sends (they arrive up to 30 times a second): each
  new position is reached over about 90 ms, by transform alone, so a peer's hand reads as a hand and not a series of
  jumps.
- A cursor that has not moved for 10 s fades to low opacity, so a peer who walked away is not a fixed marker over the
  work. It comes back at once when they move.
- Reduced motion: the cursor snaps to each position, as before; it still rests after 10 s.
- Cursors still step aside for this screen's pointer and still hide with Hide Participant Cursors
  (each product's `docs/specs/012-collaboration/collaborator-enhancements.md`).

## Arriving and leaving

- When someone joins, their avatar in the tab's presence stack gives one quiet pulse: a ring of 1 to 2 px in their
  colour at under half opacity, one ease-out cycle under 1.5 s, with no scale. No toast.
- When someone leaves, their avatar fades and slides out of the stack rather than vanishing.
- Everyone already here when this screen joins is not pulsed: only an arrival after we are in the room.
- livehuddle keeps its join and leave chimes as well.

## One presence code

The tab presence stack, the Collaborators roster's grouping and badges, follow-me, the presence coalescer, a peer's
drag preview's bookkeeping and the reveal overlay are one copy each in `@liveworkspace/workbench`. Each editor binds
its own participant avatar and anything its product alone has (livehuddle's walking avatars and their coalescing,
liveknowledge's Participant role that may drag). Where the copies had drifted, the more correct behaviour was kept:

- a person on both panes of a split counts once in the roster's "N people across M tabs";
- two people who press Follow on each other at once end the follow with the refusal's line;
- a followed presenter's centre lands in the middle of a follower's canvas of another size;
- the presence stack's avatars are 24 px touch targets on a touch screen;
- a very large drag's shared offset (`ride`) is read in every editor that sends one.

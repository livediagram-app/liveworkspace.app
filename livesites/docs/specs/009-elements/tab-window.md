# The tab window (retired)

**Retired 2026-11-10.** A **Tab Window** (`shape: 'tab-window'`, the tab it showed in `windowTabId`) was an element
showing another tab of the same site, live, fitted inside a rounded frame. It no longer earned its place (livediagram,
livehuddle and livedocuments had already retired it), and nothing in livesites makes one any more:

- no agent way to add one: no agent draws elements ([No drawn
  elements](../024-agents/site-for-agents.md#no-drawn-elements)). The API's element schema still names the kind, since a
  stored one is valid;
- no help article (`pages/tab-windows` is gone and redirects to Pages, [One help centre](../../../../liveworkspace/docs/specs/017-help/help-centre.md)), palette
  description or marketing feature card.

## A stored window

A site saved with a window keeps it, so nobody's page loses something silently. It is a model kind still:

- It validates and loads as before (`../packages/design-model/src/validate.ts`, `element-types.ts`), keeping `windowTabId`, its
  size and its place. A collaborator on an older client sees and edits the same element.
- Exports draw the same frame named for its tab (`svgTabWindow` with `tabWindowNames`,
  `../packages/element-model/src/tab-window.ts`), never the tab inside it.
- It still cannot go in a component ([Components](components.md)).
- Copying a site still re-points its `windowTabId` to the copied tab (`remapTabLinks`,
  [tab-design-many-to-many](../006-site/tab-site-many-to-many.md)), so a copy's frame keeps its name.

Deleting the frame is the way to be rid of it. Turning stored windows into another kind on load, or dropping them, was
weighed and left out: it would rewrite people's sites for an element they can see and remove themselves, and a
collaborator on an older client would see their window vanish mid-session.

## Testing

- `../packages/design-model/src/tab-window.test.ts`: the frame an export draws, with and without a tab name.

# Blueprint: Connect Content in the editor

Derived from [Connected content](../connected-content.md) "Connect Content" and "On the canvas".
Code: `apps/live/components/site/connected/`.

| File                      | Does                                                                                                                                                                           |
| ------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `lib/api/connected.ts`    | The api's `/api/connected/*` doors, typed, with `AbortSignal`s                                                                                                                 |
| `connected-store.ts`      | Reads by source key (`sourceKey(source)`), shared by every frame and section; `useConnected(site)`                                                                             |
| `ConnectContentSheet.tsx` | The sheet: list, search, how it shows, preview, the public sentence, Connect                                                                                                   |
| `SourceList.tsx`          | The listbox of items with each app's logo, skeleton rows, empty and error states                                                                                               |
| `ShowOptions.tsx`         | Each kind's choices (shared by the sheet and From)                                                                                                                             |
| `DiagramOptions.tsx`      | A diagram's tabs as checkboxes: one for a one-tab Show, up to 12 for Gallery and Tabs                                                                                          |
| `CardsOptions.tsx`        | Show From (a board or a sheet), Which Cards or Which Rows, and Fields (each slot's select, Missing)                                                                            |
| `ConnectedPreview.tsx`    | The section drawn in the site's theme in a shadow root at the sheet's width                                                                                                    |
| `ConnectedFrom.tsx`       | The Design panel's From: the source, Live, the choices, Edit in, Refresh, Change Source, Disconnect                                                                            |
| `connect-draft.ts`        | The sheet's draft (the picked item and its choices) and the link it makes                                                                                                      |
| `connected-samples.ts`    | The Section Library tiles' stand-in content                                                                                                                                    |
| `connect-actions.ts`      | `connectSection`, `disconnectSection`: pure site edits, one commit each, from `@livesites/templates/site` (with `disconnectedSection`, the ordinary section Disconnect leaves) |
| `ChangedSources.tsx`      | The Publish sheet's Updated Since You Published list, from `changedSources` in the store                                                                                       |
| `live-badge.ts`           | The canvas's Live badge and the Updated pill, as rules in the frame's own style                                                                                                |

- The Section Library's kinds gain the **Connected** group (Articles, Docs, Forms, Sites, Diagrams, Cards, Slides,
  Infographics), each a variant tile drawn
  with sample content; inserting one inserts the section unconnected and opens the sheet aimed at it
  (`setSiteEditor({ panel: 'connect', connectFor: sectionId })`).
- The sheet asks `connectedApi.diagramTabs` once a diagram is picked (its tabs, the first ticked) and
  `connectedApi.planCards` once a plan is picked for Cards (its boards, types and fields), kept in the draft as a
  form's choices are. When they land, `pinnedSlots` fills the Show's slots with their
  suggestions; a later Show change (`cardsPatch`) keeps them and adds its new slots as `''`. So the link holds ids from the start and the
  source is read once. A slot's select lists None, then the fields its slot takes; a chosen field that is gone is a
  selected **Missing** option with its line under it. A source change also reads again: `drawnState(source, state)` in the store
  keeps the item's last content on the canvas and in the preview until the new read lands.
- `renderEditorPage(site, pageId, connected)`: connected sections' cache entries also key on their content object, so
  a read redraws only their sections.
- What a connected section read carries no `data-node`, so a double press there types into nothing; its heading
  is an ordinary node. The section toolbar swaps Swap Layout and Save as Component for Edit in &lt;app&gt;,
  Refresh, Change Source and Disconnect (`useConnectedActions.ts`).
- The Live badge is the frame's own rule on `[data-live]` (the source's app), an attribute the render writes only
  with `editor: true`.
- Pictures: a read's article covers and the pictures in its writing, and a docs page's (`/api/images/<id>?d=<item>`),
  are fetched through `GET /api/connected/picture` with the person's token and drawn from blob addresses
  (`connectedSrc` allows `blob:` in the editor only; the writing's `<img src>` are swapped in its HTML).
- Changes to Publish: `usePublishStatus()` adds `connectedChanges(site, status.connected)`, the connected sections
  whose last read's version differs from the live build's, to the api's count.
- Start a Site's From a livedesign Wireframe (`start/WireframeStart.tsx`) reuses `SourceList` for the designs and
  `connectedApi.designPages` / `connectedApi.wireframe` for the page (030-site/site-ai.md).
- Telemetry: `Element·Added·SiteConnected<Kind>` on Connect, `Element·Removed·SiteConnected` on Disconnect, through
  the product's `track`; nothing names the source.

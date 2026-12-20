# Blueprint: Connect Content in the editor

Derived from [Connected content](../connected-content.md) "Connect Content" and "On the canvas".
Code: `apps/live/components/site/connected/`.

| File                      | Does                                                                                               |
| ------------------------- | -------------------------------------------------------------------------------------------------- |
| `connected-client.ts`     | The api's `/api/connected/*` doors, typed, with `AbortSignal`s                                     |
| `connected-store.ts`      | Reads by source key (`sourceKey(source)`), shared by every frame and section; `useConnected(site)` |
| `ConnectContentSheet.tsx` | The sheet: list, search, how it shows, preview, the public sentence, Connect                       |
| `SourceList.tsx`          | The listbox of items with each app's logo, skeleton rows, empty and error states                   |
| `ShowOptions.tsx`         | Each kind's choices (shared by the sheet and the Data tab)                                         |
| `ConnectedPreview.tsx`    | The section drawn in the site's theme in a shadow root at the sheet's width                        |
| `LiveBadge.tsx`           | The canvas badge over a connected section                                                          |
| `DataTab.tsx`             | The Design panel's Data tab: From, Live, the choices, Refresh, Change Source, Disconnect           |
| `connect-actions.ts`      | `connectSection`, `disconnectSection`: pure site edits, one commit each                            |

- The Section Library's kinds gain the **Connected** group (Articles, Docs, Forms, Designs), each a variant tile drawn
  with sample content; inserting one inserts the section unconnected and opens the sheet aimed at it
  (`setSiteEditor({ panel: 'connect', connectFor: sectionId })`).
- `renderEditorPage(site, pageId, connected)`: connected sections' cache entries also key on their content object, so
  a read redraws only their sections.
- A frame ignores a double press inside a connected section (no in-place typing), and the section toolbar swaps
  Swap Layout for Edit in &lt;app&gt;, Refresh and Change Source.
- Telemetry: `Element·Added·SiteConnected<Kind>` on Connect, `Element·Removed·SiteConnected` on Disconnect, through
  the product's `track`; nothing names the source.

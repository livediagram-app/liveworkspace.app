# Explorer structure

The Explorer is liveworkspace's: the shared package [`@liveworkspace/explorer`](../../../../packages/explorer/README.md),
built once and shown on liveworkspace.app alone ([one-explorer.md](../../../../liveworkspace/docs/specs/004-index/one-explorer.md#one-explorer-on-liveworkspaceapp) "One Explorer, on liveworkspace.app"). livediagram's router answers every `/explorer`, `/explorer/*`
and `/explorer.txt` with a `302` to the same page there, `?from=livediagram` added so it opens in livediagram's colours, Offline's
view included ([router-app.md](../016-platform/router-app.md) "The Explorer on livediagram.app"). Canvases kept Offline show
there from the pointers the editor sends ([one-explorer.md](../../../../liveworkspace/docs/specs/004-index/one-explorer.md#offline-on-liveworkspaceapp) "Offline on liveworkspace.app"), and its Sync, Delete, Move and Archive come back to livediagram's
`/offline-action` page. The editor serves no `/explorer` page of its own; its links to it go through `explorerHref`
(`../packages/workbench/src/lib/explorer-href.ts`) and the redirect, and it keeps its own Explorer panel.

**From an open canvas.** The editor's doors to the Explorer from an open canvas, the header's logo (`apps/editor/components/chrome/EditorHeader.tsx`) and **Open Explorer** in the Explorer panel's ⋯ menu (`apps/editor/components/panels/ExplorerHeaderMenu.tsx`), pass only the canvas's id (`/explorer?item=<id>`, `explorerItemHref`). The Explorer opens the place that holds it, with the canvas marked: its folder in the person's own space or that space's top, its team's library at its folder, Offline at its local folder, or Shared With Me ([one-explorer.md](../../../../liveworkspace/docs/specs/004-index/one-explorer.md#opening-from-an-open-item) "Opening from an open item"). Back returns to the canvas. Every other door (a page with no canvas, a trashed canvas's card) opens the Explorer as before.

**Offline, by name.** The Explorer names the place **Offline**, as the editor's badge on an open item kept only in
this browser does ([one-explorer.md](../../../../liveworkspace/docs/specs/004-index/one-explorer.md) "Offline, a
Space"): its Space row and view title, Home's tile, the pill on Explorer rows and cards, the Trash's and Archived's
groups, and the Explorer's menus, toasts and labels. The owner renamed This Browser to Browser Storage in the Explorer
on 2026-11-10, for clarity, then "Browser Storage" to "Offline" on 2026-11-19.

## Views

Its views are Home, the person's [own space](../../../../liveworkspace/docs/specs/003-accounts/own-space.md), Recent,
Shared With Me, Trash, Inbox, Timeline, Invites, Search, a folder, a team's library and the Library's pages, at
`/explorer/<view>` ([its README](../../../../packages/explorer/README.md)
"Views"). There is no Unsorted view: an item in no folder sits at the root of the person's own space, or of its
team, which lists it. Older addresses still lead somewhere, so links already out there keep working: `/explorer/profile` opens
Settings on Notifications (every notification email carries it as its unsubscribe link), `/explorer/activity` the
Inbox, `/explorer/unsorted` and `/explorer/dynamic` the person's own space and `/explorer/generated` the Made by AI filter.

On livediagram's address the page reads as livediagram: New makes a Canvas, items of livediagram open on the same
origin and other apps' items on their own sites, and every list holds every app's items until the header's Which apps switch narrows it to the app's own.

## What livediagram lends it

The page at `/explorer` reads livediagram's entry in the sites registry (`APP_ITEMS.livediagram` in
`@liveworkspace/sites`: item, share, new, preview, Library, import and Offline paths). The editor's Explorer panel
and the workbench's Explorer (`apps/editor/app/embed/workbench/ExplorerHost.tsx`) get the same from the editor's own
hosts, named below.

- **Addresses.** A canvas opens at `/document/<id>` (with `?s=<code>` when it is reached through a link, and the
  editor's deep link `#t=<tab>&el=<element>` when a row pins one); a share link reads `/document/shared?s=<code>`,
  the address whose page head names the canvas, so it previews as the canvas in chat apps
  ([Share-link previews](share-link-previews.md)). `itemHref` and `shareUrl` in `apps/editor/lib/explorer-host.ts`.
- **New.** The `/new` flow, filed where it was pressed (`?folder=`, `?team=`) ([Default folders](default-folders.md)).
- **What it makes.** Home's hero pictures livediagram's kinds (Flowchart, Mind Map, Whiteboard, Workshop), each
  starting its template through `/new?template=` (the package's `WORK_KINDS`, [one-explorer.md](../../../../liveworkspace/docs/specs/004-index/one-explorer.md) "What you can make, on Home's hero").
- **The Library.** The person's **Image Gallery** and **Shape Libraries**, read through this site's API. Shape
  Libraries' header keeps **Import from draw.io** for libraries, which opens this site's `/import` page and comes back
  (`apps/editor/lib/explorer-library-host.tsx`). Boards from other tools are imported into a tab from the start
  screen's **Import** ([Start diagramming](../007-editor/start-diagramming.md)), not from the Explorer's folders or
  Home. Shape Libraries' tiles are drawn by
  `GET /api/shape-libraries/:id/previews` ([Shape libraries](shape-libraries.md)).
- **The item menu.** In the editor's Explorer panel, **Take Offline** and **Sync Canvas** on a canvas's menu, as the
  person (`apps/editor/hooks/persistence/useOfflineItemMenu.tsx`, the package's `itemMenu`;
  [Offline Mode](../006-document/offline-mode.md)). The Explorer page, built by liveworkspace.app, hands both over to
  the editor at the canvas's own address, which runs them.
- **Share.** What the shared Share dialog needs beyond a link's address: a canvas's tabs (a link can open one), its
  embed and live image, the Help articles and telemetry (`apps/editor/lib/explorer-share-host.ts`). The editor's
  Share is the same dialog with livediagram's Community band below it ([Community](../025-community/community.md)).
- **Help.** Each view's Help button opens livediagram's article for it (`explorerHelpHref`).

## The editor's Explorer panel

The editor's floating Explorer panel is the package's `ExplorerPanel`, with the same lists, menus and dialogs as the
page, inside the editor's movable panel, which docks in a corner or opens as the menu button's popover
(`apps/editor/components/panels/Explorer.tsx`). The open canvas shows on top, read once from the index when the
panel opens (the package's `useOpenItem`), or from Offline's list for a canvas kept only in this browser, with
the Offline pill and Offline's menu ([one-explorer.md](../../../../liveworkspace/docs/specs/004-index/one-explorer.md#the-explorer-on-each-apps-address-before-2026-12-12) "The Explorer on each app's address": the editors' panel). On a desktop or tablet the popover is up to 54rem (its rail 13rem, its preview cards four across)
wide and 45rem tall, inside the window, over a dimmed scrim on every screen size (a press on it closes the panel and
focus goes back to the menu button); on a phone it stays the sheet. Every list is one request a page, loaded only once its section is chosen. It is wrapped in `React.memo`
so the editor's per-frame churn never re-renders it.

## Offline

Canvases kept only in this browser ([Offline Mode](../006-document/offline-mode.md)) never reach the index, so none of
the index's lists holds them. They are the **Offline** view of the editor's Explorer panel and, by pointers, of the
Explorer on liveworkspace.app: every one, newest first, each opening in the editor. For a
signed-in person each row has **Sync Canvas**, which moves it to the account and so into the Explorer; in the panel
each row has **Delete**, which removes it for good after a confirmation, since nothing else holds it. With none, the
view says so. In the panel its local folders show first, as folder cards, then the canvases.

- **The Explorer on liveworkspace.app** can't read this browser's storage for livediagram, so the editor sends the
  index a pointer to each canvas it keeps Offline once its first change is saved (`OfflinePointerBoot`: its id, title
  and last change, never content, at most 50, kept 45 days from the last send;
  [one-explorer.md](../../../../liveworkspace/docs/specs/004-index/one-explorer.md#offline-on-liveworkspaceapp) "Offline on liveworkspace.app"). The Explorer lists them as
  Offline: the Space with its count, `/explorer/offline` (flat: the local folders stay in the editor's panel) and
  Home's Continue and Recent, each with the Offline pill, opening in the editor here. One sent from another of the
  person's browsers shows as **Offline on another browser** and can't be opened. **Sync Canvas** (signed in),
  **Delete** (asked first), **Move to Folder** and **Archive** there run on livediagram's action page
  (`/offline-action?do=…&id=…&return=…`), which does the one thing in this browser's storage and goes straight back.
  Each canvas's menu there has **Take Offline**, handed over to the editor at the canvas's own address
  (`/document/<id>?convert=take-offline&item=<id>`), which checks the canvas is the person's to move, asks them to
  confirm, and runs the move (`apps/editor/components/dialogs/ConversionHandoff.tsx` over
  `apps/editor/hooks/persistence/useConversionHandoff.ts` and the shared `@liveworkspace/explorer/conversion-handoff`).
- **No Explorer page here.** Every `/explorer/*` on livediagram's address, Offline's view included, redirects to
  liveworkspace.app, its query kept ([one-explorer.md](../../../../liveworkspace/docs/specs/004-index/one-explorer.md#one-explorer-on-liveworkspaceapp) "One Explorer, on
  liveworkspace.app"). `/offline`, the old Offline page, goes to liveworkspace.app's Offline; a `?convert=` it
  carries goes to the canvas's editor (`@liveworkspace/explorer/offline-redirect`).
- **The editor's Explorer panel** has Offline as a view of its own: a rail entry, last among the spaces, with
  the count, shown only while it holds something, opening its pane in place (`apps/editor/hooks/persistence/useThisBrowserHost.ts`,
  the panel's `thisBrowser`). Each canvas opens in the editor; signed in, each row has **Sync Canvas**; each row has
  **Delete**, which asks first.

The document is [one-explorer.md](../../../../liveworkspace/docs/specs/004-index/one-explorer.md); the calls and types are in
[one-explorer-contracts.md](../../../../liveworkspace/docs/specs/004-index/one-explorer-contracts.md) "Items". The Explorer that shows
it is the shared package, [`@liveworkspace/explorer`](../../../../packages/explorer/README.md).

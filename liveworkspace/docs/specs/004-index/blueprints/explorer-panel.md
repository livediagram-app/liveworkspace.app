# The editors' panel: blueprint

Derived from [one-explorer.md "The editors' panel: Home's dashboard"](../one-explorer.md#the-editors-panel-homes-dashboard)
(Work Tracker 2057, over 1858, 2039, 2042 and 2053). The spec decides; this file only adds engineering precision. Paths
are relative to the repository root.

| File                                                           | Role                                                                                                                                   |
| -------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------- |
| `packages/explorer/src/panel/ExplorerPanel.tsx`                | the providers, This <Kind> (`CurrentItem` or `LocalCurrentItem`), `navigate` to the full Explorer, the scroll and the foot             |
| `packages/explorer/src/panel/PanelDashboard.tsx`               | This <Kind>'s card, Comments Here and Here Now, the header's doors, the heading line, and `HomeDashboard` with its `host`              |
| `packages/explorer/src/panel/PanelWidgetMenu.tsx`              | a dashboard widget's menu: its rows over `HomeDashApi`, and where the focus goes after                                                 |
| `packages/explorer/src/explorer/home/dash-host.ts`             | `HomeDashHost`, all the panel may ask to differ, and `HomeDashApi`, the changes a menu makes                                           |
| `packages/explorer/src/explorer/home/HomeDashboard.tsx`        | the one dashboard, Home's and the panel's                                                                                              |
| `packages/explorer/src/explorer/home/useHomeLayout.ts`         | the one layout: read, saved in order, the draft, a guest's from this browser                                                           |
| `packages/explorer/src/explorer/home/useHomeDash.ts`           | Home's dashboard read, the layout stamped with when its read began (`LayoutRead`)                                                      |
| `packages/explorer/src/explorer/home/LayoutBar.tsx`            | Edit Layout's bar: in the panel, Edit Widgets in the header's slot                                                                     |
| `packages/explorer/src/panel/PanelNew.tsx`                     | New <Kind>, first in the header's slot, not drawn without `canCreate` or while arranging                                               |
| `packages/explorer/src/panel/PanelOpenExplorer.tsx`            | Open Explorer after it: a link to `explorerItemHrefHere(currentId)` (liveworkspace.app's Explorer)                                     |
| `packages/explorer/src/panel/PanelUpload.tsx`                  | Upload Files, the arrow alone, between New and Open Explorer; not drawn until the page knows who is there                              |
| `packages/workbench/src/hooks/persistence/useExplorerFiles.ts` | each editor's `files` for the panel, Manage Files and the uploads panel's floor                                                        |
| `packages/explorer/src/panel/widget-menu-kit.ts`               | `PanelWidgetMenuKit`: the shape of the workbench's widget menu and opener each editor hands in                                         |
| `packages/workbench/src/components/widget-menu/`               | `WidgetMenu`, `useWidgetMenuOpener` and `EXPLORER_PANEL_WIDGET_MENU`, the one widget menu (liveworkspace 011-workbench/widget-menu.md) |
| `packages/explorer/src/panel/header-slot.tsx`                  | `ExplorerPanelHeaderSlot`, which each editor puts among its `headerActions`, and `usePanelHeaderSlot`                                  |
| `packages/explorer/src/panel/PanelInboxLink.tsx`               | the foot's Inbox link and its count (`inboxBadge`)                                                                                     |
| `packages/explorer/src/explorer/space-dash/ItemCards.tsx`      | Comments Here (`commentsHere`) and Here Now (`useLiveCall` and the every-space Dashboard's live rows)                                  |
| `<app>/apps/editor/components/panels/Explorer.tsx`             | each editor's MovablePanel: `ExplorerPanelHeaderSlot` first in `headerActions`; `widgetMenu={EXPLORER_PANEL_WIDGET_MENU}`; the foot    |

EP1. The panel has no widget, layout or default of its own. `PanelDashboard` renders `HomeDashboard` with a `host`:
`openId`, `singleBelow` (`PANEL_SINGLE_BELOW`, 800), the header's `slot`, `start` (Edit Widgets) and `hint`, `arrange`
(false on a sheet), `onEditing`, `menuOpen`, `widgetProps` and `menu`. Anything else a widget does, it does on Home too.

EP2. The layout is Home's `home_layouts` row (`PUT` and `DELETE /home-layout`), in `dash.layout` of Home's one items read.
`useHomeLayout(read, failed)`: what this page saved last (`mine`) is drawn until a read whose `startedAt` is not before
the save's `landedAt`; a save still out, or refused, stands. Saves are chained, so they reach the index in order. Every
change goes through `update(fn)`, which reads the latest layout from refs, so an Undo held by a toast still lands. A
guest saves to the index as well: written to `liveworkspace:explorer-home-layout` first and removed once the index has
it; one found there with no layout in the index is sent once; with the index never reached it stays there.
`liveworkspace:explorer-panel-layout:<viewerId | guest>` is removed as the panel mounts. No migration.

EP2a. `viewerId` is the account's id or, for a guest, the app's guest hook's (`useSignedGuestId` or `useGuestId`), in every editor's `Explorer.tsx`.

EP2b. Continue and Pinned (Work Tracker 2086). `HOME_TOP_WIDGETS` are added kinds of one each, in `HOME_LAYOUT_DEFAULT`.
In hand a layout is `{main, side}` and one in neither column is removed; `homeLayoutToSave` adds `off` on the wire, in
the store and in a guest's localStorage, and `normaliseHomeLayout` puts one neither placed nor `off` at the top of its
default column. `hasTopRow` (Continue first in main, Pinned first in side) draws the two in a row (`data-home-top`) and
the columns below hold the rest, so each column may be two `data-home-column` pieces: `dropPlace` counts the places in
the piece before. A widget drawn anew by a move keeps its drag (`usePointerDrag`'s `find`) and its grip's focus.
The drag's own code (`home/drag-session.ts`: `startDrag`, Home's `dropPlace`) comes with the grips, which hand it to
`begin` on a press, so Home's first load leaves it out.

EP2c. In the panel (`host`) the top row is 6 and 6 of 12 parts, not 7 and 5, and Continue's look is `over` (Work Tracker
2094): at 64rem its preview is about 450 by 260 px and a pin's tile 142 by 196, where 56rem gave 238 by 412 and 97 by 196.

EP2d. Edit Layout's bar (Work Tracker 2197) comes before the top row in `HomeDashboard`, arranging or not. With the hero hidden
`PaneHeader` registers a slot on Home's heading line (`home/home-layout-slot.ts`) and the bar is drawn into it; only the
bar subscribes, in a layout effect, so the dashboard draws no more often and the bar never shows in the wrong place
first. In the panel the slot stays the panel header's.

EP3. Reading again: the panel mounts as it opens, so each opening reads. `useHomeDash`, Recent and New read again on the
panel's `returns` (`useReturnCount`). The Explorer page counts its own the same way (`Explorer.tsx`), and `ItemsPane`, the
Folder widget, `useSpaceDash`, the hero's count and the first-run question (`WelcomeProvider`) read again on it too.

EP4. The widget menu (Work Tracker 2039). `widgetProps` gives each widget's `data-widget` wrapper `tabIndex=0`,
`role="group"` named by the widget, `aria-haspopup="dialog"`, `aria-keyshortcuts="Shift+F10"`, and the host's opener on
`onContextMenu`, `onPointerDown` (touch long press) and `onKeyDown` (`enter: true`), standing aside for a press inside
`[data-widget-edit-bar]`. One `useOpener` for the panel; with no `widgetMenu` the wrappers take no Tab stop. Rows: `Move
Up`, `Move Down` (`stepWidget`), `Move to Side Column` or `Move to Main Column` (`crossWidget`), `Add Widget…`, `Reset
Widgets`; `Customise…` for `folder:` and `knowledge:` widgets; `Remove` where `addedWidgetOf`. Moves keep what this app
can't show where it was (`withHidden`). Outside arranging Remove and Reset toast with Undo. Opened from the keyboard, the
widget that moved keeps the focus and after a Remove the next takes it (`focusAfter`).

EP4a. New <Kind> (Work Tracker 1915): Home's `NewItemButton` labelled `New ${kind.one}` calling `onCreate({ folderId:
null, teamId: null })` as Home's hero does (livehuddle's `APP_CREATE_VARIANTS` make it "New" with the shared
`CreateMenu`). `PanelDashboard` portals `data-panel-doors` (New, then `PanelOpenExplorer`) into the header's slot itself,
so they show before the dashboard's chunk lands; the wrapper stays mounted, hidden and empty, while arranging, so it keeps
its place before Edit Widgets. New is not drawn when `canCreate` is false. Both take `buttonClassName({ variant: 'ghost',
size: 'sm' })` plus `active:` pressed washes, and `min-h-11 min-w-11` on a sheet, their words `sr-only`. A press marks New
`busy` for `PANEL_NEW_BUSY_MS` (4000): the editors' create path is a page load to `/new`. No telemetry of its own: `/new`'s
`Document Created` (each app's) is the event.

EP4b. Open Explorer (Work Tracker 2042): an `<a>` (`data-panel-open-explorer`) to `explorerItemHrefHere(currentId)`
from `@liveworkspace/account-menu/explorer-item`: liveworkspace.app's Explorer (the matching deployment's, staging's
from staging) with `?item=` and `?from=<app>`, or `/explorer` where the address is no app's. Each app's ⋯ menu
(`ExplorerHeaderMenu`) has no Open Explorer row and no `itemId` prop.

EP4c. Edit Widgets (Work Tracker 2053) is Home's `LayoutBar` in the header's slot, `hintShown`, over Home's draft, in one
column as in two. In the panel Escape is taken on the window's capture, ahead of the popover's own, unless Add Widget, a
drag (`[data-dragging]`) or a widget menu is open.

EP4d. Files ([files-in-the-explorer.md](files-in-the-explorer.md)): the panel is one drop target for `HOME_PLACE`, and `UploadsCorner` is
mounted beside `MovablePanel`, never in it, so closing the Explorer keeps the uploads. `MOVABLE_PANEL_INSIDE` names
`[data-uploads]`, so a press on them leaves the panel open.

EP5. On a phone's sheet (`layout="sheet"`) the dashboard is Home's phone look with no Edit Widgets, and the header's
controls are 44 px. A phone opens no panel today (phone-apps-drawer.md), so the sheet is the form a narrow host would draw.

EP6. `aboutId` is the open item's id where the index has it (`current`), null for an Offline one. Here Now:
`client.itemCalls(id)` (GET /items/:id/calls) once per open item, aborted on change; a call counts when `live`. The edit
row is the every-space Dashboard's live row for the item (`useSpaceDash(null, true)`), left out when its editor is the
reader and no agent.

EP6a. Comments Here (Work Tracker 2123): a row's place is `entryPlace({ kind, row })`, the Inbox's own rule, so a card's
thread gives `#t=<tab>&el=<board>&item=<card>&thread=<thread>`. A row about a card passes `PlaceRow` `about`
(`cardOn`: its number and title), drawn before the line and truncated first. A card's action is titled by the card.

EP6b. Who and what (Work Tracker 2144). `explorer/inbox/comment-rules.ts` holds both rules over an Inbox row:
`threadSigner` (who wrote last), `threadMentioner` (who mentioned the reader) and `mentioningAgent` (the assistant that did,
for the Inbox row's AI chip), `cardOn` and `rowOn` (the card, else the
item). The name itself is `commentSigner` (`@liveworkspace/model-core/comment-ai`): the assistant, You, the person, the
fallback; each app's own comment lists call it with `commentAgentOf(comment)`. The Inbox's rows and pane, Comments Here,
Waiting on Me, the arrival notices and the extension's popup all read these. `PlaceRow` takes `about`, `line` and
`when` apart: `about` shrinks first, to 13ch (a name of up to 17 characters never), `line` next, `when` never
(`about`'s shrink factor is huge, so `line` is never cut by a fraction of a pixel while `about` has room). `said` is
the phrase `line` shortens where the icon says the rest (Waiting on Me: `AtSignIcon` a mention, `AskIcon` a question,
`ActionIcon` an action). The row's `aria-label` says `said`, and a `Tooltip` on the line shows the full line when it
is cut or shortened, on hover, or on the link's keyboard focus (`focused`).

EP7. Cost: `ItemCards` and `HomeDashboard` are `import()` chunks fetched as the panel mounts; `HomeDashboard` fetches its
own widgets' chunks as on Home. The dashboard adds no request beside Home's one read.

## Tests

| File                                                          | Covers                                                                                                                                                                                                   |
| ------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `packages/explorer/src/panel/ExplorerPanel.test.tsx`          | no rail, This <Kind> and Share, the Inbox doors, the current card, Offline's card, returns                                                                                                               |
| `packages/explorer/src/panel/PanelDashboard.test.tsx`         | Home's layout drawn, an edit in each place showing in the other, an old panel layout retired, the open item left out, Edit Widgets, the widget menu, Undo, keyboard and focus, one column, sheet, no kit |
| `packages/explorer/src/panel/PanelNew.test.tsx`               | New <Kind> before Open Explorer, not drawn without `canCreate`, creates, busy, sheet                                                                                                                     |
| `packages/explorer/src/panel/PanelUpload.test.tsx`            | Upload Files for an account, a guest and nobody yet; files dropped on the panel                                                                                                                          |
| `packages/explorer/src/panel/panel-widgets.test.tsx`          | Comments Here and Here Now, each row's place, card and writer                                                                                                                                            |
| `packages/explorer/src/explorer/home/home-dashboard.test.tsx` | the dashboard itself, a guest's layout sent to the index, a newer read winning over a landed save                                                                                                        |
| `packages/explorer/src/explorer/home/top-widgets.test.tsx`    | Continue and Pinned moved, removed and added back, their row, looks, empty panels and telemetry, a pin with Pinned off Home                                                                              |
| `packages/explorer/src/inbox-apps.test.tsx`                   | livehuddle's panel reads no Inbox; the others' Inbox link and count                                                                                                                                      |

## Defaults ledger

- `PANEL_SINGLE_BELOW` = 800 px (50rem): the narrowest popover on a 1024 px window (54rem) has a dashboard of about 830 px.
- `EXPLORER_POPOVER_WIDTH` = `clamp(44rem, 100vw - 10rem, 64rem)`: the dashboard is the width less 34 px (its padding and
  the border), and a scrollbar takes up to 15, so 64rem is the first whole step at which it passes Home's own 60rem for
  two columns; 44rem keeps one column above 40rem, Home's wide look, on a 768 px tablet.
- `PANEL_NEW_BUSY_MS` = 4000: how long New reads busy when the page has not left for `/new`.
- `RETURN_REREAD_GAP_MS` = 1000: how far apart two returns to the page must be to read again.

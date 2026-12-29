# The editors' panel: blueprint

Derived from [one-explorer.md "The editors' panel: a mini dashboard"](../one-explorer.md#the-editors-panel-a-mini-dashboard)
(Work Tracker 1858; the widget menu, Work Tracker 2039; Open Explorer, Work Tracker 2042; Edit Widgets back beside the
menu, Work Tracker 2053). The spec decides; this file only adds engineering precision. Paths are relative to the
repository root.

| File                                                      | Role                                                                                                                                    |
| --------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------- |
| `packages/explorer/src/panel/ExplorerPanel.tsx`           | the providers, This <Kind> (`CurrentItem` or `LocalCurrentItem`), `navigate` to the full Explorer, the scroll and the foot              |
| `packages/explorer/src/panel/PanelDashboard.tsx`          | This <Kind>'s card, the columns, the header's bar, Edit Widgets and its drag, each widget's menu, Undo toasts, Add Widget, what is said |
| `packages/explorer/src/panel/PanelWidget.tsx`             | one widget by id: each card a `lazy` chunk, under a `Suspense` card of the widget's own name                                            |
| `packages/explorer/src/panel/panel-layout.ts`             | the ids, the default, `normalisePanelColumns`, names, `panelWidgetShown`, `withHiddenPanel`, the panel's own offers                     |
| `packages/explorer/src/panel/usePanelLayout.ts`           | the saved layout and Edit Widgets' draft: `set`, `update`, `reset`, `start`, `done`, `cancel`; `panelLayoutKey(person)`                 |
| `packages/explorer/src/panel/PanelNew.tsx`                | New <Kind>, first in the header's slot, not drawn without `canCreate` or while arranging                                                |
| `packages/explorer/src/panel/PanelOpenExplorer.tsx`       | Open Explorer after it: a link to `explorerItemHrefHere(currentId)` (liveworkspace.app's Explorer)                                      |
| `packages/explorer/src/explorer/home/LayoutBar.tsx`       | the header's bar: `before` (New <Kind>, Open Explorer), Edit Widgets (`start`), then the hint, Reset, Add Widget, Cancel and Done       |
| `packages/explorer/src/explorer/home/WidgetEditBar.tsx`   | each widget's edit bar (grip, column, Remove) while arranging; `WidgetFixedBar` for This <Kind>                                         |
| `packages/explorer/src/panel/widget-menu-kit.ts`          | `PanelWidgetMenuKit`: the shape of the workbench's widget menu and opener each editor hands in                                          |
| `packages/workbench/src/components/widget-menu/`          | `WidgetMenu`, `useWidgetMenuOpener` and `EXPLORER_PANEL_WIDGET_MENU`, the one widget menu (liveworkspace 011-workbench/widget-menu.md)  |
| `packages/explorer/src/panel/header-slot.tsx`             | `ExplorerPanelHeaderSlot`, which each editor puts among its `headerActions`, and `usePanelHeaderSlot`                                   |
| `packages/explorer/src/panel/PanelInboxLink.tsx`          | the foot's Inbox link and its count (`inboxBadge`)                                                                                      |
| `packages/explorer/src/explorer/space-dash/ItemCards.tsx` | Comments Here (`commentsHere`), Here Now (`useLiveCall` and the every-space Dashboard's live rows), Recent                              |
| `packages/explorer/src/explorer/home/dashboard.ts`        | the layout moves, generic over two columns (`WidgetColumns`), Home's and the panel's                                                    |
| `packages/explorer/src/explorer/home/widget-layout.ts`    | `dropPlace` and `widgetName`, Home's and the panel's                                                                                    |
| `<app>/apps/editor/components/panels/Explorer.tsx`        | each editor's MovablePanel: `ExplorerPanelHeaderSlot` first in `headerActions`; `widgetMenu={EXPLORER_PANEL_WIDGET_MENU}`; the foot     |

EP1. The layout is `{ main, side }`, each a list of `PanelWidgetId` (Home's widget ids, `comments-here` and `here-now`).
This <Kind> is never in it. The default is `{ main: ['waiting', 'comments-here'], side: ['due', 'live'] }`.
`normalisePanelColumns` drops anything that is not a panel widget, repeats, Home's added kinds past `HOME_ADDED_MAX`,
and keeps at most `PANEL_COLUMN_MAX` (16) a column; anything that is not two lists is the default.

EP2. Stored as JSON in `localStorage` under `liveworkspace:explorer-panel-layout:<viewerId | guest>` (ui/storage, so a
browser that refuses storage still draws the default). No network read or write: the panel's first draw waits on
nothing. Home's D1 `home_layouts` row is keyed by person alone, so the panel's own key there would need a migration:
left for a follow-up.

EP3. What shows: the Inbox-based widgets (`comments-here`, `waiting`, `due`, `forms`, `automations`) only where the
app has an Inbox; My Cards where it has one and the person is signed in; Ask Knowledge where the host reaches
liveknowledge (`inboxHost.actions.api('liveknowledge')`). A widget hidden here stays in the layout where it was
(`withHiddenPanel` on every move), and Add Widget leaves it out (`only`).

EP4. The widget menu (Work Tracker 2039), beside Edit Widgets (EP4c). Each widget's wrapper (`data-widget`, `data-widget-menu-key`)
is `tabIndex=0`, `role="group"` named by the widget, `aria-haspopup="dialog"`, `aria-keyshortcuts="Shift+F10"`, with
the host's opener on `onContextMenu`, `onPointerDown` (touch long press) and `onKeyDown` (`enter: true`); This <Kind>'s
wrapper (`data-panel-this-item`) too, keyed `this`. One `useOpener` for the panel; with no `widgetMenu` the opener is a
no-op and the wrappers take no Tab stop. Rows: `Move Up` and `Move Down` (`stepWidget`, disabled at the ends), `Move to
Right Column` or `Move to Left Column` (`crossWidget`), then `Add Widget…` and `Reset Widgets` (disabled while
`isDefault`); `Customise…` for `folder:` and `knowledge:` widgets (`addedWidgetOf`), opening `AddWidgetDialog` on its
kind with `replace`; `Remove` last. Moves go through `withHiddenPanel` and are said in the polite status. Remove and
Reset, outside Edit Widgets, are saved at once and toast (`toast.show`, Undo, `EXPLORER_UNDO_TOAST_MS`) with Undo
setting the layout before them; `usePanelLayout.set` reads the latest layout from refs, so an Undo held by a toast
still lands.
Opened from the keyboard, the widget that moved keeps the focus, and after a Remove the next widget (or This <Kind>)
takes it (`focusAfter`, a layout effect on the columns). No widgets: `data-panel-no-widgets` with Add Widget.

EP4a. New <Kind> (Work Tracker 1915): `PanelNew` (`packages/explorer/src/panel/PanelNew.tsx`), Home's
`NewItemButton` labelled `New ${kind.one}` calling `onCreate({ folderId: null, teamId: null })` as Home's hero does
(livehuddle's `APP_CREATE_VARIANTS` make it "New" with the shared `CreateMenu`). `PanelDashboard` portals it into the
header's slot as `LayoutBar`'s `before` (`data-panel-edit-row`, a row of its own with no slot), first, then
`PanelOpenExplorer`, then Edit Widgets; neither is drawn while arranging, and New is not drawn when `ExplorerPanel`'s `canCreate` (default true; each editor passes whether it has a New, `Boolean(onNew…)`) is
false. Both take `buttonClassName({ variant: 'ghost', size: 'sm' })` plus `active:` pressed washes, and `min-h-11
min-w-11` on a phone's sheet, where their words are `sr-only`. A press marks New `busy` (`aria-busy`,
`aria-disabled`, presses ignored) for `PANEL_NEW_BUSY_MS` (4000): the editors' create path is a page load to `/new`,
so the page normally leaves first; if it does not, the button comes back. No telemetry of its own: `/new`'s
`Document Created` (each app's) is the event.

EP4b. Open Explorer (Work Tracker 2042): an `<a>` (`data-panel-open-explorer`) to `explorerItemHrefHere(currentId)`
from `@liveworkspace/account-menu/explorer-item`: liveworkspace.app's Explorer (the matching deployment's, staging's
from staging) with `?item=` and `?from=<app>`, or `/explorer` where the address is no app's. The account menu's
`ExplorerIcon`. Each app's ⋯ menu (`ExplorerHeaderMenu`) has no Open Explorer row and no `itemId` prop.

EP4c. Edit Widgets (Work Tracker 2053). `LayoutBar` with `start={{ label: 'Edit Widgets' | 'Edit', icon: PencilIcon }}`,
`hintShown`, `touch` on a sheet, `marker="data-panel-layout-bar"`. `usePanelLayout.start` copies the saved layout into
a draft; while it stands `set`, `update` and `reset` write the draft, `done` saves it (`writeStored`, only when it
differs) and `cancel` drops it. One `move`, `removeIt`, `resetIt` and `addIt` serve the menu's rows and the edit bars
(`WidgetEditBar` `onStep`, `onCross`, `onRemove`; the bar's Reset and Add Widget); while arranging a Remove or Reset
is said in the polite status with no toast. The grip's drag is Home's `usePointerDrag` with `dropPlace`, each step
`set` through `withHiddenPanel`, and a `data-drop-zone` "Drop <widget> here" over the place. Escape on the window's
capture cancels ("Left without saving.") unless Add Widget, a drag or a widget menu is open. The opener stands aside
for a press inside `[data-widget-edit-bar]` (the grip's). Both columns stand while arranging, an empty one showing
`data-empty-column`; a sheet folds each card to its bar (`FOLDED_FRAME`), puts the bar's controls in
`data-panel-edit-row` under the list and moves the focus there and back to Edit.

EP5. On a phone's sheet (`layout="sheet"`) the widgets stand in one column and the header's controls are 44 px; the
widget menu is a bottom sheet there (the shared `ContextMenu`). A phone opens no panel today (phone-apps-drawer.md),
so the sheet is the form a narrow host would draw.

EP6. Here Now: `client.itemCalls(id)` (GET /items/:id/calls) once per open item, aborted on change; a call counts when
`live`. The edit row is the every-space Dashboard's live row for the item (`useSpaceDash(null, true)`), left out when
its editor is the reader and no agent. Live Now reads the same Dashboard read, the open item left out.

EP7. Cost: the panel's own module holds the dashboard frame only. `PanelWidget`, each card module (`ItemCards`,
`MoreCards`, `LiveNowWidget`, `AddedWidget`), `WidgetEditBar` and `AddWidgetDialog` are `import()` chunks; the widget
and edit bar chunks are fetched as the panel mounts, the dialog on its first open. The widget menu is the editor's own (the workbench's
`ContextMenu`, already in every editor), drawn only while open.

## Tests

| File                                                        | Covers                                                                                                                                                                                                                                                             |
| ----------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `packages/explorer/src/panel/ExplorerPanel.test.tsx`        | no rail, This <Kind> and Share, the Inbox doors, the current card, Offline's card, returns                                                                                                                                                                         |
| `packages/explorer/src/panel/PanelDashboard.test.tsx`       | default, the header's New, Open Explorer and Edit Widgets, arranging, its draft, Cancel and Escape, the widget menu's rows, moves, Remove and Reset with Undo, keyboard and focus, This <Kind>'s menu, Customise…, Add Widget, no widgets, no Inbox, sheet, no kit |
| `packages/explorer/src/panel/PanelNew.test.tsx`             | New <Kind> before Open Explorer, not drawn without `canCreate`, creates, busy, sheet                                                                                                                                                                               |
| `packages/explorer/src/panel/panel-widgets.test.tsx`        | Comments Here, Here Now, Recent, Live Now; the layout's pure parts                                                                                                                                                                                                 |
| `packages/explorer/src/inbox-apps.test.tsx`                 | livehuddle's panel reads no Inbox; the others' Inbox link and count                                                                                                                                                                                                |
| `packages/explorer/src/explorer/home/widget-layout.test.ts` | `dropPlace`, `widgetName`                                                                                                                                                                                                                                          |

## Defaults ledger

- The panel's two columns from 34rem of panel: the 56rem popover holds two, a phone's sheet one.
- `PANEL_COLUMN_MAX` = 16: the most a column keeps, whatever is stored.
- `PANEL_NEW_BUSY_MS` = 4000: how long New reads busy when the page has not left for `/new`.

# The editors' panel: blueprint

Derived from [one-explorer.md "The editors' panel: a mini dashboard"](../one-explorer.md#the-editors-panel-a-mini-dashboard)
(Work Tracker 1858). The spec decides; this file only adds engineering precision. Paths are relative to the
repository root.

| File                                                      | Role                                                                                                                                       |
| --------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------ |
| `packages/explorer/src/panel/ExplorerPanel.tsx`           | the providers, This <Kind> (`CurrentItem` or `LocalCurrentItem`), `navigate` to the full Explorer, the scroll and the foot                 |
| `packages/explorer/src/panel/PanelDashboard.tsx`          | This <Kind>'s card, the two columns, Edit Widgets (bar, edit bars, drag, Escape, Add Widget), the phone's folded bars, what is said        |
| `packages/explorer/src/panel/PanelWidget.tsx`             | one widget by id: each card a `lazy` chunk, under a `Suspense` card of the widget's own name                                               |
| `packages/explorer/src/panel/panel-layout.ts`             | the ids, the default, `normalisePanelColumns`, names, `panelWidgetShown`, `withHiddenPanel`, the panel's own offers                        |
| `packages/explorer/src/panel/usePanelLayout.ts`           | the saved layout, the draft, Start, Done, Cancel, Reset; `panelLayoutKey(person)`                                                          |
| `packages/explorer/src/panel/PanelNew.tsx`                | New <Kind>, first in the header's slot, hidden while arranging or without `canCreate`                                                      |
| `packages/explorer/src/panel/header-slot.tsx`             | `ExplorerPanelHeaderSlot`, which each editor puts among its `headerActions`, and `usePanelHeaderSlot`                                      |
| `packages/explorer/src/panel/PanelInboxLink.tsx`          | the foot's Inbox link and its count (`inboxBadge`)                                                                                         |
| `packages/explorer/src/explorer/space-dash/ItemCards.tsx` | Comments Here (`commentsHere`), Here Now (`useLiveCall` and the every-space Dashboard's live rows), Recent                                 |
| `packages/explorer/src/explorer/home/dashboard.ts`        | the layout moves, generic over two columns (`WidgetColumns`), Home's and the panel's                                                       |
| `packages/explorer/src/explorer/home/widget-layout.ts`    | `dropPlace` and `widgetName`, Home's and the panel's                                                                                       |
| `<app>/apps/editor/components/panels/Explorer.tsx`        | each editor's MovablePanel: `ExplorerPanelHeaderSlot` first in `headerActions` (also on a phone's sheet); the foot with no rule of its own |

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

EP4. Edit Widgets: `LayoutBar` with `start` ("Edit Widgets", "Edit" on a phone), `hintShown`, and `touch` on a phone,
portalled into the header's slot (none drawn: a row of its own). Moves change a draft; Done writes it, Cancel and
Escape (taken on the window's capture, ahead of the popover's own Escape, while no drag and no Add Widget is open)
drop it; Reset puts the default in the draft. The grip's Up and Down step it, Right from the left column and Left from
the right one cross it. Each move is said in a polite status.

EP4a. New <Kind> (Work Tracker 1915): `PanelNew` (`packages/explorer/src/panel/PanelNew.tsx`), Home's
`NewItemButton` labelled `New ${kind.one}` calling `onCreate({ folderId: null, teamId: null })` as Home's hero does
(livehuddle's `APP_CREATE_VARIANTS` make it "New" with the shared `CreateMenu`). `PanelDashboard` hands it to
`LayoutBar` as `before`, which draws it first in the same portal as Edit Widgets, so it always stands to its left; it
passes none while `editing`, or when `ExplorerPanel`'s `canCreate` (default true; each editor passes whether it has a
New, `Boolean(onNew…)`) is false. Its classes are `buttonClassName({ variant: 'ghost', size: 'sm' })`, Edit Widgets'
own, plus `active:` pressed washes and `min-h-11 min-w-11` on a phone's sheet, where its words are `sr-only` (the plus alone,
`aria-label` in full). A press marks it `busy` (`aria-busy`, `aria-disabled`, presses ignored) for
`PANEL_NEW_BUSY_MS` (4000): the editors' create path is a page load to `/new`, so the page normally leaves first; if
it does not, the button comes back. No telemetry of its own: `/new`'s `Document Created` (each app's) is the event.

EP5. On a phone's sheet (`layout="sheet"`) arranging folds each widget to its bar (the widget's name as the bar's
label), This <Kind> to a bar saying "This <Kind> · Kept", and puts the bar at the foot of the panel with every
control at least 44 px; focus moves to the first of them, and back to Edit on leaving.

EP6. Here Now: `client.itemCalls(id)` (GET /items/:id/calls) once per open item, aborted on change; a call counts when
`live`. The edit row is the every-space Dashboard's live row for the item (`useSpaceDash(null, true)`), left out when
its editor is the reader and no agent. Live Now reads the same Dashboard read, the open item left out.

EP7. Cost: the panel's own module holds the dashboard frame only. `PanelWidget`, each card module (`ItemCards`,
`MoreCards`, `LiveNowWidget`, `AddedWidget`), `WidgetEditBar` and `AddWidgetDialog` are `import()` chunks; the
widget and edit-bar chunks are fetched as the panel mounts, the dialog on its first open.

## Tests

| File                                                        | Covers                                                                                                |
| ----------------------------------------------------------- | ----------------------------------------------------------------------------------------------------- |
| `packages/explorer/src/panel/ExplorerPanel.test.tsx`        | no rail, This <Kind> and Share, the Inbox doors, the current card, Offline's card, returns            |
| `packages/explorer/src/panel/PanelDashboard.test.tsx`       | default, Edit Widgets in the slot, keys, Remove, Cancel, Escape, Reset, Add Widget, no Inbox, sheet   |
| `packages/explorer/src/panel/PanelNew.test.tsx`             | New <Kind> left of Edit Widgets, hidden while arranging and without `canCreate`, creates, busy, sheet |
| `packages/explorer/src/panel/panel-widgets.test.tsx`        | Comments Here, Here Now, Recent, Live Now; the layout's pure parts                                    |
| `packages/explorer/src/inbox-apps.test.tsx`                 | livehuddle's panel reads no Inbox; the others' Inbox link and count                                   |
| `packages/explorer/src/explorer/home/widget-layout.test.ts` | `dropPlace`, `widgetName`                                                                             |

## Defaults ledger

- The panel's two columns from 34rem of panel: the 56rem popover holds two, a phone's sheet one.
- `PANEL_COLUMN_MAX` = 16: the most a column keeps, whatever is stored.
- `PANEL_NEW_BUSY_MS` = 4000: how long New reads busy when the page has not left for `/new`.

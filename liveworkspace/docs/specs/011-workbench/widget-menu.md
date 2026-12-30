# The widget menu

One menu for a widget, in every app: a liveplanner board widget and Dashboard slot
([board-widgets.md](../../../../liveplanner/docs/specs/026-plan/board-widgets.md) "The widget menu", Work Tracker 2031)
and the editors' Explorer panel's widgets
([one-explorer.md](../004-index/one-explorer.md#the-editors-panel-homes-dashboard) "The editors' panel: Home's
dashboard", Work Tracker 2039). It replaced the board's pencil, so every widget is changed where it sits, the same
way. The Explorer panel keeps **Edit Widgets** beside it as a clear way into rearranging several at once (Work Tracker
2053, owner 2026-12-29), the two making the same changes through the same code; a board keeps its + and the menu, with
no edit mode.

## The rule

1. **One copy.** The menu and what opens it live in the workbench (`components/widget-menu/`): `WidgetMenu` and
   `useWidgetMenuOpener`. liveplanner's board and Dashboard use them, and so does the Explorer panel, through
   `EXPLORER_PANEL_WIDGET_MENU` (the workbench builds on `@liveworkspace/explorer`, so each editor hands the kit to its
   `ExplorerPanel` as `widgetMenu`; the Explorer's `PanelWidgetMenuKit` is the shape it must have).
2. **What opens it.** A right-click on the widget; a touch long press (the shared `useLongPress`: a finger that moves
   lets it go, and the lift presses nothing); from the keyboard the Menu key, Shift+F10, or Enter on the widget itself
   where the host asks (`enter`, a widget in the Tab order with nothing else to press). Opened from the keyboard it
   sits under the widget, at its start. It stands aside for text being typed (the browser's copy and paste menu) and
   for a right-click something inside already took (a card's or a row's own menu). A host turns it off (`enabled`
   false, a board's Participant or Viewer) and the right-click goes on to whatever it opened before.
3. **What it holds.** A header naming the widget, then **Customise…** where the widget has something to customise,
   then the host's own groups of rows (`groups`: the panel's moves, Add Widget… and Reset Widgets), each under a
   separator, then **Remove** last under its own, styled like the rows above it (never red). A row that can't run now
   stays, greyed, so the menu keeps its shape. Every row has an icon, never one another row uses. A widget that can't
   go has no Remove (Recent in the Explorer panel).
4. **How it behaves.** It is the shared `ContextMenu`: it opens at the press, re-clamps to the window, is a bottom
   sheet on a phone, sits above popovers (the panel, More Widgets), and Escape or a press outside closes it. ArrowDown
   and ArrowUp move between its rows, wrapping. A row closes the menu, then acts. Focus goes into it when the keyboard
   opened it and back when it closes.
5. **Each change is saved at once,** and a Remove offers **Undo** (a board widget's toast, the panel's toast), so no
   edit mode, draft or Done is needed.

## In the Explorer panel

The rows of Home's dashboard as the panel draws it (Work Tracker 2057): **Move Up**, **Move Down**, **Move to Side
Column** or **Move to Main Column**, then **Add Widget…**
and **Reset Widgets**; **Customise…** for a Folder or Ask Knowledge widget opens its picker; **Remove** only on a
widget the person added, as Home's own four are never removed. This <Kind>, Comments Here and Here Now, which stand
outside the dashboard, open none. Each change is Home's too, as the two are one layout. The whole of it is in one-explorer.md.

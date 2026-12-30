// The widget menu kit every editor hands its Explorer panel (liveworkspace/docs/specs/011-workbench/widget-menu.md "In
// the Explorer panel"): the one WidgetMenu and its opener, so the panel's widgets open the same menu a liveplanner
// board widget does. @liveworkspace/explorer can't import the workbench (the workbench builds on it), so it takes them
// as `widgetMenu`, and its PanelWidgetMenuKit checks they fit.
import type { PanelWidgetMenuKit } from '@liveworkspace/explorer';
import { WidgetMenu } from './WidgetMenu';
import { useWidgetMenuOpener } from './useWidgetMenuOpener';

export const EXPLORER_PANEL_WIDGET_MENU: PanelWidgetMenuKit = {
  Menu: WidgetMenu,
  useOpener: useWidgetMenuOpener,
};

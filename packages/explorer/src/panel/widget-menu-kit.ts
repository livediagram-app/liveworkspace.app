// The widget menu the editors' panel opens on a widget (liveworkspace/docs/specs/004-index/one-explorer.md "The editors'
// panel: Home's dashboard", Work Tracker 2039): the one widget menu every app's widgets share, which lives in
// @liveworkspace/workbench (components/widget-menu, its `explorer-panel` kit). The workbench builds on this package, so
// this package can't import it: each editor hands the kit to its ExplorerPanel (`widgetMenu`), and these are the shapes
// it must have. The workbench's kit is checked against them where it is made.

import type {
  ComponentType,
  KeyboardEvent as ReactKeyboardEvent,
  MouseEvent as ReactMouseEvent,
  PointerEvent as ReactPointerEvent,
  ReactNode,
} from 'react';

export type PanelWidgetMenuPoint = { x: number; y: number };

/** How the menu was asked for: from the keyboard the focus is the person's to keep track of. */
export type PanelWidgetMenuSource = 'pointer' | 'keyboard';

export type PanelWidgetMenuRow = {
  id: string;
  label: string;
  icon: ReactNode;
  onSelect: () => void;
  disabled?: boolean;
};

export type PanelWidgetMenuProps = {
  at: PanelWidgetMenuPoint;
  title: string;
  onCustomise?: (() => void) | undefined;
  groups?: readonly (readonly PanelWidgetMenuRow[])[] | undefined;
  onRemove?: (() => void) | undefined;
  onClose: () => void;
};

export type PanelWidgetMenuOpener<K> = {
  onPointerDown: (key: K, e: ReactPointerEvent<HTMLElement>) => void;
  onContextMenu: (key: K, e: ReactMouseEvent<HTMLElement>) => void;
  onKeyDown: (key: K, e: ReactKeyboardEvent<HTMLElement>, opts?: { enter?: boolean }) => boolean;
};

export type PanelWidgetMenuKit = {
  /** The menu itself: a header naming the widget, Customise…, the panel's rows, Remove. */
  Menu: ComponentType<PanelWidgetMenuProps>;
  /** What opens it: a right-click, a touch long press, the Menu key, Shift+F10 and Enter on the widget. A hook,
   *  the same one for the life of the page. */
  useOpener: <K>(
    enabled: boolean,
    open: (
      key: K,
      at: PanelWidgetMenuPoint,
      el: HTMLElement,
      source: PanelWidgetMenuSource,
    ) => void,
  ) => PanelWidgetMenuOpener<K>;
};

// What the editors' panel asks of Home's dashboard when it draws it (liveworkspace/docs/specs/004-index/
// one-explorer.md "The editors' panel: Home's dashboard", Work Tracker 2057). The panel draws HomeDashboard itself, from
// the same saved layout; these are the only ways it may differ. Types alone, so neither loads the other's code.

import type { HTMLAttributes, ReactNode } from 'react';
import type { HomeLayout, HomeWidgetId } from '@liveworkspace/index-client';

/** The changes a widget's menu can make, the very ones Edit Layout makes. */
export type HomeDashApi = {
  /** The layout as drawn: the draft while arranging. */
  layout: HomeLayout;
  editing: boolean;
  isDefault: boolean;
  nameOf: (id: HomeWidgetId) => string;
  /** Lays a moved layout, and says where `id` went. */
  move: (id: HomeWidgetId, next: HomeLayout) => void;
  /** Takes an added widget off; outside arranging it is saved at once, with an Undo. */
  remove: (id: HomeWidgetId) => void;
  reset: () => void;
  add: () => void;
  /** Change Folder or Change Knowledgebase; null where the widget has nothing to change. */
  customise: (id: HomeWidgetId) => (() => void) | null;
};

export type HomeDashHost = {
  /** The item open in the editor: left out of everything but Pinned, as This <Kind> shows it. */
  openId: string | null;
  /** Below this many px of dashboard it is one column. */
  singleBelow: number;
  /** The header's slot Edit Layout stands in; null for a row over the widgets. */
  slot: HTMLElement | null;
  /** Edit Layout's words and icon there, and what arranging is. */
  start: { label: string; icon: ReactNode };
  hint: string;
  /** Whether it can be arranged at all (not on a phone's sheet). It can in one column too. */
  arrange: boolean;
  onEditing: (editing: boolean) => void;
  /** A widget's menu is open: Escape is the menu's, not the arranging's. */
  menuOpen: boolean;
  /** What each widget's wrapper needs to open its menu. */
  widgetProps: (id: HomeWidgetId, name: string) => HTMLAttributes<HTMLElement>;
  /** Drawn after the widgets: the open menu. */
  menu: (api: HomeDashApi) => ReactNode;
};

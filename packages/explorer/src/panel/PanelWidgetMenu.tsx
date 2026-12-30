'use client';

// A dashboard widget's menu in the editors' panel (liveworkspace/docs/specs/004-index/one-explorer.md "The editors'
// panel: Home's dashboard", Work Tracker 2039): the one widget menu every app's widgets share, which the editor hands in
// (widget-menu-kit.ts), with Customise…, the moves, Add Widget…, Reset Widgets and Remove. Every row makes Edit Layout's
// own change (HomeDashApi), so the menu holds no layout rule of its own.

import { useLayoutEffect, useState } from 'react';
import { addedWidgetOf, type HomeWidgetId } from '@liveworkspace/index-client';
import { crossWidget, placeOf, stepWidget } from '../explorer/home/dashboard';
import type { HomeDashApi } from '../explorer/home/dash-host';
import {
  AddWidgetIcon,
  MoveDownIcon,
  MoveLeftIcon,
  MoveRightIcon,
  MoveUpIcon,
  ResetIcon,
} from '../explorer/home/home-icons';
import type {
  PanelWidgetMenuKit,
  PanelWidgetMenuPoint,
  PanelWidgetMenuRow,
  PanelWidgetMenuSource,
} from './widget-menu-kit';

export type OpenWidgetMenu = {
  id: HomeWidgetId;
  at: PanelWidgetMenuPoint;
  source: PanelWidgetMenuSource;
};

export function PanelWidgetMenu({
  Menu,
  api,
  open,
  onClose,
}: {
  Menu: PanelWidgetMenuKit['Menu'];
  api: HomeDashApi;
  open: OpenWidgetMenu | null;
  onClose: () => void;
}) {
  // Where the keyboard goes once a change from a menu the keyboard opened has landed: the widget that moved, or after a
  // Remove the next one. A pointer's change leaves the focus where it is. A fresh object each time, so the same widget
  // twice still takes the focus; set in the change's own handler, so it runs once the widgets stand where it put them.
  const [focusAfter, setFocusAfter] = useState<{ id: HomeWidgetId } | null>(null);
  useLayoutEffect(() => {
    if (!focusAfter) return;
    document
      .querySelector<HTMLElement>(
        `[data-panel-dashboard] [data-widget="${CSS.escape(focusAfter.id)}"]`,
      )
      ?.focus();
  }, [focusAfter]);

  if (!open) return null;
  const { id } = open;
  const { layout } = api;
  const place = placeOf(layout, id);
  if (!place) return null;
  const after = (next: HomeWidgetId | undefined) => {
    if (open.source === 'keyboard' && next) setFocusAfter({ id: next });
  };
  const moveTo = (next: typeof layout) => () => {
    after(id);
    api.move(id, next);
  };
  const toSide = place.column === 'main';
  const moves: PanelWidgetMenuRow[] = [
    {
      id: 'up',
      label: 'Move Up',
      icon: <MoveUpIcon size={16} />,
      disabled: place.index === 0,
      onSelect: moveTo(stepWidget(layout, id, -1)),
    },
    {
      id: 'down',
      label: 'Move Down',
      icon: <MoveDownIcon size={16} />,
      disabled: place.index === place.size - 1,
      onSelect: moveTo(stepWidget(layout, id, 1)),
    },
    {
      id: 'cross',
      label: toSide ? 'Move to Side Column' : 'Move to Main Column',
      icon: toSide ? <MoveRightIcon size={16} /> : <MoveLeftIcon size={16} />,
      onSelect: moveTo(crossWidget(layout, id)),
    },
  ];
  const whole: PanelWidgetMenuRow[] = [
    { id: 'add', label: 'Add Widget…', icon: <AddWidgetIcon size={16} />, onSelect: api.add },
    {
      id: 'reset',
      label: 'Reset Widgets',
      icon: <ResetIcon size={16} />,
      onSelect: api.reset,
      disabled: api.isDefault,
    },
  ];
  const order = [...layout.main, ...layout.side];
  const index = order.indexOf(id);
  return (
    <Menu
      at={open.at}
      title={api.nameOf(id)}
      onCustomise={api.customise(id) ?? undefined}
      groups={[moves, whole]}
      onRemove={
        addedWidgetOf(id)
          ? () => {
              after(order[index + 1] ?? order[index - 1]);
              api.remove(id);
            }
          : undefined
      }
      onClose={onClose}
    />
  );
}

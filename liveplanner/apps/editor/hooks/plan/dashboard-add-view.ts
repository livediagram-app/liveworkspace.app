// A plan view added to a Dashboard tab from outside it (docs/specs/026-plan/forecast.md "Add to Dashboard"): a new
// full-width row at the dashboard's foot holding the view, or a new Dashboard tab of that one row. Pure, so the hook
// (usePlanTabActions.addViewToDashboard) only commits.
import {
  DASHBOARD_ROWS_MAX,
  createShape,
  readDashboard,
  type Element,
  type PlanViewRef,
  type Tab,
} from '@liveplanner/project';
import { planViewSize } from '@liveplanner/items';

// A Forecast row's height: room for its answer and its chart.
export const DASHBOARD_VIEW_ROW_H = 360;

// A plan view element for a slot, with its own settings: placed out of sight under the page (the slot draws it).
export function dashboardViewElementOf(planView: PlanViewRef): Element {
  return { ...createShape('plan-view', 0, 0), planView, ...planViewSize(planView.view) };
}

// The Dashboard tabs a view can be added to: not locked, with room for a row.
export function dashboardsTakingRows(tabs: readonly Tab[]): Tab[] {
  return tabs.filter(
    (t) =>
      t.kind === 'dashboard' &&
      !t.locked &&
      (readDashboard(t.dashboard)?.rows.length ?? 0) < DASHBOARD_ROWS_MAX,
  );
}

// `tab` with `el` in a new full-width row at its dashboard's foot, or null when it takes no row (locked, full, or not
// a Dashboard tab).
export function withViewRow(tab: Tab, el: Element, id: () => string): Tab | null {
  if (!dashboardsTakingRows([tab]).length) return null;
  const layout = readDashboard(tab.dashboard) ?? { rows: [] };
  return {
    ...tab,
    elements: [...tab.elements, el],
    dashboard: {
      ...layout,
      rows: [
        ...layout.rows,
        {
          id: id(),
          height: DASHBOARD_VIEW_ROW_H,
          slots: [{ id: id(), span: 12, content: { type: 'element', elementId: el.id } }],
        },
      ],
    },
  };
}

// A new Dashboard tab named `name` holding `el` in one full-width row.
export function newViewDashboard(name: string, el: Element, id: () => string): Tab {
  return {
    id: id(),
    name,
    kind: 'dashboard',
    elements: [el],
    defaultTextSize: 'sm',
    dashboard: {
      rows: [
        {
          id: id(),
          height: DASHBOARD_VIEW_ROW_H,
          slots: [{ id: id(), span: 12, content: { type: 'element', elementId: el.id } }],
        },
      ],
    },
  };
}

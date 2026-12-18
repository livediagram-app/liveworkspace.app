// @vitest-environment jsdom
// docs/specs/026-plan/forecast.md "Add to Dashboard": a Forecast added in a new full-width row at the foot of a
// Dashboard tab, or on a new Dashboard tab after the open one; a locked or full dashboard takes none.
import { renderHook } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { DASHBOARD_ROWS_MAX, newDashboard, type PlanViewRef, type Tab } from '@liveplanner/project';
import { usePlanTabActions } from './usePlanTabActions';
import { dashboardsTakingRows, DASHBOARD_VIEW_ROW_H } from './dashboard-add-view';

const track = vi.hoisted(() => vi.fn());
vi.mock('@/lib/telemetry', () => ({ track }));

const ids = () => {
  let n = 0;
  return () => `id${++n}`;
};
const VIEW: PlanViewRef = { view: 'forecast', forecast: { scope: 'board', board: 'b1' } };

function setup(extra: Partial<Tab> = {}) {
  let tabs: Tab[] = [
    { id: 'a', name: 'Sprint', kind: 'board', elements: [] } as Tab,
    {
      id: 'd',
      name: 'Overview',
      kind: 'dashboard',
      elements: [],
      dashboard: newDashboard(ids()),
      ...extra,
    } as Tab,
  ];
  const write = (map: (ts: Tab[]) => Tab[]) => {
    tabs = map(tabs);
  };
  const markTabLoaded = vi.fn();
  const { result } = renderHook(() =>
    usePlanTabActions({
      activeId: 'a',
      commitTabs: write,
      tickTabs: write,
      readTabs: () => tabs,
      markTabLoaded,
    }),
  );
  return { result, tabs: () => tabs, markTabLoaded };
}

describe('Add to Dashboard', () => {
  it("puts the view in a new full-width row at a dashboard's foot, one step", () => {
    const { result, tabs } = setup();
    expect(result.current.addViewToDashboard(VIEW, 'd', 'Forecast')).toBe('d');
    const dash = tabs()[1]!;
    const row = dash.dashboard!.rows.at(-1)!;
    expect(dash.dashboard!.rows).toHaveLength(3);
    expect(row.height).toBe(DASHBOARD_VIEW_ROW_H);
    expect(row.slots).toHaveLength(1);
    expect(row.slots[0]!.span).toBe(12);
    const el = dash.elements[0]!;
    expect(row.slots[0]!.content).toEqual({ type: 'element', elementId: el.id });
    expect((el as { planView?: PlanViewRef }).planView).toEqual(VIEW);
    expect(track).toHaveBeenCalledWith('Plan', 'Created', 'ForecastWidget');
  });

  it('makes a new Dashboard tab after the open one', () => {
    const { result, tabs, markTabLoaded } = setup();
    const id = result.current.addViewToDashboard(VIEW, null, 'Forecast');
    const made = tabs()[1]!;
    expect(made.id).toBe(id);
    expect(made).toMatchObject({ name: 'Forecast', kind: 'dashboard' });
    expect(made.dashboard!.rows).toHaveLength(1);
    expect(tabs()).toHaveLength(3);
    expect(markTabLoaded).toHaveBeenCalledWith(id);
  });

  it('refuses a locked dashboard, a full one, a tab that is not one, or one that is gone', () => {
    for (const extra of [
      { locked: true },
      {
        dashboard: {
          rows: Array.from({ length: DASHBOARD_ROWS_MAX }, (_, i) => ({
            id: `r${i}`,
            height: 200,
            slots: [{ id: `s${i}`, span: 12 }],
          })),
        },
      },
    ]) {
      const { result, tabs } = setup(extra as Partial<Tab>);
      const before = tabs();
      expect(result.current.addViewToDashboard(VIEW, 'd', 'Forecast')).toBeNull();
      expect(tabs()).toBe(before);
      expect(dashboardsTakingRows(before)).toEqual([]);
    }
    const { result } = setup();
    expect(result.current.addViewToDashboard(VIEW, 'a', 'Forecast')).toBeNull();
    expect(result.current.addViewToDashboard(VIEW, 'gone', 'Forecast')).toBeNull();
  });

  it('starts a dashboard with no layout yet at its first row', () => {
    const { result, tabs } = setup({ dashboard: undefined });
    result.current.addViewToDashboard(VIEW, 'd', 'Forecast');
    expect(tabs()[1]!.dashboard!.rows).toHaveLength(1);
  });
});

import { describe, expect, it } from 'vitest';
import { ITEM_TYPES } from '@liveplanner/items';
import { fakeApi } from '../testing/fake-api';
import { dashboardTabKind, projectDashboard } from './project-dashboard';

// What a Dashboard can show of a tab, and a dashboard named against a plan (docs/specs/026-plan/plan-agents.md
// "Making a dashboard").
describe('dashboardTabKind', () => {
  it('reads a Board or Sheet tab, or a tab holding one, and nothing else', () => {
    expect(dashboardTabKind({ kind: 'board' })).toBe('board');
    expect(dashboardTabKind({ kind: 'sheet' })).toBe('sheet');
    expect(dashboardTabKind({ kind: 'dashboard' })).toBeNull();
    const board = { type: 'shape', shape: 'plan-board' } as never;
    const sheet = { type: 'shape', shape: 'plan-sheet' } as never;
    expect(dashboardTabKind({ kind: 'diagram', elements: [board] })).toBe('board');
    expect(dashboardTabKind({ elements: [sheet] })).toBe('sheet');
  });
});

describe('projectDashboard', () => {
  const P = 'p1';
  const routes = (plan: boolean) => ({
    [`/projects/${P}`]: {
      project: {
        id: P,
        tabs: [
          { id: 'tb', name: 'Board', orderIndex: 1 },
          { id: 'ts', name: 'Costs' },
          { id: 'tx', name: 'Gone', orderIndex: 2 },
        ],
      },
    },
    [`/projects/${P}/tabs/tb`]: { tab: { id: 'tb', kind: 'board', elements: [] } },
    [`/projects/${P}/tabs/ts`]: { tab: { id: 'ts', kind: 'sheet', elements: [] } },
    ...(plan
      ? {
          [`/projects/${P}/items`]: { items: [], rev: 1 },
          [`/projects/${P}/plan`]: { boards: [], statuses: [], types: ITEM_TYPES },
        }
      : {}),
  });

  it('names the tabs it shows, reading each, a tab it cannot read showing nothing', async () => {
    const resolved = await projectDashboard(fakeApi(routes(true)), P, { tabs: 'every' });
    expect(resolved.ok).toBe(true);
    const named = await projectDashboard(fakeApi(routes(false)), P, { tabs: ['Gone'] });
    expect(named).toMatchObject({ ok: false, message: expect.stringContaining('Costs, Board') });
  });
});

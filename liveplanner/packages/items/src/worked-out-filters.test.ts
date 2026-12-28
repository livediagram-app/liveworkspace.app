import { describe, expect, it } from 'vitest';
import { projectBoard, type PlanBoardSetup } from './board';
import { calculatedValue, childIndexFor, donePhase } from './calculated-fields';
import { searchCards, searchFilterLabel, searchValues } from './card-search';
import { forecastScope } from './forecast-scope';
import type { ItemTypeDef } from './item-types';
import { ITEM_TYPES } from './item-types';
import { breakdownModel } from './plan-view-charts';
import { ganttLanes } from './plan-view-gantt';
import type { StatusPhase } from './plan-views';
import { item } from './test-items';

// A filter, a chart's row and a Gantt's lane by a field worked out from other cards read the value the card shows
// (docs/specs/026-plan/item-types.md "Rollup and Lookup fields", Filters).
const TYPES: ItemTypeDef[] = ITEM_TYPES.map((t) =>
  t.id === 'project'
    ? {
        ...t,
        fields: [...t.fields, 'f-done', 'f-kids'],
        custom: [
          ...((t as ItemTypeDef).custom ?? []),
          {
            id: 'f-done',
            label: 'Tasks Done',
            kind: 'calculated',
            calculation: 'rollup',
            aggregate: 'countDone',
          },
          {
            id: 'f-kids',
            label: 'Tasks',
            kind: 'calculated',
            calculation: 'rollup',
            aggregate: 'count',
          },
        ],
      }
    : t,
);
const project = (fields: Record<string, string>) => ({ ...item(fields), type: 'project' });
const phases = new Map<string, StatusPhase>([
  ['todo', 'todo'],
  ['done', 'done'],
]);
const isDone = donePhase(phases);
const launch = project({ title: 'Launch', status: 'todo' });
const site = project({ title: 'Site', status: 'todo' });
const all = new Map(
  [
    launch,
    site,
    item({ title: 'Write', parent: launch.id, status: 'done' }),
    { ...item({ title: 'Print', parent: launch.id, status: 'done' }), archivedAt: 5 },
    item({ title: 'Draw', parent: site.id, status: 'todo' }),
  ].map((c) => [c.id, c]),
);
const TWO_DONE = { by: 'field' as const, field: 'f-done', key: 'f:2' };
const setup: PlanBoardSetup = {
  title: 'Board',
  columns: [
    { id: 'a', name: 'To do', status: 'todo' },
    { id: 'b', name: 'Done', status: 'done', done: true },
  ],
  swimlaneBy: 'none',
} as never;
const lookup = { all, isDone };

describe('filters by a worked-out field', () => {
  it('shows two done on the card itself, its archived task counted', () => {
    const field = TYPES.find((t) => t.id === 'project')!.custom!.find((c) => c.id === 'f-done')!;
    const type = TYPES.find((t) => t.id === 'project')!;
    expect(
      calculatedValue(field, launch, childIndexFor(all, TYPES), isDone, {
        type,
        items: all,
        types: TYPES,
      }),
    ).toBe(2);
  });

  it('a board’s Filter keeps the card', () => {
    const board = projectBoard(setup, all, { filters: [TWO_DONE] }, TYPES, undefined, isDone);
    expect(board.columns.flatMap((c) => c.lanes.flatMap((l) => l.items.map((i) => i.id)))).toEqual([
      launch.id,
    ]);
  });

  it('Card Search over Project cards alone offers, names and finds it', () => {
    const projects = [launch, site];
    const values = searchValues(
      projects,
      { by: 'field', field: 'f-done' },
      TYPES,
      undefined,
      projects,
      lookup,
    );
    expect(values.map((v) => [v.key, v.label, v.count])).toEqual([
      ['f:0', '0', 1],
      ['f:2', '2', 1],
    ]);
    expect(searchCards(projects, [TWO_DONE], TYPES, undefined, lookup).map((c) => c.id)).toEqual([
      launch.id,
    ]);
    expect(searchFilterLabel(TWO_DONE, projects, TYPES, undefined, lookup)).toEqual({
      field: 'Tasks Done',
      value: '2',
    });
  });

  it('a forecast of the board’s filter covers it', () => {
    const scope = forecastScope({
      scope: 'filter',
      board: 'b',
      boards: [{ elementId: 'b', setup }],
      items: all,
      types: TYPES,
      phases,
      quick: { filters: [TWO_DONE] },
    });
    expect(scope.open).toBe(1);
  });

  it('Cards by Field and a Gantt’s swimlanes put it in its row', () => {
    const model = breakdownModel(
      [launch, site],
      phases,
      { by: 'field', field: 'f-done' },
      TYPES,
      undefined,
      all,
    );
    expect(model.rows.map((r) => [r.label, r.total])).toEqual([
      ['0', 1],
      ['2', 1],
    ]);
    const rows = [launch, site].map((c) => ({ item: c })) as never;
    const lanes = ganttLanes(rows, 'field', 'f-done', all, TYPES, undefined, isDone);
    expect(lanes.map((l) => l.lane?.label)).toEqual(['0', '2']);
  });
});

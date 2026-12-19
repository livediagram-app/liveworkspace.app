import { describe, expect, it } from 'vitest';
import { chartPresets } from './PlanViewConfigure';

// docs/specs/026-plan/configure.md "Chart presets": groupings its card types can show, a Gantt's swimlanes, else none.
const type = (...fields: string[]) => ({ fields });

describe('chartPresets', () => {
  it('offers nothing to a chart that neither groups nor has swimlanes', () => {
    expect(chartPresets(null, [type('assignee')])).toEqual([]);
  });

  it('offers a grouping chart only what its card types hold', () => {
    expect(chartPresets('grouping', [type('assignee')]).map((p) => p.id)).toEqual(['people']);
    expect(chartPresets('grouping', [type('assignee'), type('priority')]).map((p) => p.id)).toEqual(
      ['people', 'priority', 'types'],
    );
  });

  it('offers a Gantt chart No Swimlanes first, always', () => {
    expect(chartPresets('lanes', [type('due')]).map((p) => p.id)).toEqual(['none']);
    expect(chartPresets('lanes', [type('priority')]).map((p) => [p.id, p.by, p.art])).toEqual([
      ['none', 'none', 'simple'],
      ['priority', 'priority', 'priority-lanes'],
    ]);
  });
});

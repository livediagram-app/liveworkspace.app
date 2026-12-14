import { describe, expect, it } from 'vitest';
import { RETIRED_KINDS as PROJECT_RETIRED_KINDS } from '@liveplanner/project';
import { ELEMENT_FIELD_NAMES } from '@liveplanner/project';
import { estimateTokens } from '@liveplanner/project-views';
import {
  addableKinds,
  elementFormatText,
  elementKindsText,
  SCHEMA_KIND_MAX_TOKENS,
} from './element-format';
import {
  isPlanElementKind,
  PLAN_COMMON_FIELDS,
  PLAN_ELEMENT_KINDS,
  PLAN_KIND_FIELDS,
  PLAN_VIEW_FORMAT,
} from './plan-elements';

// The diagram kinds Plan has no (docs/specs/009-elements/README.md), as a stored tab may still name them.
const RETIRED_KINDS = [...PROJECT_RETIRED_KINDS];
import { parseEditOperations } from './parse';

describe('the element format', () => {
  it('lists the kinds a Plan tab holds, and no diagram kind', () => {
    const text = elementKindsText();
    expect(addableKinds()).toEqual([
      'plan-board',
      'plan-sheet',
      'plan-view',
      'bar-chart',
      'line-chart',
      'pie-chart',
    ]);
    for (const kind of addableKinds()) expect(text).toContain(`  ${kind}: `);
    for (const word of ['sticky', 'arrow', 'sankey', 'square', 'connect'])
      expect(text).not.toContain(word);
  });

  it('offers, describes and takes no retired diagram kind', () => {
    const text = elementKindsText();
    for (const kind of RETIRED_KINDS) {
      expect(PLAN_ELEMENT_KINDS, kind).not.toContain(kind);
      expect(isPlanElementKind(kind), kind).toBe(false);
      expect(elementFormatText(kind), kind).toBeNull();
      expect(text, kind).not.toMatch(new RegExp(`^  ${kind}:`, 'm'));
    }
  });

  it('keeps every kind within its budget', () => {
    for (const kind of addableKinds())
      expect(estimateTokens(elementFormatText(kind)!), kind).toBeLessThanOrEqual(
        SCHEMA_KIND_MAX_TOKENS,
      );
  });

  it("gives a kind its add form and its own fields, a closed field's values included", () => {
    const view = elementFormatText('plan-view')!;
    expect(view).toMatch(/^plan-view: a Dashboard's metric or chart/);
    expect(view).toContain('{"op":"add","element":{"type":"shape","shape":"plan-view",…}}');
    expect(view).toContain('planView textSize (sm|md|lg');
    expect(view).toContain('x y width height label locked');
    expect(elementFormatText('bar-chart')).toContain('chartSource { "sheetId", "range" }');
  });

  // docs/specs/026-plan/plan-agents.md "Making a dashboard": the view ids and a flow chart's range, for agents.
  it("names a plan view's ids and a flow chart's range, on the plan view alone", () => {
    const view = elementFormatText('plan-view')!;
    expect(view).toContain(PLAN_VIEW_FORMAT);
    for (const id of ['metric:count', 'gantt', 'cycle-time', 'throughput', 'cumulative-flow'])
      expect(view).toContain(id);
    expect(view).not.toContain('status-mix');
    expect(view).toContain('"rangeDays", 14, 30 (the default), 90, 180');
    expect(elementFormatText('bar-chart')).not.toContain('rangeDays');
  });

  it('knows nothing of a kind no tab holds', () => {
    for (const kind of ['rectangle', 'square', 'sticky', 'arrow', 'sankey'])
      expect(elementFormatText(kind)).toBeNull();
  });

  it('names only stored shape fields, so the lists cannot drift', () => {
    const stored = new Set<string>(ELEMENT_FIELD_NAMES.shape);
    for (const field of [...PLAN_COMMON_FIELDS, ...Object.values(PLAN_KIND_FIELDS).flat()])
      expect(stored.has(field), field).toBe(true);
  });

  it('teaches an add form the parser reads', () => {
    const line = '{"op":"add","element":{"type":"shape","shape":"plan-view"}}';
    expect(parseEditOperations(line)).toHaveProperty('operations');
  });
});

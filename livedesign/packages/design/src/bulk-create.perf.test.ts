// Bulk Create at its cap (docs/specs/007-editor/blueprints/bulk-create.md "Performance and limits"): 500 pages of 20
// elements each planned, built and put in one tab edit within a CPU budget.
import { cpuBudgetMs, cpuMsOf } from '@liveworkspace/vitest-config/cpu-time';
import { describe, expect, it } from 'vitest';
import { BULK_ROWS_MAX } from './bulk-data';
import {
  bulkFieldSet,
  bulkFieldsOf,
  bulkPageElements,
  bulkPlan,
  bulkRowValues,
  bulkTargets,
  withBulkPages,
} from './bulk-create';
import { layOutPages, pagesOf, type Page } from './page';
import type { Element, Tab } from './index';

describe('Bulk Create at 500 rows', () => {
  it('plans, builds and adds 500 pages of 20 elements fast', () => {
    const page: Page = { id: 'p1', orientation: 'portrait' };
    const r = layOutPages([page])[0]!.rect;
    const elements: Element[] = Array.from(
      { length: 20 },
      (_, i) =>
        ({
          id: `e${i}`,
          type: 'text',
          x: r.x + 20,
          y: r.y + 20 + i * 30,
          width: 300,
          height: 24,
          label: `L${i}`,
        }) as Element,
    );
    let tab: Tab = { id: 't', name: 'T', pages: [page], elements };
    const set = bulkFieldSet(tab, 'p1', 'e0', 'Name');
    if ('tab' in set) tab = set.tab;
    const rows = Array.from({ length: BULK_ROWS_MAX }, (_, i) => [`Person ${i}`]);
    let out: Tab = tab;
    let n = 0;
    const ms = cpuMsOf(() => {
      const plan = bulkPlan(
        tab,
        'p1',
        rows.map((row) => row[0]!),
        () => `m${n++}`,
      );
      if ('refused' in plan) throw new Error(plan.refused);
      const fields = bulkFieldsOf(tab, 'p1');
      const targets = bulkTargets(tab, 'p1');
      const made = rows.map(
        (row, i) =>
          bulkPageElements(
            plan,
            plan.made[i]!,
            bulkRowValues(fields, targets, ['Name'], row, new Map()),
          ).elements,
      );
      out = withBulkPages(tab, plan, made);
    });
    expect(pagesOf(out)).toHaveLength(BULK_ROWS_MAX + 1);
    expect(out.elements).toHaveLength(20 * (BULK_ROWS_MAX + 1));
    expect(ms).toBeLessThan(cpuBudgetMs(400));
  });
});

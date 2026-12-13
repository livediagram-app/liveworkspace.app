import { describe, expect, it } from 'vitest';
import type { Element, ShapeElement } from '@livedocuments/document';
import { PAGE_LAYOUTS, type PageLayout } from '@livedocuments/templates';

// docs/specs/007-editor/pages-mode.md "Layouts": Project Plan, filed under Time. (The Steps layouts were rebuilt for
// Work Tracker 1745; their tests are page-layouts-set-steps.test.ts in the templates package.)
const TALL = { x: 0, y: 0, width: 682, height: 1011 };
const WIDE = { x: 0, y: 0, width: 1011, height: 682 };

const layout = (id: string): PageLayout => {
  const l = PAGE_LAYOUTS.find((p) => p.id === id);
  if (!l) throw new Error(`no layout ${id}`);
  return l;
};
const shapes = (els: Element[], kind: string) =>
  els.filter((e): e is ShapeElement => e.type === 'shape' && e.shape === kind);
const labelled = (els: Element[], label: string) =>
  els.filter((e) => 'label' in e && e.label === label);

describe('Project Plan', () => {
  it('is filed under Time', () => {
    expect(layout('project-plan').category).toBe('time');
  });

  it('draws a progress bar per workstream, a launch diamond and today', () => {
    for (const box of [WIDE, TALL]) {
      const els = layout('project-plan').build(box);
      expect(shapes(els, 'progress-bar')).toHaveLength(5);
      expect(shapes(els, 'diamond')).toHaveLength(1);
      expect(labelled(els, 'Today')).toHaveLength(1);
    }
    // The summary: a ring beside the chart on a wide page, a stat row under it on a tall one.
    expect(shapes(layout('project-plan').build(WIDE), 'progress-ring')).toHaveLength(1);
    expect(shapes(layout('project-plan').build(TALL), 'stat-row')).toHaveLength(1);
  });
});

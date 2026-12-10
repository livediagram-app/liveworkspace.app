// @vitest-environment jsdom
// Compare Versions on a 500-element tab (docs/specs/013-workspace/compare-versions.md "Speed"; blueprint CV24): the
// diff, its entries and the picture for a pair of points within one budget, fastest of five after warm-up.
import { describe, expect, it } from 'vitest';
import { cpuBudgetMs, cpuMsOf } from '@liveworkspace/vitest-config/cpu-time';
import { compareEntries } from './compare-model';
import { comparePicture } from './compare-picture';
import { large } from './__fixtures__/compare-tabs';

// One pair of points drawn: the entries, then the picture with its ghosts.
const COMPARE_BUDGET_MS = 32;

const { from, to } = large();

function work() {
  const entries = compareEntries(from, to);
  const removed = new Set(entries.filter((e) => e.op === '-').map((e) => e.id));
  comparePicture(from, to, removed);
  return entries.length;
}

describe('Compare Versions on a 500-element tab', () => {
  it('reads and draws a pair of points within budget', () => {
    expect(from.elements).toHaveLength(500);
    // 5 removed, 5 added, 40 changed among the first 50 shapes, and the arrows on the moved and resized ones.
    expect(work()).toBeGreaterThanOrEqual(50);
    for (let i = 0; i < 3; i++) work();
    let fastest = Infinity;
    for (let i = 0; i < 5; i++) fastest = Math.min(fastest, cpuMsOf(work));
    if (process.env.PERF_LOG) console.log(`compare 500 ${fastest.toFixed(2)} ms`);
    expect(fastest).toBeLessThan(cpuBudgetMs(COMPARE_BUDGET_MS));
  });
});

import { describe, expect, it } from 'vitest';
import type { Element, Tab } from '@livediagram/document';
import { cpuBudgetMs, cpuLeastMsOf, cpuMsOf } from '@liveworkspace/vitest-config/cpu-time';
import { DEFAULT_FIND_OPTIONS } from '@liveworkspace/workbench/lib/find/find-text';
import { card, rich, shape, sticky, tab, table } from './find-replace-fixture';
import { replaceMatches } from './find-replace-apply';
import { findReplaceMatches } from './find-replace-search';

// docs/specs/007-editor/find-and-replace.md "Performance": a diagram of 10 tabs and 1,000+ elements on each is
// searched within a frame's work, and Replace All over all of it is one quick pass.

function element(t: number, i: number): Element {
  const id = `t${t}e${i}`;
  switch (i % 5) {
    case 0:
      return shape(id, `Payment service ${i}`, { note: 'owned by payments' });
    case 1:
      return rich(id, [{ text: 'Pay', bold: true }, { text: `ment queue ${i}` }]);
    case 2:
      return sticky(id, `Ask payments about ${i}`);
    case 3:
      return card(id, 'Payments', 'Team', `Card ${i}`);
    default:
      return table(id, [
        ['Service', 'Owner'],
        [`svc ${i}`, 'payments'],
      ]);
  }
}

function bigDiagram(): Tab[] {
  return Array.from({ length: 10 }, (_, t) =>
    tab(
      `t${t}`,
      Array.from({ length: 1_000 }, (_, i) => element(t, i)),
    ),
  );
}

describe('Find & Replace speed', () => {
  it('searches 10 tabs of 1,000 elements within budget, the first time and after', () => {
    const tabs = bigDiagram();
    let found = 0;
    // The first search reads every tab's texts.
    const first = cpuMsOf(() => {
      found = findReplaceMatches(tabs, 'payment', DEFAULT_FIND_OPTIONS).matches.length;
    });
    expect(found).toBe(5_000);
    expect(first).toBeLessThan(cpuBudgetMs(150));
    // Each keystroke after reads the kept texts.
    const again = cpuLeastMsOf(() => {
      findReplaceMatches(tabs, 'payments', DEFAULT_FIND_OPTIONS);
    });
    expect(again).toBeLessThan(cpuBudgetMs(50));
  });

  it('replaces every match on 10 tabs of 1,000 elements in one pass within budget', () => {
    const tabs = bigDiagram();
    const { matches } = findReplaceMatches(tabs, 'pay', DEFAULT_FIND_OPTIONS, Infinity);
    let replaced = 0;
    const ms = cpuMsOf(() => {
      replaced = replaceMatches(tabs, matches, 'bill').count;
    });
    expect(replaced).toBe(matches.length);
    expect(ms).toBeLessThan(cpuBudgetMs(150));
  });
});

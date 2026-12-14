import { describe, expect, it } from 'vitest';
import {
  cpuBudgetMs,
  cpuInputGrowthRatio,
  cpuLeastMsOf,
  cpuRatioCeiling,
} from '@liveworkspace/vitest-config/cpu-time';
import { blankQuotedAndComments } from './sql-blank';

// Four times the input, under eight times the CPU; a quadratic pass reads sixteen.
const RATIO_CEILING = cpuRatioCeiling(8);

describe('blankQuotedAndComments', () => {
  it('blanks quoted strings and comments, and keeps the rest', () => {
    expect(blankQuotedAndComments('SELECT \'a UNION b\', "x""y" FROM t')).toBe(
      'SELECT  ,   FROM t',
    );
    expect(blankQuotedAndComments("WHERE a = 'it''s' AND b LIKE ?")).toBe(
      'WHERE a =   AND b LIKE ?',
    );
    expect(blankQuotedAndComments('a -- LIKE ?\nb /* UNION */ c')).toBe('a  \nb   c');
    expect(blankQuotedAndComments('a - b / c * d')).toBe('a - b / c * d');
  });

  it('runs an unclosed quote or comment to the end', () => {
    expect(blankQuotedAndComments("a 'open")).toBe('a  ');
    expect(blankQuotedAndComments('a /* open')).toBe('a  ');
    expect(blankQuotedAndComments('a -- open')).toBe('a  ');
  });

  // CodeQL js/polynomial-redos (alert 241): the regex this replaced backtracked on '/*' and 'a/*' repeated. Four
  // times the input must stay under eight times the cost, and well inside a budget. Each size was timed once, one
  // after the other, and the ratio read under coverage too, where it failed CI (2026-12-11): the ratio is now the
  // fastest of samples of one length taken in turns (cpuInputGrowthRatio), its ceiling unbounded under coverage
  // and held in vitest-budgets' plain rerun (docs/ci.md "Speed budgets"). A quadratic pass still reads sixteen.
  it('stays linear on the inputs a backtracking pattern chokes on', () => {
    const worst = [
      (n: number) => `/*${'a/*'.repeat(n)}`,
      (n: number) => `'${"''".repeat(n)}`,
      (n: number) => `${'-'.repeat(n)}`,
    ];
    for (const make of worst) {
      const large = make(100_000);
      const ratio = cpuInputGrowthRatio(blankQuotedAndComments, make(25_000), large, {
        scale: 4,
        ceiling: RATIO_CEILING,
      });
      expect(ratio, large.slice(0, 6)).toBeLessThan(RATIO_CEILING);
      expect(cpuLeastMsOf(() => blankQuotedAndComments(large))).toBeLessThan(cpuBudgetMs(50));
    }
  });
});

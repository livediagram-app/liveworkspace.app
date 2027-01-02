import { describe, expect, it } from 'vitest';
import { COMPARED_TOOLS, comparisonProblems } from '@liveworkspace/comparisons';
import { COMPARISONS } from './alternatives';

const LIST = COMPARISONS.alternatives;

describe('the comparisons', () => {
  it('hold everything every page needs', () => {
    expect(comparisonProblems(COMPARISONS)).toEqual([]);
  });

  it('are the tools liveworkspace.app lists, in the same order', () => {
    expect(COMPARED_TOOLS.livemanage.map(({ slug, name }) => ({ slug, name }))).toEqual(
      LIST.map(({ slug, name }) => ({ slug, name })),
    );
  });

  it('state no competitor price or number', () => {
    for (const alt of LIST) {
      for (const text of [...alt.rows.map((r) => r.them), ...alt.themBest])
        expect(text, alt.slug).not.toMatch(/[$€£]|\d/);
    }
  });

  it('call no one the best or the worst of anything', () => {
    expect(JSON.stringify(LIST)).not.toMatch(/\b(?:best|worst|fastest|leading|unbeatable)\b/i);
  });

  it('say there is no importer', () => {
    for (const alt of LIST) {
      const move = alt.faqs.find((f) => f.q.startsWith('Can I move my'));
      expect(move?.a, alt.slug).toContain(`There is no ${alt.name} importer`);
    }
  });

  it('answer on every page whether the person is told', () => {
    for (const alt of LIST)
      expect(
        alt.faqs.some((f) => f.a.includes('livemanage doesn’t tell them')),
        alt.slug,
      ).toBe(true);
  });
});

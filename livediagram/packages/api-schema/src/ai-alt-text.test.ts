import { describe, expect, it } from 'vitest';
import { AI_ALT_TEXT_MAX, altTextOf } from './ai-alt-text';

describe('altTextOf', () => {
  it('keeps one line and drops wrapping quotes', () => {
    expect(altTextOf('  "A bar chart\n of sales by month."  ')).toBe(
      'A bar chart of sales by month.',
    );
    expect(altTextOf('“Orders flow to billing.”')).toBe('Orders flow to billing.');
    expect(altTextOf('"')).toBe('"');
  });

  it('cuts a long answer between words', () => {
    const long = `${'word '.repeat(80)}end`;
    const out = altTextOf(long);
    expect(out.length).toBeLessThanOrEqual(AI_ALT_TEXT_MAX + 1);
    expect(out.endsWith('word…')).toBe(true);
    expect(altTextOf('x'.repeat(400))).toHaveLength(AI_ALT_TEXT_MAX + 1);
  });
});

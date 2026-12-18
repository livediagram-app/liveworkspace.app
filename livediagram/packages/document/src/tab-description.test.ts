import { describe, expect, it } from 'vitest';
import type { Tab } from './tab-type';
import { cleanTabDescription, TAB_DESCRIPTION_MAX, withTabDescription } from './tab-description';

describe('tab description', () => {
  it('cleans to one trimmed line within its bound', () => {
    expect(cleanTabDescription('  Orders\n flow to\tthe bus  ')).toBe('Orders flow to the bus');
    expect(cleanTabDescription('x'.repeat(TAB_DESCRIPTION_MAX + 40))).toHaveLength(
      TAB_DESCRIPTION_MAX,
    );
  });

  it('sets, keeps and clears the field', () => {
    const tab: Pick<Tab, 'id' | 'description'> = { id: 't' };
    const set = withTabDescription(tab, ' A flow of orders ');
    expect(set.description).toBe('A flow of orders');
    expect(withTabDescription(set, 'A flow of orders')).toBe(set);
    const cleared = withTabDescription(set, '   ');
    expect('description' in cleared).toBe(false);
    expect(withTabDescription(tab, '')).toBe(tab);
  });
});

import { describe, expect, it } from 'vitest';
import { defaultTabOf, tabIdNamed } from './tab-named';

const TABS = [
  { id: 't1', name: 'Overview' },
  { id: 't2', name: 'Roadmap' },
  { id: 't3', name: 'Notes' },
  { id: 't4', name: 'notes ' },
];

describe('defaultTabOf', () => {
  it('is the first tab reached, past a connected one, which is the default only with no other', () => {
    type Listed = { id: string; outOfScope?: boolean; connection?: unknown };
    const hidden: Listed = { id: 'a', outOfScope: true };
    const connected: Listed = { id: 'b', connection: { id: 'c1' } };
    expect(defaultTabOf([hidden, connected, { id: 'c' } as Listed])?.id).toBe('c');
    expect(defaultTabOf([hidden, connected])?.id).toBe('b');
    expect(defaultTabOf([hidden])).toBeUndefined();
  });
});

describe('tabIdNamed', () => {
  it('reads an id as itself, even when a tab is named like it', () => {
    expect(tabIdNamed(TABS, 't2')).toBe('t2');
    expect(tabIdNamed([...TABS, { id: 't5', name: 't1' }], 't1')).toBe('t1');
  });

  it('reads a name one tab alone has, in any case', () => {
    expect(tabIdNamed(TABS, 'Roadmap')).toBe('t2');
    expect(tabIdNamed(TABS, ' overview ')).toBe('t1');
  });

  it('refuses a tab outside the one a tab’s share link opens, naming the one it does', () => {
    const hidden = { id: 'x', name: '', outOfScope: true };
    expect(() => tabIdNamed([hidden, TABS[0]!], 'x')).toThrow(
      'That tab is not shared: the share link opens "Overview" (t1) alone.',
    );
    expect(() => tabIdNamed([hidden], 'x')).toThrow('the share link opens one tab alone');
    expect(tabIdNamed([hidden, TABS[0]!], 'overview')).toBe('t1');
  });

  it('answers nothing for a name two tabs share, or one no tab has', () => {
    expect(tabIdNamed(TABS, 'Notes')).toBeUndefined();
    expect(tabIdNamed(TABS, 'Budget')).toBeUndefined();
  });
});

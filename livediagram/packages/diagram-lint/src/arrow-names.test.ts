import { describe, expect, it } from 'vitest';
import type { ArrowElement, Element } from '@livediagram/document';
import { arrowSelector } from './arrow-names';
import type { LintContext } from './context';
import { arrow } from './fixtures/build';

// What a selector reads of a context: every element by id, the visible ones, and their refs.
const contextOf = (elements: Element[], visible: Element[]) =>
  ({
    index: new Map(elements.map((el) => [el.id, el])),
    visible,
    refs: { refOf: (id: string) => id },
  }) as unknown as LintContext;

describe('arrow selectors in fixes', () => {
  it('name an arrow by its own ref when a hidden layer holds one with the same ends', () => {
    const shown = arrow('shown', 'a', 'b') as ArrowElement;
    const hidden = arrow('hidden', 'a', 'b');
    // An edit reads `a->b` against every element of the tab, and refuses one that names two.
    expect(arrowSelector(contextOf([shown, hidden], [shown]), shown)).toBe('shown');
    expect(arrowSelector(contextOf([shown], [shown]), shown)).toBe('a->b');
  });
});

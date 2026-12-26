import { describe, expect, it } from 'vitest';
import type { Element, Tab } from '@livediagram/document';
import { applyEditOperations, parseEditOperations } from '@livediagram/edit-operations';
import { arrow, box, lint, of } from './fixtures/build';

describe('arrow selectors in fixes', () => {
  it('name an arrow by its own ref when a hidden layer holds one with the same ends', () => {
    // The visible a->b runs behind m; its twin sits on a switched-off layer.
    const tab: Tab = {
      id: 't',
      name: 'T',
      layers: [
        { id: 'on', name: 'On', visible: true },
        { id: 'off', name: 'Off', visible: false },
      ],
      elements: [
        box('a', 0, 0),
        box('m', 200, 0),
        box('b', 400, 0),
        arrow('shown', 'a', 'b'),
        { ...arrow('hidden', 'a', 'b'), layerId: 'off' } as Element,
      ],
    };
    const [behind] = of(lint(tab), 'arrow-behind-box');
    expect(behind!.fix).not.toContain('a->b');
    const parsed = parseEditOperations(behind!.fix.split(', or ')[0]!.split('; ').join('\n'));
    if ('errors' in parsed) throw new Error(JSON.stringify(parsed.errors));
    expect(applyEditOperations(tab, parsed.operations)).not.toHaveProperty('errors');
  });
});

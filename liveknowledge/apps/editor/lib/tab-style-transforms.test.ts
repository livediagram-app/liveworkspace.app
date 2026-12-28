import type { Element, Tab } from '@liveknowledge/document';
import { describe, expect, it } from 'vitest';
import { withTabTextSize } from './tab-style-transforms';

const text = (id: string, extra: object): Element => ({
  id,
  type: 'text',
  x: 0,
  y: 0,
  width: 90,
  height: 30,
  label: 'Words',
  ...extra,
});

// docs/specs/011-theme/canvas-and-theme-dialog.md: a size picked for the tab is the size its words draw at.
describe('withTabTextSize', () => {
  it('sets every text at the size, letting a scaled one’s own scale go', () => {
    const plain = text('a', { textSize: 20 });
    const tab = {
      id: 't',
      name: 'Tab',
      elements: [
        plain,
        text('b', { textSize: 14, textScale: 2 }),
        text('c', { textSize: 20, textScale: 3 }),
      ],
    } as unknown as Tab;
    const next = withTabTextSize(tab, 20);
    expect(next.defaultTextSize).toBe(20);
    expect(next.elements[0]).toBe(plain);
    for (const el of next.elements) {
      expect(el).toMatchObject({ textSize: 20 });
      expect(el).not.toHaveProperty('textScale');
    }
  });
});

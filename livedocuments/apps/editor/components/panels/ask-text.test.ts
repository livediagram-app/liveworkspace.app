// docs/specs/013-workspace/ask-ai.md "What is read".
import { describe, expect, it } from 'vitest';
import { tabPassages } from '@liveworkspace/ask/ui';
import { askTextOf, ASK_PASSAGE_OPTIONS } from './ask-text';

describe('askTextOf', () => {
  it('reads a picture’s alt text', () => {
    const picture = { id: 'p', type: 'image', alt: 'Quarterly review' };
    expect(askTextOf(picture)).toEqual(['Quarterly review']);
  });

  it('reads nothing from a picture with no alt, or from any other element', () => {
    expect(askTextOf({ id: 'p', type: 'image' })).toEqual([]);
    const odd = { id: 'p', type: 'image', alt: 3 };
    const shape = { id: 's', type: 'shape', alt: 'not read' };
    expect(askTextOf(odd)).toEqual([]);
    expect(askTextOf(shape)).toEqual([]);
  });

  it('makes a picture with a description a passage Ask AI can cite', () => {
    const tabs = [
      {
        id: 't',
        name: 'Deck',
        elements: [
          { id: 'a', type: 'image', alt: 'Revenue grew 12% in Q3' },
          { id: 'b', type: 'image' },
        ],
      },
    ];
    expect(tabPassages(tabs, ASK_PASSAGE_OPTIONS)).toEqual([
      {
        id: 't:a',
        tabId: 't',
        tabName: 'Deck',
        elementId: 'a',
        kind: 'Image',
        title: 'Revenue grew 12% in Q3',
        text: 'Revenue grew 12% in Q3',
      },
    ]);
  });
});

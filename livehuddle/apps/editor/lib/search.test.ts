import type { Element } from '@livehuddle/document';
import { expect, describe, it } from 'vitest';
import { describeSearchResults } from '@liveworkspace/editor-suites/search-results-suite';
import { buildSearchResults } from './search';

describeSearchResults({
  noun: 'document',
  buildSearchResults,
  untitledName: 'Untitled Space',
  tablesByCell: false,
  paletteItems: [
    {
      id: 'shape:lockers',
      name: 'Lockers',
      keywords: 'office storage bags',
      add: { type: 'shape', shapeKind: 'lockers' },
    },
    {
      id: 'sticker:box',
      name: 'Box',
      keywords: 'sticker storage parcel',
      add: { type: 'sticker', stickerId: 'box' },
    },
  ],
});

describe('buildSearchResults: a stored table', () => {
  it('does not match on cell text', () => {
    const table = {
      id: 'tbl',
      type: 'table',
      x: 0,
      y: 0,
      width: 200,
      height: 100,
      cells: [['Blocked on review']],
    } as unknown as Element;
    const out = buildSearchResults({
      query: 'blocked',
      documents: [],
      folders: [],
      tabs: [{ id: 't1', name: 'Tab', elements: [table] }],
    });
    expect(out.find((g) => g.key === 'elements')).toBeUndefined();
  });
});

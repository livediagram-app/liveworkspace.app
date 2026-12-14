import { describe, expect, it } from 'vitest';
import type { Element } from './index';
import { buildTab } from './tab-builders';

describe('buildTab', () => {
  it('keeps the elements as they are placed, under the given id and name', () => {
    const els = [
      { id: 'p', type: 'shape', shape: 'square', x: 0, y: 0, width: 100, height: 60 },
      { id: 'c', type: 'shape', shape: 'square', x: 300, y: 0, width: 100, height: 60 },
    ] as Element[];
    const tab = buildTab('t', 'T', els, 'preserve', undefined);
    expect(tab).toMatchObject({ id: 't', name: 'T' });
    expect(tab.elements.map((e) => e.id)).toEqual(['p', 'c']);
    expect(tab.elements[1]).toMatchObject({ x: 300, y: 0 });
  });
});

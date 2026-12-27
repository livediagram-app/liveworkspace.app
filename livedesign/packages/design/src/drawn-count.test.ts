import { describe, expect, it } from 'vitest';
import { drawnCount, drawnCountOfData, pagePicturesCount } from './drawn-count';

// docs/specs/006-design/design-snapshots.md "An empty design is never asked for".
describe('drawnCount', () => {
  it('counts a photo with a layer and a model with a part beside the elements and the form', () => {
    const tab = {
      elements: [{}],
      form: {},
      photos: { a: { layers: [{}] }, b: { layers: [] } },
      models: { c: { parts: [{}, {}] }, d: { parts: [] } },
    };
    expect(pagePicturesCount(tab)).toBe(2);
    expect(drawnCount(tab)).toBe(4);
  });

  it('reads anything malformed as nothing', () => {
    expect(drawnCount({ photos: 'x', models: [null, 3, { parts: 'x' }] })).toBe(0);
    expect(drawnCountOfData('{', drawnCount)).toBe(0);
    expect(drawnCountOfData('null', drawnCount)).toBe(0);
    expect(drawnCountOfData('{"photos":{"p":{"layers":[1]}}}', drawnCount)).toBe(1);
  });
});

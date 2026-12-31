import { describeSearchResults } from '@liveworkspace/editor-suites/search-results-suite';
import { buildSearchResults } from './search';

describeSearchResults({
  noun: 'design',
  buildSearchResults,
  untitledName: 'Untitled design',
  tablesByCell: true,
  paletteItems: [
    {
      id: 'shape:cylinder',
      name: 'Cylinder',
      keywords: 'shape database storage',
      add: { type: 'shape', shapeKind: 'cylinder' },
    },
    {
      id: 'icon:bucket',
      name: 'Bucket',
      keywords: 'icon storage pail',
      add: { type: 'icon', iconId: 'bucket' },
    },
  ],
});

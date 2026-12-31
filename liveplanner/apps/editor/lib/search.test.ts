import { describeSearchResults } from '@liveworkspace/editor-suites/search-results-suite';
import { buildSearchResults } from './search';

describeSearchResults({
  noun: 'project',
  buildSearchResults,
  untitledName: 'Untitled plan',
  tablesByCell: true,
  paletteItems: [
    {
      id: 'shape:cylinder',
      name: 'Cylinder',
      keywords: 'shape database storage',
      add: { type: 'shape', shapeKind: 'cylinder' },
    },
    {
      id: 'tile:tools:sticky',
      name: 'Sticky',
      keywords: 'note storage idea',
      add: { type: 'tile', tileId: 'tools:sticky' },
    },
  ],
});

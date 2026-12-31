import { describeSearchResults } from '@liveworkspace/editor-suites/search-results-suite';
import { buildSearchResults } from './search';

describeSearchResults({
  noun: 'document',
  buildSearchResults,
  untitledName: 'Untitled Knowledgebase',
  tablesByCell: true,
  paletteItems: [
    {
      id: 'shape:cylinder',
      name: 'Cylinder',
      keywords: 'shape database storage',
      add: { type: 'shape', shapeKind: 'cylinder' },
    },
    {
      id: 'tech:aws-s3',
      name: 'S3',
      keywords: 'technology amazon storage bucket',
      add: { type: 'tech', iconId: 'aws-s3' },
    },
  ],
});

import { describeSearchResults } from '@liveworkspace/editor-suites/search-results-suite';
import { buildSearchResults } from './search';

describeSearchResults({
  noun: 'site',
  buildSearchResults,
  untitledName: 'Untitled site',
  tablesByCell: true,
});

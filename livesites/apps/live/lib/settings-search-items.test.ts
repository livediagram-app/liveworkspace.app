import { describeSettingsSearchItems } from '@liveworkspace/editor-suites/settings-search-items-suite';
import { SETTINGS_CATEGORIES } from '@/components/dialogs/settings/settings-catalogue';
import { buildSearchResults } from './search';
import { SETTINGS_SEARCH_ITEMS } from './settings-search-items';

describeSettingsSearchItems({
  SETTINGS_CATEGORIES,
  SETTINGS_SEARCH_ITEMS,
  search: (query, settingItems) =>
    buildSearchResults({ query, sites: [], folders: [], settingItems }),
  placed: { rowKey: 'hideCursors', words: ['panels', 'collaborate'] },
});

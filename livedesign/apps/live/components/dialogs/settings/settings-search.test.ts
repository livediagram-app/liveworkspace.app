import { describeSettingsSearch } from '@liveworkspace/editor-suites/settings-search-suite';
import { SETTINGS_CATEGORIES, visibleCategories } from './settings-catalogue';

// "panels" appears in no Map row's own words: the category name finds them.
describeSettingsSearch({
  SETTINGS_CATEGORIES,
  visibleCategories,
  byLabel: [['minimap', 'showMinimap']],
  byPlace: [['panels', ['mapDimOutside', 'mapSize']]],
  narrowing: { one: 'minimap', two: 'minimap dim', key: 'mapDimOutside' },
});

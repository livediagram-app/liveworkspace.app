import { describeSettingsSearch } from '@liveworkspace/editor-suites/settings-search-suite';
import { SETTINGS_CATEGORIES, visibleCategories } from './settings-catalogue';

// "opacity" is in Panel Opacity's label and nowhere in its keywords.
// "panels" appears in none of Hide Participant Cursors' own words: the category name finds it, and "collaborate"
// its section's.
describeSettingsSearch({
  SETTINGS_CATEGORIES,
  visibleCategories,
  byLabel: [['opacity', 'panelOpacity']],
  byPlace: [
    ['panels', ['hideCursors']],
    ['collaborate', ['hideCursors']],
  ],
  narrowing: { one: 'panel', two: 'panel opacity', key: 'panelOpacity' },
});

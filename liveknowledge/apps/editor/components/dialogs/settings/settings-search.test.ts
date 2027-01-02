import { describeSettingsSearch } from '@liveworkspace/editor-suites/settings-search-suite';
import { SETTINGS_CATEGORIES, visibleCategories } from './settings-catalogue';

// "panels" appears in no Collaborate row's own label: the category name finds them.
describeSettingsSearch({
  SETTINGS_CATEGORIES,
  visibleCategories,
  byLabel: [['button labels', 'dockButtonNames']],
  byPlace: [['panels', ['hideCursors', 'panelOpacity']]],
  narrowing: { one: 'scale', two: 'scale toolbar', key: 'uiScale-toolbar' },
});

import { describeSettingsSearch } from '@liveworkspace/editor-suites/settings-search-suite';
import { SETTINGS_CATEGORIES, visibleCategories } from './settings-catalogue';

// "panels" appears in no Panel Opacity keyword; "mouse" is Middle-Mouse Pan's section.
describeSettingsSearch({
  SETTINGS_CATEGORIES,
  visibleCategories,
  byLabel: [['alignment guides', 'alignmentGuides']],
  byPlace: [
    ['panels', ['panelOpacity']],
    ['mouse', ['middleMousePan']],
  ],
  narrowing: { one: 'scale', two: 'scale toolbar', key: 'uiScale-toolbar' },
});

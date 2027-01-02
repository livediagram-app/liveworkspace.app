import { describeSettingsSearch } from '@liveworkspace/editor-suites/settings-search-suite';
import { SETTINGS_CATEGORIES, visibleCategories } from './settings-catalogue';

// "offer again" is the Tours section, in no tour row's own text.
describeSettingsSearch({
  SETTINGS_CATEGORIES,
  visibleCategories,
  byLabel: [['panel opacity', 'panelOpacity']],
  byPlace: [['offer again', ['formTourSeen', 'planTourSeen-boards']]],
  narrowing: { one: 'tour', two: 'tour form', key: 'formTourSeen' },
});

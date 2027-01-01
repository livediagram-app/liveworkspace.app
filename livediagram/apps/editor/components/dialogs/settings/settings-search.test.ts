import { describeSettingsSearch } from '@liveworkspace/editor-suites/settings-search-suite';
import { SETTINGS_CATEGORIES, visibleCategories } from './settings-catalogue';

// "layers" appears in no layer row's own label.
describeSettingsSearch({
  SETTINGS_CATEGORIES,
  visibleCategories,
  byLabel: [['minimap', 'showMinimap']],
  byPlace: [['layers', ['layersShowPreview', 'layersShowCount', 'layerHoverPreview']]],
  narrowing: { one: 'preview', two: 'preview hover', key: 'layerHoverPreview' },
});

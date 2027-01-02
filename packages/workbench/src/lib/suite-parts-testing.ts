// Test support for @liveworkspace/editor-suites: the parts of Settings and the session its suites read, which this
// package already depends on. Never imported by an editor's own code.
export { takeSignedOutHere } from '@liveworkspace/auth-client/signed-out-here';
export {
  catalogueSource,
  deriveCatalogue,
  type AppCatalogue,
} from '@liveworkspace/settings/catalogue';
export { DEVICE_PREFERENCES } from '@liveworkspace/settings/device';
export {
  firstMatchingCategory,
  readSettingsView,
  searchSettings,
  SETTINGS_ROW_ATTRIBUTE,
  SettingsCategoryTile,
  SettingsUiKitProvider,
  writeSettingsView,
  type SettingsRequest,
  type SettingsTileId,
  type SettingsUiKit,
} from '@liveworkspace/settings-ui';
export { PLATFORM_SITE } from '@liveworkspace/sites';

// The Settings catalogue's row and category shapes (docs/specs/007-editor/user-preferences.md), split out of
// settings-catalogue.ts, which re-exports them, so the catalogue file holds the catalogue.
import type {
  OwnSettingsRow,
  SettingsCategoryOf,
  SettingsRowContextOf,
  SettingsSpecs,
} from '@liveworkspace/workbench/components/dialogs/settings/settings-specs';
import type { HelpArticleKey } from '@/lib/help-articles';
import type { SettingsCategoryId, SettingsIconId } from './settings-icons';
import type { TelemetryCategory } from '@livehuddle/api-schema';
import type { UserPreferences } from '@/lib/user-preferences';

export type SettingsRowContext = SettingsRowContextOf<UserPreferences>;

type Specs = SettingsSpecs<UserPreferences, HelpArticleKey, TelemetryCategory, SettingsRowContext>;
export type SettingsToggleRowSpec = Specs['toggle'];
export type SettingsChoiceRowSpec = Specs['choice'];
export type SettingsSliderRowSpec = Specs['slider'];
export type SettingsAppearanceRowSpec = Specs['appearance'];
export type SettingsTokensRowSpec = Specs['tokens'];
export type SettingsNoteRowSpec = Specs['note'];
export type SettingsShortcutsRowSpec = Specs['shortcuts'];
export type SettingsHideCursorsRowSpec = Specs['hideCursors'];
export type SettingsShortcutListRowSpec = Specs['shortcutList'];
export type SettingsIdentityRowSpec = Specs['identity'];
export type SettingsDeleteAccountRowSpec = Specs['deleteAccount'];
export type SettingsResetSettingsRowSpec = Specs['resetSettings'];
export type SettingsDefaultFoldersRowSpec = Specs['defaultFolders'];
export type SettingsCookieChoiceRowSpec = Specs['cookieChoice'];

// Desktop Notifications (docs/specs/012-collaboration/nudge.md "Desktop Notifications"): a preference that only acts
// once the browser has granted permission, asked from the switch's own press. Drawn against both, so it carries no
// read/write pair here (SettingsDesktopNotificationsRow).
export type SettingsDesktopNotificationsRowSpec = OwnSettingsRow<
  'desktopNotifications',
  HelpArticleKey,
  SettingsRowContext
>;

export type SettingsRowSpec =
  | SettingsToggleRowSpec
  | SettingsChoiceRowSpec
  | SettingsSliderRowSpec
  | SettingsAppearanceRowSpec
  | SettingsTokensRowSpec
  | SettingsNoteRowSpec
  | SettingsShortcutsRowSpec
  | SettingsHideCursorsRowSpec
  | SettingsShortcutListRowSpec
  | SettingsIdentityRowSpec
  | SettingsDeleteAccountRowSpec
  | SettingsResetSettingsRowSpec
  | SettingsDefaultFoldersRowSpec
  | SettingsCookieChoiceRowSpec
  | SettingsDesktopNotificationsRowSpec;

export type SettingsCategorySpec = SettingsCategoryOf<
  SettingsCategoryId,
  SettingsIconId,
  SettingsRowSpec,
  HelpArticleKey
>;

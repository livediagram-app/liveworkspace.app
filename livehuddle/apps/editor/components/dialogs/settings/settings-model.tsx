'use client';

import type { TelemetryCategory } from '@livehuddle/api-schema';
import { isAllSettingRow } from '@liveworkspace/settings';
import { createSettingsModel } from '@liveworkspace/workbench/components/dialogs/settings/settings-model';
import { SHORTCUT_SECTIONS } from '@/components/dialogs/shortcut-sections';
import { useAppearance } from '@/hooks/ui/useAppearance';
import { useShortcutsEnabled } from '@/hooks/ui/useShortcutsEnabled';
import { track } from '@/lib/telemetry';
import type { UserPreferences } from '@/lib/user-preferences';
import {
  SettingsDeleteAccountRow,
  SettingsIdentityRow,
  SettingsResetSettingsRow,
} from './SettingsAccountRows';
import { SettingsDefaultFoldersRow } from './SettingsDefaultFoldersRow';
import { SettingsDesktopNotificationsRow } from './SettingsDesktopNotificationsRow';
import { SettingsTokensRow } from './SettingsTokensRow';
import { settingsCategoryIcon } from './settings-icons';
import type { SettingsDesktopNotificationsRowSpec } from './settings-catalogue';

// This editor's Settings catalogue as the shared Settings view's model (docs/specs/007-editor/user-preferences.md "One
// Settings view for every app"): the shared binding, with this editor's hooks and rows handed in.

// Whether a row's setting is one every liveworkspace app shares (ALL_SETTING_KEYS): changed here,
// it changes in each of them (docs/specs/007-editor/user-preferences.md "Shared with every app").
// A row's key is its preference's key, except a UI Scale part's (`uiScale-panels` is
// `uiScalePanels`): settingKeyOfRow.
export function rowSharedByAllApps(rowKey: string): boolean {
  return isAllSettingRow(rowKey);
}

export const settingsModel = createSettingsModel<
  UserPreferences,
  SettingsDesktopNotificationsRowSpec
>({
  track: (category, action, type) => track(category as TelemetryCategory, action, type),
  sharedAcrossApps: rowSharedByAllApps,
  shortcutSections: SHORTCUT_SECTIONS,
  categoryIcon: settingsCategoryIcon,
  useAppearance,
  useShortcutsEnabled,
  rows: {
    Tokens: SettingsTokensRow,
    Identity: SettingsIdentityRow,
    ResetSettings: SettingsResetSettingsRow,
    DeleteAccount: SettingsDeleteAccountRow,
    DefaultFolders: SettingsDefaultFoldersRow,
  },
  drawOwnRow: (row, { settings, onChange }) => (
    <SettingsDesktopNotificationsRow row={row} settings={settings} onChange={onChange} />
  ),
});

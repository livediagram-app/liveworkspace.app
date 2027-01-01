'use client';

import type { TelemetryCategory } from '@livedocuments/api-schema';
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
import { SettingsTokensRow } from './SettingsTokensRow';
import { rowSharedAcrossApps } from '@liveworkspace/workbench/components/dialogs/settings/settings-all-apps';
import { settingsCategoryIcon } from '@liveworkspace/workbench/components/dialogs/settings/settings-icons';

// This editor's Settings catalogue as the shared Settings view's model (docs/specs/007-editor/user-preferences.md "One
// Settings view for every app"): the shared binding, with this editor's hooks and rows handed in.

export const settingsModel = createSettingsModel<UserPreferences>({
  track: (category, action, type) => track(category as TelemetryCategory, action, type),
  sharedAcrossApps: rowSharedAcrossApps,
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
  drawOwnRow: null,
});

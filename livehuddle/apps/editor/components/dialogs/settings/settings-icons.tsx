// The Settings list's icons. A top-level category carries one of the shared tiles
// (@liveworkspace/settings-ui: a white line-art mark on a filled, rounded colour tile, the same in
// every app); a sub-category under Account carries a plain glyph.

import type { SettingsTileId } from '@liveworkspace/settings-ui';
import {
  createSettingsCategoryIcon,
  type SettingsSubcategoryId,
} from '@liveworkspace/workbench/components/dialogs/settings/settings-icons';

// The categories that carry a tile: every top-level one. A sub-category (Notifications, API Tokens and the rest under
// Account) draws none of its own.
export type SettingsIconId =
  | 'account'
  | 'documents'
  | 'editor'
  | 'appearance'
  | 'keyboard'
  | 'panels'
  | 'accessibility'
  | 'tours'
  | 'privacy';

// Every category, top-level and sub-category alike: each opens its own pane.
export type SettingsCategoryId = SettingsIconId | SettingsSubcategoryId;

// Each top-level category's tile. liveworkspace.app's Settings panel shows the same tiles, from
// the derived catalogue (settings-site-catalogue.test.ts).
export const SETTINGS_TILES: Record<SettingsIconId, SettingsTileId> = {
  account: 'account',
  documents: 'folder',
  editor: 'editor',
  appearance: 'appearance',
  keyboard: 'keyboard',
  panels: 'panels',
  accessibility: 'accessibility',
  tours: 'tours',
  privacy: 'privacy',
};

/** A category's icon in the Settings list: its tile, or a sub-category's glyph. */
export const settingsCategoryIcon = createSettingsCategoryIcon(SETTINGS_TILES);

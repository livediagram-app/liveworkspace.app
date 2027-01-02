// The Settings list's icons. A top-level category carries one of the shared tiles
// (@liveworkspace/settings-ui: a white line-art mark on a filled, rounded colour tile, the same in
// every app); a sub-category under Account carries a plain glyph.

import type { ReactNode } from 'react';
import {
  SettingsCategoryTile,
  SettingsSharedGlyph,
  SettingsSubcategoryGlyph,
  type SettingsTileId,
} from '@liveworkspace/settings-ui';

// The categories that carry a tile: every top-level one. A sub-category (Notifications, API Tokens and the rest under
// Account) draws none of its own.
export type SettingsIconId =
  | 'account'
  | 'documents'
  | 'editor'
  | 'presenting'
  | 'appearance'
  | 'keyboard'
  | 'panels'
  | 'accessibility'
  | 'tours'
  | 'privacy';

// The sub-categories, nested under Account (the Settings panel lists each on its own).
export type SettingsSubcategoryId = 'notifications' | 'tokens' | 'data';

// Every category, top-level and sub-category alike: each opens its own pane.
export type SettingsCategoryId = SettingsIconId | SettingsSubcategoryId;

// Each top-level category's tile. liveworkspace.app's Settings panel shows the same tiles, from
// the derived catalogue (settings-site-catalogue.test.ts).
export const SETTINGS_TILES: Record<SettingsIconId, SettingsTileId> = {
  account: 'account',
  documents: 'folder',
  editor: 'editor',
  presenting: 'presenting',
  appearance: 'appearance',
  keyboard: 'keyboard',
  panels: 'panels',
  accessibility: 'accessibility',
  tours: 'tours',
  privacy: 'privacy',
};

// A sub-category's glyph: the account's keep the shared bell, key and tray. Panels and Editor have no
// sub-categories: each panel's and mode's settings are a section of their category.
const SUBCATEGORY_GLYPHS: Record<SettingsSubcategoryId, () => ReactNode> = {
  notifications: () => <SettingsSharedGlyph id="notifications" />,
  tokens: () => <SettingsSharedGlyph id="tokens" />,
  data: () => <SettingsSharedGlyph id="data" />,
};

/** A category's icon in the Settings list: its tile (of the editor's own `tiles`), or a sub-category's glyph. */
export const createSettingsCategoryIcon =
  <Id extends string>(tiles: Readonly<Record<Id, SettingsTileId>>) =>
  (id: Id | SettingsSubcategoryId): ReactNode => {
    if (id in tiles) return <SettingsCategoryTile id={tiles[id as Id]} />;
    return (
      <SettingsSubcategoryGlyph>
        {SUBCATEGORY_GLYPHS[id as SettingsSubcategoryId]()}
      </SettingsSubcategoryGlyph>
    );
  };

/** The same for an editor with these categories (livediagram, livedocuments and liveknowledge). */
export const settingsCategoryIcon = createSettingsCategoryIcon(SETTINGS_TILES);

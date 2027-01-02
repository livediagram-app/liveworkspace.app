import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import {
  catalogueSource,
  deriveCatalogue,
  type AppCatalogue,
} from '@liveworkspace/workbench/lib/suite-parts-testing';
import { DEVICE_PREFERENCES } from '@liveworkspace/workbench/lib/suite-parts-testing';
import { describe, expect, it } from 'vitest';

type AppOf<Scope> = Scope extends `${infer App}.app` ? App : never;
type App = AppOf<keyof typeof DEVICE_PREFERENCES>;
type Categories = Parameters<typeof deriveCatalogue>[0];
type Tiles = Readonly<Record<string, string>>;

/** liveworkspace.app shows this app's own settings in a dialog on its settings page, from a plain-data
 *  copy of its catalogue (packages/settings/src/catalogue.ts), this app's own and never another's. This keeps the copy in
 *  step: change a setting in the editor and run its test with UPDATE_SITE_CATALOGUE=1 to write the copy again. */
export function describeSiteCatalogue(bindings: {
  app: App;
  // The copy, `@liveworkspace/settings/catalogues/<app>`.
  CATALOGUE: AppCatalogue;
  SETTINGS_CATEGORIES: Categories;
  SETTINGS_TILES: Tiles;
  STORAGE_KEY: string;
  PREFERENCES_UNSYNCED_KEY: string;
}): void {
  const { app, CATALOGUE, SETTINGS_CATEGORIES, SETTINGS_TILES } = bindings;
  const { STORAGE_KEY, PREFERENCES_UNSYNCED_KEY } = bindings;
  const FILE = fileURLToPath(new URL(`../../settings/src/catalogues/${app}.ts`, import.meta.url));

  describe("liveworkspace.app's copy of this app's settings", () => {
    const derived = deriveCatalogue(SETTINGS_CATEGORIES, { tiles: SETTINGS_TILES });

    it('matches the catalogue', () => {
      if (process.env.UPDATE_SITE_CATALOGUE) {
        writeFileSync(FILE, catalogueSource(app, derived));
        expect(readFileSync(FILE, 'utf8')).toContain('CATALOGUE');
        return;
      }
      expect(CATALOGUE).toEqual(derived);
    });

    it('shows at least one setting of its own', () => {
      expect(derived.categories.flatMap((category) => category.rows).length).toBeGreaterThan(0);
    });
  });

  // The Explorer on this app's address changes a guest's settings in this browser
  // (liveworkspace/docs/specs/010-site/site.md "Settings", "A guest"), under the keys liveworkspace keeps for this app. They must
  // be this editor's own, or a guest's change there would never reach the editor.
  describe("liveworkspace's keys for this app's settings in the browser", () => {
    it('are the editor’s cache and its unsynced mark', () => {
      expect(DEVICE_PREFERENCES[`${app}.app`]).toEqual({
        storageKey: STORAGE_KEY,
        unsyncedKey: PREFERENCES_UNSYNCED_KEY,
      });
    });
  });
}

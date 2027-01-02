import { describeSiteCatalogue } from '@liveworkspace/editor-suites/settings-site-catalogue-suite';
import { CATALOGUE } from '@liveworkspace/settings/catalogues/livedocuments';
import { PREFERENCES_UNSYNCED_KEY } from '@/lib/preferences-sync';
import { STORAGE_KEY } from '@/lib/user-preferences';
import { SETTINGS_CATEGORIES } from './settings-catalogue';
import { SETTINGS_TILES } from '@liveworkspace/workbench/components/dialogs/settings/settings-icons';

// liveworkspace's plain-data copy of this catalogue, kept in step: change a setting here and run this test with
// UPDATE_SITE_CATALOGUE=1 to write the copy again.
describeSiteCatalogue({
  app: 'livedocuments',
  CATALOGUE,
  SETTINGS_CATEGORIES,
  SETTINGS_TILES,
  STORAGE_KEY,
  PREFERENCES_UNSYNCED_KEY,
});

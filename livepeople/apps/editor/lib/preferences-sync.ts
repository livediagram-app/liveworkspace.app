import { USER_PREFERENCES_STORAGE_KEY } from '@livepeople/ui/telemetry';
import { fitPreferences } from '@liveworkspace/workbench/lib/preferences/preferences-fit';
import { createPreferencesStore } from '@liveworkspace/workbench/lib/preferences/preferences-store';
import { apiGetPreferences, apiPutPreferences } from './api/preferences';
import type { UserPreferences } from './user-preferences';

export const preferencesStore = createPreferencesStore<UserPreferences>({
  storageKey: USER_PREFERENCES_STORAGE_KEY,
  unsyncedKey: 'livepeople:user-preferences:unsynced',
  serverKey: 'livepeople:user-preferences:server',
  changedEvent: 'livepeople:preferences-changed',
  upgrade: (raw) => raw as UserPreferences,
  fit: (prefs) => fitPreferences(prefs, { deadKeys: [] }),
  get: async (ownerId) => {
    const remote = await apiGetPreferences(ownerId);
    return remote === 'not_stored' ? 'local' : remote;
  },
  put: async (ownerId, patch) => {
    const result = await apiPutPreferences(ownerId, patch);
    if (result === 'not_stored') return 'local';
    return result === 'saved' ? 'saved' : 'failed';
  },
  confined: () => false,
  debounceMs: 400,
});

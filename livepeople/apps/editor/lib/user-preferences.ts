import { preferencesStore } from './preferences-sync';

/** What the editor reads of a person's settings; the whole of them is kept, and drawn by the shared Settings panel. */
export type UserPreferences = {
  telemetryEnabled?: boolean;
  reduceMotion?: boolean;
  notificationsEnabled?: boolean;
  suggestNextApp?: boolean;
  [key: string]: unknown;
};

export { USER_PREFERENCES_STORAGE_KEY as STORAGE_KEY } from '@livepeople/ui/telemetry';

export const readUserPreferences = (): UserPreferences => preferencesStore.read();
export const fetchUserPreferences = (ownerId: string): Promise<UserPreferences | null> =>
  preferencesStore.fetch(ownerId);
export const writeUserPreferences = (prefs: UserPreferences, ownerId?: string | null): void =>
  preferencesStore.write(prefs, ownerId);

// The person's choices (extension.md "Settings"), in the browser's synced store.
export type Settings = {
  liveLinks: boolean;
  newTab: boolean;
  callNotifications: boolean;
  inboxNotifications: boolean;
  appearance: 'system' | 'light' | 'dark';
  /** What the popup and new tab show and make new items in: null for everything, `personal` for My Space, or a team. */
  team: string | null;
  /** Where Capture and drops last went, per kind of place, so the next one starts there. */
  lastPlaces: Record<string, { itemId: string; title: string; extra?: string | null }>;
};

export const DEFAULT_SETTINGS: Settings = {
  liveLinks: false,
  newTab: false,
  callNotifications: true,
  inboxNotifications: true,
  appearance: 'system',
  team: null,
  lastPlaces: {},
};

const KEY = 'settings';

export async function readSettings(): Promise<Settings> {
  const stored = (await chrome.storage.sync.get(KEY))[KEY] as Partial<Settings> | undefined;
  return { ...DEFAULT_SETTINGS, ...stored, lastPlaces: { ...stored?.lastPlaces } };
}

export async function writeSettings(change: Partial<Settings>): Promise<Settings> {
  const next = { ...(await readSettings()), ...change };
  await chrome.storage.sync.set({ [KEY]: next });
  return next;
}

export function onSettings(listen: (settings: Settings) => void): () => void {
  const handler = (changes: Record<string, chrome.storage.StorageChange>, area: string) => {
    if (area === 'sync' && changes[KEY])
      listen({ ...DEFAULT_SETTINGS, ...(changes[KEY].newValue as Partial<Settings>) });
  };
  chrome.storage.onChanged.addListener(handler);
  return () => chrome.storage.onChanged.removeListener(handler);
}

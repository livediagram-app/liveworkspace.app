// Whose things this browser keeps, as the background last settled it (background/kept.ts), in `chrome.storage.local`:
// an account's id, NOBODY once everything was cleared, or absent when it isn't known. The pages watch it, so one that is
// open shows Sign In the moment the person signs out.
export const KEPT_FOR_KEY = 'keptFor';
export const NOBODY = '';

/** Calls `listen` when what was kept is cleared for a sign-out. Returns how to stop. */
export function onKeptCleared(listen: () => void): () => void {
  const handler = (changes: Record<string, chrome.storage.StorageChange>, area: string) => {
    if (area === 'local' && changes[KEPT_FOR_KEY]?.newValue === NOBODY) listen();
  };
  chrome.storage.onChanged.addListener(handler);
  return () => chrome.storage.onChanged.removeListener(handler);
}

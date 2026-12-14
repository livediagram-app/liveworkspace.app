// Older builds left a note of the six most recent plans in localStorage, with their snapshots in Cache Storage, for
// a landing-page hero that is gone (docs/specs/019-marketing/returning-visitor.md). Nothing writes them now; sign-out
// and account deletion still clear any a browser kept, so the next person on a shared computer never sees the
// account's plan names.
import { removeLocalStorageSafe } from '@liveworkspace/workbench/lib/local-storage-safe';

export const RECENT_NOTE_KEY = 'liveplanner:recent-diagrams:v1';
export const RECENT_THUMBS_CACHE = 'liveplanner-recent-thumbs-v2';

export async function forgetRecentDiagrams(): Promise<void> {
  removeLocalStorageSafe(RECENT_NOTE_KEY);
  if (typeof window === 'undefined' || !('caches' in window)) return;
  await caches.delete(RECENT_THUMBS_CACHE).catch(() => false);
}

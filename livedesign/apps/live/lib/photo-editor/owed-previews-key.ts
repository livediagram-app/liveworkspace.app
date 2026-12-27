// Where the previews still owed are kept (owed-previews.ts), and their going at sign-out: apart, so the sign-in code on
// every page never loads the photo model.
import { removeLocalStorageSafe } from '@liveworkspace/workbench/lib/local-storage-safe';

export const OWED_PREVIEWS_KEY = 'livedesign:v2:owed-previews';

/** Sign-out: nothing of the account's designs stays (offline-mode.md "Cleared on sign-out"). */
export function forgetOwedPreviews(): void {
  removeLocalStorageSafe(OWED_PREVIEWS_KEY);
}

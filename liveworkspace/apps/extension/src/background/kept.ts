// What the background keeps between its sleeps, and whose it is (extension.md "Speed", "Sign-in"): previews on the
// device, and which Inbox rows and calls were announced. Signing out or changing account happens on
// liveworkspace.app, so each answer about who is signed in is checked against whom these were kept for.
import { SEEN_KEY } from './calls';
import { previewStore } from './items';
import { NOTIFY_KEY } from './notify';

const OWNER_KEY = 'keptFor';

/** Drops what was kept unless it is `sub`'s own; null is nobody signed in. */
export async function keepFor(sub: string | null): Promise<void> {
  const owner = (await chrome.storage.local.get(OWNER_KEY))[OWNER_KEY] ?? null;
  if (owner === sub) return;
  await previewStore.clear();
  // Learnt afresh, so an account new to this browser hears no burst of its old rows.
  await chrome.storage.session.remove([NOTIFY_KEY, SEEN_KEY]);
  if (sub === null) await chrome.storage.local.remove(OWNER_KEY);
  else await chrome.storage.local.set({ [OWNER_KEY]: sub });
}

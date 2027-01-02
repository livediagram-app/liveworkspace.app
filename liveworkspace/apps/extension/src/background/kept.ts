// What the extension keeps for the person, and whose it is (extension.md "Sign-in", "Speed"): the pages' lists, previews
// on the device, which Inbox rows and calls were announced, what waits for the side panel, and the two settings that
// name their work. Signing out or changing account happens on a liveworkspace page: the page says so (external.ts), and
// each answer about who is signed in is checked against whom these were kept for, for when it couldn't.
import { readSettings, writeSettings } from '../shared/settings';
import { ASK_PENDING_KEY } from './ask';
import { SEEN_KEY } from './calls';
import { previewStore } from './items';
import { NOTIFY_KEY } from './notify';
import { PANEL_ITEM_KEY } from './open';
import { KEPT_FOR_KEY, NOBODY } from '../shared/kept-for';

/** The page that clears the lists (offscreen/main.ts). */
const CLEAR_PAGE = 'offscreen/index.html';

// One at a time: the browser allows an extension one such page.
let clearing: Promise<void> | null = null;

/** Clears the pages' kept lists. They are in localStorage, out of a background's reach, so a page of the extension that
 *  nobody sees clears them as it loads. */
function clearLists(): Promise<void> {
  clearing ??= (async () => {
    // Left open by a background the browser stopped part way: it would refuse a second.
    await chrome.offscreen.closeDocument().catch(() => undefined);
    await chrome.offscreen.createDocument({
      url: CLEAR_PAGE,
      reasons: ['LOCAL_STORAGE'],
      justification: 'Clears the lists kept for the person who signed out.',
    });
    await chrome.offscreen.closeDocument().catch(() => undefined);
  })().finally(() => {
    clearing = null;
  });
  return clearing;
}

/** Browser notifications still showing name people and items. */
async function clearNotifications() {
  const showing = await chrome.notifications.getAll();
  await Promise.all(Object.keys(showing).map((id) => chrome.notifications.clear(id)));
}

const ownerNow = async () =>
  (await chrome.storage.local.get(KEPT_FOR_KEY))[KEPT_FOR_KEY] as string | undefined;

/**
 * Clears everything kept for the person, then says it is `next`'s (nobody's, unless another account signed in).
 * `settings`: the space shown and where captures last went go too. Said last, so a clear that failed part way is tried
 * again at the next check.
 */
async function clearKept(next: string, settings: boolean): Promise<void> {
  // Learnt afresh, so an account new to this browser hears no burst of its old rows.
  await chrome.storage.session.remove([NOTIFY_KEY, SEEN_KEY, PANEL_ITEM_KEY, ASK_PENDING_KEY]);
  await previewStore.clear();
  if (settings) {
    const { team, lastPlaces } = await readSettings();
    // Written only when there is something to clear: the browser limits writes to its synced store.
    if (team !== null || Object.keys(lastPlaces).length > 0)
      await writeSettings({ team: null, lastPlaces: {} });
  }
  await clearNotifications();
  await clearLists();
  await chrome.storage.local.set({ [KEPT_FOR_KEY]: next });
}

/** Drops what was kept unless it is `sub`'s own; null is nobody signed in. */
export async function keepFor(sub: string | null): Promise<void> {
  const owner = await ownerNow();
  const next = sub ?? NOBODY;
  if (owner === next) return;
  // Nobody's, so nothing is kept: it only has an owner now.
  if (owner === NOBODY) return chrome.storage.local.set({ [KEPT_FOR_KEY]: next });
  // Unknown (a new browser, or a copy from before this): the settings may be what the browser's own sync brought.
  try {
    await clearKept(next, owner !== undefined);
  } catch (error) {
    // The next check tries again; who is signed in is answered all the same.
    console.warn('[kept] not cleared', error);
  }
}

/** The person signed out: everything of theirs goes now. */
export async function forgetPerson(): Promise<void> {
  if ((await ownerNow()) === NOBODY) return;
  await clearKept(NOBODY, true);
}

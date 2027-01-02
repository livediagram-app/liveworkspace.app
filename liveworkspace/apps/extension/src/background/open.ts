// Where things open (extension.md): a tab, the side panel beside the current tab, or a call's small window.
import { newItemUrl } from '../shared/apps';
import { workspaceOrigin } from '../shared/env';
import type { AppName } from '@liveworkspace/sites';

export const CALL_WINDOW = { width: 420, height: 680 } as const;
export const PANEL_ITEM_KEY = 'panelItem';

export async function openTab(url: string, opener?: chrome.tabs.Tab) {
  await chrome.tabs.create({
    url,
    index: opener?.index !== undefined ? opener.index + 1 : undefined,
    windowId: opener?.windowId,
  });
}

/**
 * The side panel on `windowId`, showing `itemId` when one is named. The browser opens it only inside the click that
 * asked, so `open` goes first, before anything awaits; the panel picks the item up when it lands (it also listens).
 */
export async function openPanel(windowId: number, itemId?: string, before?: () => Promise<void>) {
  const opening = chrome.sidePanel.open({ windowId });
  if (itemId) await chrome.storage.session.set({ [PANEL_ITEM_KEY]: { itemId, windowId } });
  await before?.();
  await opening;
}

/** The window a message came from, read without awaiting: a page's tab carries it, the popup's message does not. */
export const senderWindow = (sender?: chrome.runtime.MessageSender) => sender?.tab?.windowId;

/**
 * What was left under `key` for a panel, taken once. Every window's panel hears of it, so one left for another window
 * stays where it is: the panel in `windowId` takes its own, or one that names no window.
 */
export async function takeForPanel<T extends { windowId?: number }>(
  key: string,
  windowId?: number,
): Promise<T | null> {
  const held = (await chrome.storage.session.get(key))[key] as T | undefined;
  if (!held) return null;
  if (windowId !== undefined && held.windowId !== undefined && held.windowId !== windowId)
    return null;
  await chrome.storage.session.remove(key);
  return held;
}

export const takePanelItem = async (windowId?: number): Promise<string | null> =>
  (await takeForPanel<{ itemId: string; windowId?: number }>(PANEL_ITEM_KEY, windowId))?.itemId ??
  null;

/** A call in a small window beside the person's tabs, its app's own call page. */
export async function openCallWindow(url: string) {
  const current = await chrome.windows.getLastFocused().catch(() => null);
  const left =
    current?.left !== undefined && current.width !== undefined
      ? current.left + current.width - CALL_WINDOW.width - 24
      : undefined;
  const top = current?.top !== undefined ? current.top + 80 : undefined;
  return chrome.windows.create({ url, type: 'popup', ...CALL_WINDOW, left, top, focused: true });
}

// liveworkspace.app's sign-in page, back to its Explorer once signed in (site lib/accounts.ts `signInHref`).
export const signInUrl = () =>
  `${workspaceOrigin()}/sign-in?return=${encodeURIComponent('/explorer')}`;

/**
 * What signing out runs in a liveworkspace.app page, whole (the browser sends its source, so it reads nothing outside
 * itself): this browser's phone notifications there are forgotten first, while the session holds, as the site's own
 * sign-out does (liveworkspace/docs/specs/003-accounts/push.md "Signing out", @liveworkspace/auth-client/push-sign-out,
 * whose path, key and 3 seconds these are), then the session ends.
 */
export async function signOutInPage(): Promise<boolean> {
  const send = (url: string, method: string, body: unknown, signal?: AbortSignal) =>
    fetch(url, {
      method,
      credentials: 'include',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
      ...(signal ? { signal } : {}),
    }).catch(() => null);
  try {
    const worker = await navigator.serviceWorker?.getRegistration('/');
    const device = await worker?.pushManager?.getSubscription();
    if (device) {
      const { endpoint } = device;
      await send('/api/account/push/devices', 'DELETE', { endpoint }, AbortSignal.timeout(3_000));
      await device.unsubscribe();
      localStorage.removeItem('liveworkspace:push-device:v1');
    }
  } catch {
    // No push here, or the browser keeps it from this page: the sign-out goes on.
  }
  const res = await send('/api/auth/sign-out', 'POST', {});
  return Boolean(res?.ok);
}

/**
 * Signs the browser out of liveworkspace.app, which signs the extension out with it. The accounts API refuses a
 * sign-out from the extension's own origin (better-auth's origin check), so it is sent from a liveworkspace.app page:
 * an open one, or a small one opened in the background for the moment it takes.
 */
export async function signOut(): Promise<boolean> {
  const origin = workspaceOrigin();
  const [open] = await chrome.tabs.query({ url: `${origin}/*` });
  const tab = open ?? (await chrome.tabs.create({ url: `${origin}/robots.txt`, active: false }));
  if (tab.id === undefined) return false;
  try {
    if (!open) await loaded(tab.id);
    const [ran] = await chrome.scripting.executeScript({
      target: { tabId: tab.id },
      world: 'MAIN',
      func: signOutInPage,
    });
    return ran?.result === true;
  } catch {
    return false;
  } finally {
    if (!open) await chrome.tabs.remove(tab.id).catch(() => undefined);
  }
}

/** Resolves once the tab has loaded, or after `ms` whatever it is doing. */
function loaded(tabId: number, ms = 15_000): Promise<void> {
  return new Promise((resolve) => {
    const done = () => {
      chrome.tabs.onUpdated.removeListener(onUpdated);
      clearTimeout(timer);
      resolve();
    };
    const onUpdated = (id: number, change: { status?: string }) => {
      if (id === tabId && change.status === 'complete') done();
    };
    const timer = setTimeout(done, ms);
    chrome.tabs.onUpdated.addListener(onUpdated);
  });
}

export const newUrl = (app: AppName, team?: string | null) => newItemUrl(app, team);

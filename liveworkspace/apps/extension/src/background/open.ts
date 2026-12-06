// Where things open (extension.md): a tab, the side panel beside the current tab, or a call's small window.
import { newItemUrl } from '../shared/apps';
import { workspaceOrigin } from '../shared/env';
import type { AppName } from '@liveworkspace/sites';

export const CALL_WINDOW = { width: 420, height: 680 } as const;
const PANEL_ITEM_KEY = 'panelItem';

export async function openTab(url: string, opener?: chrome.tabs.Tab) {
  await chrome.tabs.create({
    url,
    index: opener?.index !== undefined ? opener.index + 1 : undefined,
    windowId: opener?.windowId,
  });
}

/** The side panel on `windowId`, showing `itemId` when one is named (the panel reads it on opening). */
export async function openPanel(windowId: number, itemId?: string) {
  if (itemId) await chrome.storage.session.set({ [PANEL_ITEM_KEY]: itemId });
  await chrome.sidePanel.open({ windowId });
}

export async function takePanelItem(): Promise<string | null> {
  const held = (await chrome.storage.session.get(PANEL_ITEM_KEY))[PANEL_ITEM_KEY] as
    string | undefined;
  if (held) await chrome.storage.session.remove(PANEL_ITEM_KEY);
  return held ?? null;
}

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

/** Signs the browser out of liveworkspace (the site's own sign-out, better-auth's `/sign-out`), which signs the
 *  extension out with it. */
export async function signOut(): Promise<boolean> {
  const res = await fetch(`${workspaceOrigin()}/api/auth/sign-out`, {
    method: 'POST',
    credentials: 'include',
    headers: { 'Content-Type': 'application/json' },
    body: '{}',
  }).catch(() => null);
  return Boolean(res?.ok);
}
export const newUrl = (app: AppName, team?: string | null) => newItemUrl(app, team);

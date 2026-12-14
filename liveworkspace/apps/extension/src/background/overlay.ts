// The page overlay, injected into the tab the person acts on (activeTab) the first time it is asked for there.
import { OVERLAY_SCRIPT, type OverlayCommand } from '../shared/overlay';

/** Shows the overlay on `tabId`; false where the browser lets no extension in (its own pages, the Web Store). */
export async function showOverlay(tabId: number, command: OverlayCommand): Promise<boolean> {
  try {
    const [probe] = await chrome.scripting.executeScript({
      target: { tabId },
      func: () =>
        Boolean((globalThis as { __liveworkspaceOverlay?: boolean }).__liveworkspaceOverlay),
    });
    if (!probe?.result)
      await chrome.scripting.executeScript({ target: { tabId }, files: [OVERLAY_SCRIPT] });
    await chrome.tabs.sendMessage(tabId, command);
    return true;
  } catch {
    return false;
  }
}

/** The tab a surface acts on: the sender's own tab, else the active tab of the last focused window. */
export async function actingTab(
  sender?: chrome.runtime.MessageSender,
): Promise<chrome.tabs.Tab | null> {
  if (sender?.tab?.id !== undefined) return sender.tab;
  const [tab] = await chrome.tabs.query({ active: true, lastFocusedWindow: true });
  return tab ?? null;
}

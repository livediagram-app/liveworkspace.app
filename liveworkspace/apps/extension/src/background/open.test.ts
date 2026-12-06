import { beforeEach, describe, expect, it, vi } from 'vitest';
import { resetChrome } from '../test/setup';
import {
  CALL_WINDOW,
  newUrl,
  openCallWindow,
  openPanel,
  openTab,
  signInUrl,
  signOut,
  takePanelItem,
} from './open';

let chromeStub: ReturnType<typeof resetChrome>;
beforeEach(() => {
  chromeStub = resetChrome();
});

describe('open', () => {
  it('opens a tab beside the one acted on', async () => {
    await openTab('https://a', { index: 3, windowId: 2 } as chrome.tabs.Tab);
    expect(chromeStub.tabs.create).toHaveBeenCalledWith({
      url: 'https://a',
      index: 4,
      windowId: 2,
    });
    await openTab('https://b');
    expect(chromeStub.tabs.create).toHaveBeenLastCalledWith({
      url: 'https://b',
      index: undefined,
      windowId: undefined,
    });
  });

  it('opens the side panel, holding the item it should show once', async () => {
    await openPanel(5, 'item1');
    expect(chromeStub.sidePanel.open).toHaveBeenCalledWith({ windowId: 5 });
    expect(await takePanelItem()).toBe('item1');
    expect(await takePanelItem()).toBeNull();
    await openPanel(5);
    expect(await takePanelItem()).toBeNull();
  });

  it('opens a call as a small window at the right of the current one', async () => {
    const win = await openCallWindow('https://call');
    expect(chromeStub.windows.create).toHaveBeenCalledWith({
      url: 'https://call',
      type: 'popup',
      ...CALL_WINDOW,
      left: 1400 - CALL_WINDOW.width - 24,
      top: 80,
      focused: true,
    });
    expect(win?.id).toBe(77);
    chromeStub.windows.getLastFocused.mockRejectedValueOnce(new Error('none'));
    await openCallWindow('https://call2');
    expect(chromeStub.windows.create).toHaveBeenLastCalledWith(
      expect.objectContaining({ left: undefined, top: undefined }),
    );
  });

  it('builds the sign-in and new links, and signs out through the site', async () => {
    expect(signInUrl()).toBe('https://www.liveworkspace.app/sign-in?return=%2Fexplorer');
    expect(newUrl('liveplanner', 't1')).toContain('team=t1');
    const fetch = vi
      .spyOn(globalThis, 'fetch')
      .mockResolvedValueOnce(new Response('{}', { status: 200 }));
    expect(await signOut()).toBe(true);
    expect(fetch).toHaveBeenCalledWith(
      'https://www.liveworkspace.app/api/auth/sign-out',
      expect.objectContaining({ method: 'POST', credentials: 'include' }),
    );
    fetch.mockRejectedValueOnce(new TypeError('offline'));
    expect(await signOut()).toBe(false);
    fetch.mockRestore();
  });
});

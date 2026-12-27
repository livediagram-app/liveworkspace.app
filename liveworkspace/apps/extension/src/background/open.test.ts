import { beforeEach, describe, expect, it, vi, type Mock } from 'vitest';
import { resetChrome } from '../test/setup';
import {
  CALL_WINDOW,
  newUrl,
  openCallWindow,
  openPanel,
  senderWindow,
  openTab,
  signInUrl,
  signOut,
  signOutInPage,
  takeForPanel,
  takePanelItem,
} from './open';

let chromeStub: ReturnType<typeof resetChrome>;
const mock = (f: unknown) => f as Mock<(...args: unknown[]) => unknown>;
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

  it('leaves an item for the panel of the window that asked, never another window’s', async () => {
    await openPanel(5, 'item1');
    // Window 8's open panel hears of it too.
    expect(await takePanelItem(8)).toBeNull();
    expect(await takePanelItem(5)).toBe('item1');
    await chromeStub.storage.session.set({ pendingAsk: { question: 'Why?', at: 1 } });
    // One that names no window is any panel's.
    expect(await takeForPanel('pendingAsk', 8)).toEqual({ question: 'Why?', at: 1 });
    expect(await takeForPanel('pendingAsk', 8)).toBeNull();
  });

  it('asks for the panel before anything awaits, so the click that asked still counts', async () => {
    const order: string[] = [];
    chromeStub.sidePanel.open.mockImplementationOnce(async () => void order.push('open'));
    const set = chromeStub.storage.session.set;
    const before = vi.fn(async () => void order.push('before'));
    const opening = openPanel(5, 'item2', before);
    // Called synchronously: no await has run yet.
    expect(chromeStub.sidePanel.open).toHaveBeenCalledWith({ windowId: 5 });
    await opening;
    expect(set).toHaveBeenCalled();
    expect(order).toEqual(['open', 'before']);
    expect(senderWindow({ tab: { windowId: 8 } } as chrome.runtime.MessageSender)).toBe(8);
    expect(senderWindow({})).toBeUndefined();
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
  });

  it('signs out from an open liveworkspace.app page, as the site refuses the extension’s own origin', async () => {
    mock(chromeStub.tabs.query).mockResolvedValueOnce([{ id: 4 }]);
    chromeStub.scripting.executeScript.mockResolvedValueOnce([{ result: true }]);
    expect(await signOut()).toBe(true);
    const call = mock(chromeStub.scripting.executeScript).mock.calls[0]?.[0] as {
      target: { tabId: number };
      world: string;
      func: () => Promise<boolean>;
    };
    expect(call.target).toEqual({ tabId: 4 });
    expect(call.world).toBe('MAIN');
    expect(chromeStub.tabs.remove).not.toHaveBeenCalled();
    // What runs in the page: a same-origin sign-out.
    const fetch = vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce(new Response('{}'));
    expect(await call.func()).toBe(true);
    expect(fetch).toHaveBeenCalledWith(
      '/api/auth/sign-out',
      expect.objectContaining({ method: 'POST', credentials: 'include' }),
    );
    fetch.mockRejectedValueOnce(new TypeError('offline'));
    expect(await call.func()).toBe(false);
    fetch.mockRestore();
  });

  it('forgets this browser’s phone notifications before the session ends, as the site’s sign-out does', async () => {
    const order: string[] = [];
    const fetch = vi.spyOn(globalThis, 'fetch').mockImplementation(async (url, init) => {
      order.push(`${init?.method} ${url as string} ${init?.body as string}`);
      return new Response('{}');
    });
    const device = {
      endpoint: 'https://push.example/1',
      unsubscribe: async () => {
        order.push('unsubscribe');
        return true;
      },
    };
    const getSubscription = vi.fn<() => Promise<typeof device | null>>(async () => device);
    vi.stubGlobal('navigator', {
      serviceWorker: { getRegistration: async () => ({ pushManager: { getSubscription } }) },
    });
    localStorage.setItem('liveworkspace:push-device:v1', 'd1');
    try {
      expect(await signOutInPage()).toBe(true);
      expect(order).toEqual([
        'DELETE /api/account/push/devices {"endpoint":"https://push.example/1"}',
        'unsubscribe',
        'POST /api/auth/sign-out {}',
      ]);
      expect(localStorage.getItem('liveworkspace:push-device:v1')).toBeNull();
      // None here: the session alone. A browser that refuses the read signs out all the same.
      getSubscription.mockResolvedValueOnce(null);
      expect(await signOutInPage()).toBe(true);
      getSubscription.mockRejectedValueOnce(new Error('blocked'));
      expect(await signOutInPage()).toBe(true);
      expect(order.slice(3)).toEqual(['POST /api/auth/sign-out {}', 'POST /api/auth/sign-out {}']);
    } finally {
      vi.unstubAllGlobals();
      fetch.mockRestore();
    }
  });

  it('opens a small page in the background to sign out when none is open, then closes it', async () => {
    chromeStub.tabs.create.mockResolvedValueOnce({ id: 12 });
    chromeStub.scripting.executeScript.mockResolvedValueOnce([{ result: false }]);
    const out = signOut();
    await vi.waitFor(() => expect(chromeStub.tabs.create).toHaveBeenCalled());
    expect(chromeStub.tabs.create).toHaveBeenCalledWith({
      url: 'https://www.liveworkspace.app/robots.txt',
      active: false,
    });
    chromeStub.tabs.onUpdated.fire(12, { status: 'complete' });
    expect(await out).toBe(false);
    expect(chromeStub.tabs.remove).toHaveBeenCalledWith(12);
    chromeStub.scripting.executeScript.mockRejectedValueOnce(new Error('gone'));
    mock(chromeStub.tabs.query).mockResolvedValueOnce([{ id: 4 }]);
    expect(await signOut()).toBe(false);
  });
});

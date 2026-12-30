// @vitest-environment jsdom
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { EXTENSION_ID, EXTENSION_STORE_URL } from '@liveworkspace/sites/extension';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { accountCategories } from '../../account-model';
import { ExtensionPanel } from './ExtensionPanel';
import {
  browserKind,
  canAskExtension,
  DETECT_TIMEOUT_MS,
  detectExtension,
  type ExtensionPresence,
  type PageRuntime,
} from './extension-detect';
import { EXTENSION_HELP_PATH, extensionHelpUrl } from './extension-links';

// Settings › Browser Extension (liveworkspace/docs/specs/010-site/site.md "Settings", Browser Extension): what it
// does, then Add to Chrome (the store listing) and Learn More when the extension isn't installed, or Connected and how
// to find it in Chrome when it is (Work Tracker 1667).
(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

let host: HTMLDivElement;
let root: Root;
beforeEach(() => {
  host = document.createElement('div');
  document.body.append(host);
  root = createRoot(host);
});
afterEach(() => {
  act(() => root.unmount());
  host.remove();
  delete (globalThis as { chrome?: unknown }).chrome;
  vi.useRealTimers();
});

const link = (name: string) => [...host.querySelectorAll('a')].find((a) => a.textContent === name);

const answer = (presence: ExtensionPresence) => () => Promise.resolve(presence);

async function renderPanel(props: Parameters<typeof ExtensionPanel>[0]) {
  await act(async () => root.render(<ExtensionPanel {...props} />));
}

describe('Browser Extension, not installed', () => {
  it('links Add to Chrome straight to the store listing, in a new tab, and says nothing is coming soon', async () => {
    await renderPanel({ detect: answer({ installed: false }), browser: 'chromium' });
    expect(host.textContent).toContain('a command bar on Alt L');
    expect(link('Add to Chrome')!.href).toBe(EXTENSION_STORE_URL);
    expect(link('Add to Chrome')!.target).toBe('_blank');
    expect(link('Add to Chrome')!.rel).toContain('noopener');
    expect(link('Learn More')!.href).toBe(extensionHelpUrl());
    expect(link('Learn More')!.href).toContain(EXTENSION_HELP_PATH);
    expect(host.textContent).toContain('Free from the Chrome Web Store');
    expect(host.textContent?.toLowerCase()).not.toContain('soon');
    expect(host.textContent).not.toContain('Connected');
  });

  it('offers Reload for an extension added or updated after the page loaded, where it can run', async () => {
    const reload = vi.fn();
    await renderPanel({ detect: answer({ installed: false }), browser: 'chromium', reload });
    expect(host.textContent).toContain('Installed it already? Reload this page.');
    const button = [...host.querySelectorAll('button')].find((b) => b.textContent === 'Reload')!;
    expect(button.type).toBe('button');
    act(() => button.click());
    expect(reload).toHaveBeenCalledOnce();

    await renderPanel({ detect: answer({ installed: false }), browser: 'edge', reload });
    expect(host.textContent).toContain('Installed it already?');
    await renderPanel({ detect: answer({ installed: false }), browser: 'unsupported', reload });
    expect(host.textContent).not.toContain('Installed it already?');
    act(() => root.unmount());
    root = createRoot(host);
    await renderPanel({
      detect: answer({ installed: true, version: '1', settings: false }),
      browser: 'chromium',
      reload,
    });
    expect(host.textContent).not.toContain('Installed it already?');
  });

  it('is the store listing of the published item', () => {
    expect(EXTENSION_STORE_URL).toBe(
      `https://chromewebstore.google.com/detail/liveworkspace/${EXTENSION_ID}`,
    );
  });

  it('shows the install state on the first paint when no extension can be asked', () => {
    expect(canAskExtension()).toBe(false);
    act(() => root.render(<ExtensionPanel browser="chromium" />));
    expect(host.querySelector('[aria-busy]')).toBeNull();
    expect(link('Add to Chrome')!.href).toBe(EXTENSION_STORE_URL);
  });

  it('tells Edge to allow other stores, and a browser it cannot run in where it can', async () => {
    await renderPanel({ detect: answer({ installed: false }), browser: 'edge' });
    expect(host.textContent).toContain('Allow extensions from other stores');
    expect(link('Add to Chrome')!.href).toBe(EXTENSION_STORE_URL);
    await renderPanel({ detect: answer({ installed: false }), browser: 'unsupported' });
    expect(host.textContent).toContain('on a computer');
  });

  it('keeps the space empty while it asks, then shows the answer', async () => {
    let reply: (p: ExtensionPresence) => void = () => {};
    const detect = () => new Promise<ExtensionPresence>((resolve) => (reply = resolve));
    await renderPanel({ detect, browser: 'chromium' });
    expect(host.querySelector('[aria-busy]')).not.toBeNull();
    expect(link('Add to Chrome')).toBeUndefined();
    await act(async () => reply({ installed: false }));
    expect(host.querySelector('[aria-busy]')).toBeNull();
    expect(link('Add to Chrome')).toBeDefined();
  });
});

describe('Browser Extension, installed', () => {
  it('says it is connected, how to find and pin it, and offers no install button', async () => {
    await renderPanel({
      detect: answer({ installed: true, version: '1.4.0', settings: false }),
      browser: 'chromium',
    });
    expect(host.textContent).toContain('Connected: the extension is installed in this browser.');
    expect(host.textContent).toContain('Find it in Chrome');
    expect(host.textContent).toContain('Click the puzzle piece');
    expect(host.textContent).toContain('Click the pin beside liveworkspace');
    expect(link('Add to Chrome')).toBeUndefined();
    expect(link('Learn More')!.href).toContain(EXTENSION_HELP_PATH);
    // The answer is announced.
    expect(host.querySelector('[aria-live="polite"]')?.textContent).toContain('Connected');
  });

  it('asks the real extension through the page’s chrome.runtime when one is there', async () => {
    (globalThis as { chrome?: unknown }).chrome = {
      runtime: {
        sendMessage: (_id: string, _m: unknown, cb: (r: unknown) => void) =>
          cb({ type: 'hello', version: '2.0.0' }),
      },
    };
    await renderPanel({ browser: 'chromium' });
    expect(host.textContent).toContain('Connected');
  });

  it('ignores an answer that lands after the panel closed', async () => {
    let reply: (p: ExtensionPresence) => void = () => {};
    await renderPanel({
      detect: () => new Promise((resolve) => (reply = resolve)),
      browser: 'chromium',
    });
    act(() => root.unmount());
    await act(async () => reply({ installed: true, version: '1', settings: true }));
    root = createRoot(host);
    expect(host.textContent).toBe('');
  });
});

describe('detectExtension', () => {
  const runtime = (respond: (cb: (r: unknown) => void, rt: PageRuntime) => void) => {
    const rt: PageRuntime = {
      sendMessage: vi.fn((_id: string, _m: unknown, cb: (r: unknown) => void) => respond(cb, rt)),
    };
    return rt;
  };

  it('is installed when the extension says hello, sent to the store item', async () => {
    const rt = runtime((cb) => cb({ type: 'hello', version: '3.1.0' }));
    await expect(detectExtension({ runtime: rt })).resolves.toEqual({
      installed: true,
      version: '3.1.0',
      settings: false,
    });
    expect(rt.sendMessage).toHaveBeenCalledWith(
      EXTENSION_ID,
      { type: 'hello' },
      expect.any(Function),
    );
  });

  it('is not installed with no runtime, a browser error, a strange answer or a throw', async () => {
    await expect(detectExtension({ runtime: undefined })).resolves.toEqual({ installed: false });
    await expect(detectExtension({ runtime: {} })).resolves.toEqual({ installed: false });
    const missing = runtime((cb, rt) => {
      rt.lastError = { message: 'Could not establish connection. Receiving end does not exist.' };
      cb(undefined);
    });
    await expect(detectExtension({ runtime: missing })).resolves.toEqual({ installed: false });
    for (const odd of [
      undefined,
      null,
      'hello',
      { type: 'hello' },
      { type: 'other', version: '1' },
    ]) {
      await expect(detectExtension({ runtime: runtime((cb) => cb(odd)) })).resolves.toEqual({
        installed: false,
      });
    }
    const throws = runtime(() => {
      throw new Error('Invalid extension id');
    });
    await expect(detectExtension({ runtime: throws })).resolves.toEqual({ installed: false });
  });

  it('gives up after the timeout when nothing answers, and a late answer changes nothing', async () => {
    vi.useFakeTimers();
    let late: (r: unknown) => void = () => {};
    const found = detectExtension({ runtime: runtime((cb) => (late = cb)) });
    vi.advanceTimersByTime(DETECT_TIMEOUT_MS);
    await expect(found).resolves.toEqual({ installed: false });
    late({ type: 'hello', version: '1' });
    await expect(found).resolves.toEqual({ installed: false });
  });
});

describe('browserKind', () => {
  it('tells Chromium browsers, Edge, and the browsers it cannot run in apart', () => {
    const chrome =
      'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36';
    expect(browserKind(chrome)).toBe('chromium');
    expect(browserKind(`${chrome} Edg/131.0.0.0`)).toBe('edge');
    expect(
      browserKind('Mozilla/5.0 (X11; Linux x86_64; rv:133.0) Gecko/20100101 Firefox/133.0'),
    ).toBe('unsupported');
    expect(
      browserKind(
        'Mozilla/5.0 (Macintosh; Intel Mac OS X 14_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Safari/605.1.15',
      ),
    ).toBe('unsupported');
    expect(
      browserKind(
        'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36',
      ),
    ).toBe('unsupported');
    expect(browserKind()).toBe('unsupported'); // jsdom
  });

  // Brave sends Chrome's own user agent (older builds added a Brave/ token), and installs from the same store listing.
  // Detection never reads the browser at all, only the page's chrome.runtime, which Brave gives a page as Chrome does
  // (checked with the store's 0.1.2 and main's build in Brave 159 and Chromium, Work Tracker 2047).
  it('reads Brave as a Chromium browser', () => {
    const brave =
      'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/143.0.0.0 Safari/537.36';
    expect(browserKind(brave)).toBe('chromium');
    expect(browserKind(`${brave} Brave/143`)).toBe('chromium');
  });
});

describe('Browser Extension in Settings', () => {
  it('is an Account category after Your Data, before the Developers’ API Tokens, where the host draws it', () => {
    const render = () => null;
    const section = {
      all: {},
      set: () => {},
      renderDataExport: render,
      renderExtension: render,
      renderTokens: render,
    };
    const categories = accountCategories(section);
    expect(categories.map((c) => c.id)).toEqual([
      'notifications',
      'privacy',
      'accessibility',
      'data',
      'extension',
      'tokens',
    ]);
    const row = categories.find((c) => c.id === 'extension')?.rows[0];
    expect(row).toMatchObject({
      kind: 'custom',
      key: 'browserExtension',
      label: 'Browser Extension',
    });
    expect(row?.kind === 'custom' && row.render).toBe(render);
    expect(accountCategories({ all: {}, set: () => {} }).some((c) => c.id === 'extension')).toBe(
      false,
    );
  });

  it('builds its help link on liveworkspace.app', () => {
    expect(extensionHelpUrl('https://www.liveworkspace.app')).toBe(
      'https://www.liveworkspace.app/help/supported-devices/browser-extension/',
    );
  });
});

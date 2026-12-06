import { beforeEach, describe, expect, it } from 'vitest';
import { resetChrome } from '../test/setup';
import { actingTab, showOverlay } from './overlay';

let chromeStub: ReturnType<typeof resetChrome>;
beforeEach(() => {
  chromeStub = resetChrome();
});

describe('showOverlay', () => {
  it('injects the overlay the first time, then only sends the command', async () => {
    expect(await showOverlay(4, { overlay: 'command' })).toBe(true);
    expect(chromeStub.scripting.executeScript).toHaveBeenCalledWith({
      target: { tabId: 4 },
      files: ['content/overlay.js'],
    });
    expect(chromeStub.tabs.sendMessage).toHaveBeenCalledWith(4, { overlay: 'command' });
    chromeStub.scripting.executeScript.mockClear();
    chromeStub.scripting.executeScript.mockResolvedValueOnce([{ result: true }]);
    await showOverlay(4, { overlay: 'capture' });
    expect(chromeStub.scripting.executeScript).toHaveBeenCalledTimes(1);
  });

  it('answers false where the browser keeps extensions out', async () => {
    chromeStub.scripting.executeScript.mockRejectedValueOnce(
      new Error('Cannot access a chrome:// URL'),
    );
    expect(await showOverlay(4, { overlay: 'command' })).toBe(false);
  });
});

describe('actingTab', () => {
  it('is the sender’s tab, else the active tab of the last focused window', async () => {
    expect(await actingTab({ tab: { id: 3 } } as chrome.runtime.MessageSender)).toEqual({ id: 3 });
    chromeStub.tabs.query.mockResolvedValueOnce([{ id: 8 }] as never);
    expect(await actingTab()).toEqual({ id: 8 });
    expect(await actingTab({})).toBeNull();
  });
});

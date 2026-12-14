import { beforeEach, describe, expect, it, vi } from 'vitest';
import { resetChrome } from '../test/setup';
import { DEFAULT_SETTINGS, onSettings, readSettings, writeSettings } from './settings';

beforeEach(() => {
  resetChrome();
});

describe('settings', () => {
  it('starts from the defaults: Live links and the new tab off', async () => {
    expect(await readSettings()).toEqual(DEFAULT_SETTINGS);
    expect(DEFAULT_SETTINGS.liveLinks).toBe(false);
    expect(DEFAULT_SETTINGS.newTab).toBe(false);
  });

  it('keeps a change in the synced store and tells listeners', async () => {
    const seen = vi.fn();
    const off = onSettings(seen);
    await writeSettings({
      appearance: 'dark',
      lastPlaces: { card: { itemId: 'p1', title: 'Plan' } },
    });
    expect(await readSettings()).toMatchObject({
      appearance: 'dark',
      newTab: false,
      lastPlaces: { card: { itemId: 'p1' } },
    });
    expect(seen).toHaveBeenCalledWith(expect.objectContaining({ appearance: 'dark' }));
    off();
    await writeSettings({ newTab: true });
    expect(seen).toHaveBeenCalledTimes(1);
  });

  it('ignores other keys and other stores', async () => {
    const seen = vi.fn();
    onSettings(seen);
    await chrome.storage.sync.set({ other: 1 });
    await chrome.storage.session.set({ settings: {} });
    expect(seen).not.toHaveBeenCalled();
  });
});

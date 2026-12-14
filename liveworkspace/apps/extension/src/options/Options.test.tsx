import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi, type Mock } from 'vitest';
import { readSettings, writeSettings } from '../shared/settings';
import { resetChrome } from '../test/setup';
import { ALL_SITES, Options, SHORTCUTS_PAGE } from './Options';

const mock = (f: unknown) => f as Mock<(...args: unknown[]) => unknown>;

beforeEach(() => {
  resetChrome();
  globalThis.matchMedia ??= (() => ({
    matches: false,
    addEventListener() {},
    removeEventListener() {},
  })) as unknown as typeof matchMedia;
  mock(chrome.runtime.sendMessage).mockImplementation(async (message: unknown) => {
    const { rpc } = message as { rpc: string };
    return rpc === 'session'
      ? { ok: true, value: { signedIn: true, sub: 'me', email: 'ada@example.com', teams: [] } }
      : { ok: true, value: null };
  });
  Object.assign(chrome.commands, {
    getAll: async () => [
      { name: '_execute_action', description: '', shortcut: 'Alt+Shift+L' },
      { name: 'capture', description: 'Capture part of this page', shortcut: '' },
    ],
  });
});
afterEach(cleanup);

async function liveLinks() {
  const toggle = await screen.findByRole('switch', { name: 'Live links' });
  await vi.waitFor(() => expect((toggle as HTMLButtonElement).disabled).toBe(false));
  return toggle;
}

describe('options', () => {
  it('turns Live links on by asking the browser for every site, then saving', async () => {
    mock(chrome.permissions.request).mockResolvedValue(true);
    render(<Options />);
    const toggle = await liveLinks();
    expect(toggle.getAttribute('aria-checked')).toBe('false');
    await act(async () => fireEvent.click(toggle));
    expect(mock(chrome.permissions.request)).toHaveBeenCalledWith({ origins: [ALL_SITES] });
    expect((await readSettings()).liveLinks).toBe(true);
    expect(toggle.getAttribute('aria-checked')).toBe('true');
  });

  it('stays off and says so when the browser refuses', async () => {
    mock(chrome.permissions.request).mockResolvedValue(false);
    render(<Options />);
    const toggle = await liveLinks();
    await act(async () => fireEvent.click(toggle));
    expect((await readSettings()).liveLinks).toBe(false);
    expect(screen.getByText(/didn’t allow it/)).toBeTruthy();
  });

  it('turning it off saves and gives every site back', async () => {
    await writeSettings({ liveLinks: true });
    mock(chrome.permissions.contains).mockResolvedValue(true);
    render(<Options />);
    const toggle = await liveLinks();
    await vi.waitFor(() => expect(toggle.getAttribute('aria-checked')).toBe('true'));
    await act(async () => fireEvent.click(toggle));
    expect((await readSettings()).liveLinks).toBe(false);
    expect(mock(chrome.permissions.remove)).toHaveBeenCalledWith({ origins: [ALL_SITES] });
  });

  it('saves the other switches and the look, and lists the shortcuts', async () => {
    render(<Options />);
    const newTab = await screen.findByRole('switch', { name: 'Your day on the new tab' });
    await vi.waitFor(() => expect((newTab as HTMLButtonElement).disabled).toBe(false));
    await act(async () => fireEvent.click(newTab));
    await act(async () =>
      fireEvent.click(screen.getByRole('switch', { name: 'Call notifications' })),
    );
    await act(async () => fireEvent.click(screen.getByRole('radio', { name: 'Dark' })));
    const s = await readSettings();
    expect([s.newTab, s.callNotifications, s.appearance]).toEqual([true, false, 'dark']);
    expect(await screen.findByText('Open liveworkspace')).toBeTruthy();
    expect(screen.getByText('Not set')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Change Shortcuts' }));
    expect(mock(chrome.tabs.create)).toHaveBeenCalledWith({ url: SHORTCUTS_PAGE });
  });

  it('shows the account and signs out', async () => {
    render(<Options />);
    expect(await screen.findByText(/As ada@example.com/)).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Sign Out' }));
    expect(mock(chrome.runtime.sendMessage)).toHaveBeenCalledWith({
      rpc: 'signOut',
      arg: undefined,
    });
  });
});

import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi, type Mock } from 'vitest';
import { readSettings } from '../shared/settings';
import { resetChrome } from '../test/setup';
import { ALL_SITES } from './Options';
import { Welcome } from './Welcome';

const mock = (f: unknown) => f as Mock<(...args: unknown[]) => unknown>;

function session(value: unknown) {
  mock(chrome.runtime.sendMessage).mockImplementation(async (message: unknown) => {
    const { rpc } = message as { rpc: string };
    return rpc === 'session' ? { ok: true, value } : { ok: true, value: null };
  });
}

beforeEach(() => {
  resetChrome();
  globalThis.matchMedia ??= (() => ({
    matches: false,
    addEventListener() {},
    removeEventListener() {},
  })) as unknown as typeof matchMedia;
  session({ signedIn: true, sub: 'me', email: 'ada@example.com', teams: [] });
});
afterEach(cleanup);

describe('first run', () => {
  it('saves the look and the new tab as they are picked', async () => {
    render(<Welcome />);
    expect(await screen.findByText('ada@example.com')).toBeTruthy();
    await act(async () => fireEvent.click(screen.getByRole('radio', { name: /Dark/ })));
    expect((await readSettings()).appearance).toBe('dark');
    await act(async () => fireEvent.click(screen.getByRole('radio', { name: /^Your Day/ })));
    expect((await readSettings()).newTab).toBe(true);
    expect(screen.getByRole('radio', { name: /^Your Day/ }).getAttribute('aria-checked')).toBe(
      'true',
    );
    await act(async () => fireEvent.click(screen.getByRole('radio', { name: /Browser’s Own/ })));
    expect((await readSettings()).newTab).toBe(false);
  });

  it('turns Live links on by asking the browser, and says when it refuses', async () => {
    mock(chrome.permissions.request).mockResolvedValueOnce(false);
    render(<Welcome />);
    const toggle = await screen.findByRole('switch', { name: 'Live links' });
    await vi.waitFor(() => expect((toggle as HTMLButtonElement).disabled).toBe(false));
    await act(async () => fireEvent.click(toggle));
    expect(chrome.permissions.request).toHaveBeenCalledWith({ origins: [ALL_SITES] });
    expect(await screen.findByText(/didn’t allow it/)).toBeTruthy();
    expect((await readSettings()).liveLinks).toBe(false);
    await act(async () => fireEvent.click(toggle));
    await vi.waitFor(async () => expect((await readSettings()).liveLinks).toBe(true));
  });

  it('offers Sign In when signed out, and closes its tab when done', async () => {
    session({ signedIn: false });
    render(<Welcome />);
    fireEvent.click(await screen.findByRole('button', { name: 'Sign In' }));
    expect(chrome.runtime.sendMessage).toHaveBeenCalledWith({ rpc: 'signIn', arg: undefined });
    await act(async () => fireEvent.click(screen.getByRole('button', { name: 'Done' })));
    await vi.waitFor(() => expect(chrome.tabs.remove).toHaveBeenCalledWith(31));
  });
});

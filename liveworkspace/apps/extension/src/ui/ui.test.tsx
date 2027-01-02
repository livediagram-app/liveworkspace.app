import {
  act,
  cleanup,
  fireEvent,
  render,
  renderHook,
  screen,
  waitFor,
} from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { resetChrome } from '../test/setup';
import { writeSettings } from '../shared/settings';
import { TipButton } from './TipButton';
import { HelpClose } from './HelpClose';
import { HELP } from '../shared/help';
import type { ItemView } from '../shared/types';

const rpc = vi.hoisted(() => ({ preview: vi.fn(), session: vi.fn(), signIn: vi.fn() }));
vi.mock('./rpc', () => ({ rpc }));

import { Avatar, colourOf, initialsOf } from './Avatar';
import { forgetCached } from '../shared/cached';
import { useDebounced, useEnterWhenFound, useLoad, useSession } from './hooks';
import { ItemRow, liveLine } from './ItemCard';
import { Preview } from './Preview';
import { Failed } from './SignedOut';
import { appearanceOf, useAppearance } from './theme';

const item: ItemView = {
  id: 'a',
  app: 'liveplanner',
  title: 'Q1 Launch',
  url: 'u',
  teamId: null,
  updatedAt: 1,
  summary: null,
  editor: null,
  call: null,
};

let dark = false;
beforeEach(() => {
  resetChrome();
  vi.clearAllMocks();
  dark = false;
  window.matchMedia = vi.fn(() => ({
    matches: dark,
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
  })) as never;
});
afterEach(cleanup);

describe('Avatar', () => {
  it('draws initials in the person’s colour, or one from their name', () => {
    expect(initialsOf('Priya Shah')).toBe('PS');
    expect(initialsOf('Lee')).toBe('LE');
    expect(initialsOf('  ')).toBe('?');
    expect(initialsOf('Ana Maria Ruiz')).toBe('AR');
    expect(colourOf('Sam')).toBe(colourOf('Sam'));
    render(<Avatar name="Sam Lee" colour="#123456" ring="#fff" />);
    expect(screen.getByText('SL').getAttribute('style')).toContain('rgb(18, 52, 86)');
  });
});

describe('liveLine and ItemRow', () => {
  it('says a call, an editor, or the app and age', () => {
    expect(liveLine({ ...item, call: { people: 1, names: ['A'], link: 'l' } })).toEqual({
      text: 'In a call · 1 person',
      live: true,
    });
    expect(liveLine({ ...item, call: { people: 3, names: [], link: 'l' } }).text).toBe(
      'In a call · 3 people',
    );
    expect(liveLine({ ...item, editor: 'Sam' })).toEqual({
      text: 'Sam edited it lately',
      live: true,
    });
    expect(liveLine(item).live).toBe(false);
  });

  it('picks and hovers a row', () => {
    const onPick = vi.fn();
    const onHover = vi.fn();
    render(
      <ItemRow item={{ ...item, editor: 'Sam' }} selected onPick={onPick} onHover={onHover} />,
    );
    const row = screen.getByRole('option');
    expect(row.getAttribute('aria-selected')).toBe('true');
    fireEvent.mouseMove(row);
    fireEvent.click(row);
    expect(onHover).toHaveBeenCalled();
    expect(onPick).toHaveBeenCalledWith(expect.objectContaining({ id: 'a' }));
  });
});

describe('Preview', () => {
  it('shows the preview, and the app’s mark when there is none or it fails', async () => {
    rpc.preview.mockResolvedValueOnce('data:image/svg+xml,<svg/>');
    const { unmount } = render(<Preview item={item} appearance="light" fit="contain" />);
    const img = await screen.findByRole('img', { name: 'Preview of Q1 Launch' });
    expect(img.className).toContain('object-contain');
    fireEvent.error(img);
    await waitFor(() =>
      expect(screen.queryByRole('img', { name: 'Preview of Q1 Launch' })).toBeNull(),
    );
    unmount();
    rpc.preview.mockRejectedValueOnce(new Error('no'));
    render(<Preview item={item} appearance="dark" />);
    await waitFor(() =>
      expect(rpc.preview).toHaveBeenLastCalledWith({ id: 'a', v: 1, appearance: 'dark' }),
    );
  });
});

describe('Failed', () => {
  it('offers a retry', () => {
    const retry = vi.fn();
    render(<Failed message="Nope" onRetry={retry} />);
    fireEvent.click(screen.getByRole('button', { name: 'Try Again' }));
    expect(retry).toHaveBeenCalled();
  });
});

describe('hooks', () => {
  it('paints the held session, asks afresh on opening and again on focus, and is signed out only by an answer', async () => {
    rpc.session
      .mockResolvedValueOnce({ signedIn: true })
      .mockResolvedValueOnce({ signedIn: true })
      .mockRejectedValueOnce(new Error('offline'))
      .mockResolvedValueOnce({ signedIn: false });
    const { result } = renderHook(() => useSession());
    await waitFor(() => expect(result.current.session).toEqual({ signedIn: true }));
    expect(rpc.session).toHaveBeenNthCalledWith(1, {});
    localStorage.setItem('lw-cache:list', '["kept"]');
    act(() => void window.dispatchEvent(new Event('focus')));
    await waitFor(() => expect(rpc.session).toHaveBeenCalledTimes(3));
    await act(async () => undefined);
    expect(rpc.session).toHaveBeenCalledWith({ fresh: true });
    // Offline is not signed out: the person stays, and so do the kept lists.
    expect(result.current.session).toEqual({ signedIn: true });
    expect(localStorage.getItem('lw-cache:list')).toBe('["kept"]');
    act(() => void window.dispatchEvent(new Event('focus')));
    await waitFor(() => expect(result.current.session).toEqual({ signedIn: false }));
    expect(localStorage.getItem('lw-cache:list')).toBeNull();
  });

  it('offers Sign In when nothing answers who is signed in', async () => {
    rpc.session.mockRejectedValueOnce(new Error('x')).mockRejectedValueOnce(new Error('x'));
    const { result } = renderHook(() => useSession());
    await waitFor(() => expect(result.current.session).toEqual({ signedIn: false }));
  });

  it('shows the kept answer at once, replaces it with the new one, and drops kept answers on sign-out', async () => {
    localStorage.setItem('lw-cache:owner', 'u1');
    localStorage.setItem('lw-cache:list', JSON.stringify(['kept']));
    let answer: (v: string[]) => void = () => undefined;
    const load = vi.fn(() => new Promise<string[]>((r) => (answer = r)));
    const { result } = renderHook(() => useLoad(load, [], 'list'));
    expect(result.current.data).toEqual(['kept']);
    expect(result.current.loading).toBe(true);
    act(() => answer(['fresh']));
    await waitFor(() => expect(result.current.data).toEqual(['fresh']));
    expect(JSON.parse(localStorage.getItem('lw-cache:list') ?? 'null')).toEqual(['fresh']);
    forgetCached();
    expect(localStorage.getItem('lw-cache:list')).toBeNull();
  });

  it('shows Sign In the moment the background says the person signed out, and keeps no list that lands after', async () => {
    const ada = { signedIn: true, sub: 'u1', email: null, name: null, teams: [] };
    rpc.session.mockResolvedValue(ada);
    const page = renderHook(() => useSession());
    await waitFor(() => expect(page.result.current.session).toEqual(ada));
    let answer: (v: string[]) => void = () => undefined;
    const list = renderHook(() =>
      useLoad(() => new Promise<string[]>((r) => (answer = r)), [], 'list'),
    );
    localStorage.setItem('lw-cache:home', '["kept"]');
    // Another account's things being kept is not a sign-out.
    await act(() => chrome.storage.local.set({ keptFor: 'u1' }));
    expect(page.result.current.session).toEqual(ada);
    rpc.session.mockResolvedValue({ signedIn: false });
    await act(() => chrome.storage.local.set({ keptFor: '' }));
    expect(page.result.current.session).toEqual({ signedIn: false });
    await act(async () => answer(['late']));
    expect(list.result.current.data).toEqual(['late']);
    expect(Object.keys(localStorage).filter((k) => k.startsWith('lw-cache:'))).toEqual([]);
  });

  it('drops the kept answers when another account is signed in, and keeps the same account’s', async () => {
    const as = (sub: string) => ({ signedIn: true, sub, email: null, name: null, teams: [] });
    rpc.session.mockResolvedValue(as('u1'));
    const first = renderHook(() => useSession());
    await waitFor(() => expect(first.result.current.session).toEqual(as('u1')));
    localStorage.setItem('lw-cache:list', JSON.stringify(['u1’s']));
    act(() => first.result.current.recheck());
    await waitFor(() => expect(rpc.session.mock.calls.length).toBeGreaterThan(2));
    await act(async () => undefined);
    expect(localStorage.getItem('lw-cache:list')).not.toBeNull();
    first.unmount();
    rpc.session.mockResolvedValue(as('u2'));
    const second = renderHook(() => useSession());
    await waitFor(() => expect(second.result.current.session).toEqual(as('u2')));
    expect(localStorage.getItem('lw-cache:list')).toBeNull();
  });

  it('never shows one list’s answer under another’s name, while it loads or when it fails', async () => {
    let refuse: (e: Error) => void = () => undefined;
    const load = vi
      .fn<() => Promise<string[]>>()
      .mockResolvedValueOnce(['a pin'])
      .mockImplementationOnce(() => new Promise((_, no) => (refuse = no)));
    const { result, rerender } = renderHook(({ k }) => useLoad(load, [k], `other:${k}`), {
      initialProps: { k: 'pinned' },
    });
    await waitFor(() => expect(result.current.data).toEqual(['a pin']));
    rerender({ k: 'shared' });
    expect(result.current.loading).toBe(true);
    expect(result.current.data).toBeUndefined();
    await act(async () => refuse(new Error('no')));
    await waitFor(() => expect(result.current.error).not.toBeNull());
    expect(result.current.data).toBeUndefined();
  });

  it('loads, reloads, and keeps an older answer from overwriting a newer one', async () => {
    let resolveFirst: (v: string) => void = () => undefined;
    const load = vi
      .fn<() => Promise<string>>()
      .mockImplementationOnce(() => new Promise((r) => (resolveFirst = r)))
      .mockResolvedValueOnce('second')
      .mockRejectedValueOnce('boom');
    const { result, rerender } = renderHook(({ k }) => useLoad(load, [k]), {
      initialProps: { k: 1 },
    });
    rerender({ k: 2 });
    await waitFor(() => expect(result.current.data).toBe('second'));
    resolveFirst('first');
    await Promise.resolve();
    expect(result.current.data).toBe('second');
    act(() => result.current.reload());
    await waitFor(() => expect(result.current.error?.code).toBe('failed'));
  });

  it('keeps an Enter for the results of the words typed, until they are in or another key drops it', () => {
    const answer = vi.fn();
    const { result, rerender } = renderHook((p) => useEnterWhenFound<string>(p, answer), {
      initialProps: { words: 'ab', settled: 'a', loading: false },
    });
    expect(result.current.waiting).toBe(true);
    result.current.ask('open');
    rerender({ words: 'ab', settled: 'ab', loading: true });
    expect(answer).not.toHaveBeenCalled();
    rerender({ words: 'ab', settled: 'ab', loading: false });
    expect(answer).toHaveBeenCalledExactlyOnceWith('open');
    // Dropped by the next key, or by typing on, even back to the same words.
    rerender({ words: 'abc', settled: 'ab', loading: false });
    result.current.ask('open');
    result.current.drop();
    rerender({ words: 'abc', settled: 'abc', loading: false });
    rerender({ words: 'abcd', settled: 'abc', loading: false });
    result.current.ask('open');
    rerender({ words: 'abc', settled: 'abc', loading: false });
    rerender({ words: 'abcd', settled: 'abcd', loading: false });
    expect(answer).toHaveBeenCalledTimes(1);
  });

  it('settles a value after a pause', async () => {
    vi.useFakeTimers();
    const { result, rerender } = renderHook(({ v }) => useDebounced(v, 100), {
      initialProps: { v: 'a' },
    });
    rerender({ v: 'ab' });
    expect(result.current).toBe('a');
    act(() => void vi.advanceTimersByTime(100));
    expect(result.current).toBe('ab');
    vi.useRealTimers();
  });
});

describe('theme', () => {
  it('follows the browser unless the person chose', async () => {
    expect(appearanceOf('dark')).toBe('dark');
    expect(appearanceOf('light')).toBe('light');
    dark = true;
    expect(appearanceOf('system')).toBe('dark');
    const root = document.createElement('div');
    const { result } = renderHook(() => useAppearance(root));
    expect(result.current).toBe('dark');
    await act(async () => {
      await writeSettings({ appearance: 'light' });
    });
    await waitFor(() => expect(result.current).toBe('light'));
    expect(root.classList.contains('dark')).toBe(false);
  });
});

describe('TipButton', () => {
  it('nudges its tip back inside the window when it would run past an edge', () => {
    render(
      <TipButton label="New canvas in livediagram">
        <span />
      </TipButton>,
    );
    const button = screen.getByRole('button', { name: 'New canvas in livediagram' });
    const tip = button.nextElementSibling as HTMLElement;
    tip.getBoundingClientRect = () => ({ left: -40, right: 120 }) as DOMRect;
    fireEvent.pointerEnter(button.parentElement as HTMLElement);
    expect(tip.style.transform).toBe('translateX(46px)');
  });
});

describe('HelpClose', () => {
  it('ends a header with Help, opening its help centre section, and the close in one pill', () => {
    const onClose = vi.fn();
    render(<HelpClose help={HELP.capture} onClose={onClose} />);
    const help = screen.getByRole('link', { name: 'Learn about Capture' });
    expect(help.getAttribute('href')).toBe(
      'https://www.liveworkspace.app/help/supported-devices/browser-extension/#capture',
    );
    expect(help.getAttribute('target')).toBe('_blank');
    const close = screen.getByRole('button', { name: 'Close' });
    expect(help.closest('[data-header-close-well]')).toBe(
      close.closest('[data-header-close-well]'),
    );
    fireEvent.click(close);
    expect(onClose).toHaveBeenCalledOnce();
  });
});

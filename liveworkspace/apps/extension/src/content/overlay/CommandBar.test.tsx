import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { ItemView } from '../../shared/types';
import { RpcError } from '../../shared/rpc';
import { CommandBar } from './CommandBar';

const rpc = vi.hoisted(() => ({
  session: vi.fn(),
  home: vi.fn(),
  search: vi.fn(),
  latest: vi.fn(),
  preview: vi.fn(),
  open: vi.fn(),
  openInPanel: vi.fn(),
  signIn: vi.fn(),
}));
vi.mock('../../ui/rpc', () => ({ rpc }));

const item = (id: string, title: string, app: ItemView['app'] = 'livediagram'): ItemView => ({
  id,
  app,
  title,
  url: `https://www.${app}.app/i/${id}`,
  teamId: null,
  updatedAt: Date.now() - 60_000,
  summary: null,
  editor: null,
  call: null,
});

const flow = item('flow1', 'Checkout Flow');
const incidents = item('kb1', 'Checkout incidents', 'liveknowledge');
const recent = item('recent1', 'Q1 Launch Plan', 'liveplanner');

function setup(props: Partial<Parameters<typeof CommandBar>[0]> = {}) {
  const handlers = {
    onClose: vi.fn(),
    onInsert: vi.fn(),
    onAsk: vi.fn(),
    onMakeCard: vi.fn(),
    onCapture: vi.fn(),
  };
  render(<CommandBar appearance="light" hasField={true} {...handlers} {...props} />);
  return handlers;
}

const search = () => screen.getByRole('combobox', { name: 'Search every app' });

beforeEach(() => {
  vi.useFakeTimers({ shouldAdvanceTime: true });
  rpc.session.mockResolvedValue({ signedIn: true, sub: 'u1', email: null, teams: [] });
  rpc.home.mockResolvedValue({ recent: [recent], pins: [], live: [], editing: 0 });
  rpc.search.mockResolvedValue([flow, incidents]);
  rpc.latest.mockResolvedValue({ who: 'Sam', what: 'edited it', at: Date.now() - 6 * 60_000 });
  rpc.preview.mockResolvedValue(null);
  rpc.open.mockResolvedValue(undefined);
  rpc.openInPanel.mockResolvedValue(undefined);
});

afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.clearAllMocks();
});

async function typeQuery(q: string) {
  fireEvent.change(search(), { target: { value: q } });
  await act(async () => {
    await vi.advanceTimersByTimeAsync(200);
  });
  await screen.findByText('Checkout Flow', { selector: 'div' });
}

describe('CommandBar', () => {
  it('opens on Jump Back In with the search box focused', async () => {
    setup();
    expect(await screen.findByText('Q1 Launch Plan', { selector: 'div' })).toBeTruthy();
    expect(document.activeElement).toBe(search());
    expect(screen.getByText('Jump Back In')).toBeTruthy();
    expect(screen.getByRole('option', { name: /Ask AI About This Page/ })).toBeTruthy();
  });

  it('searches as the person types and previews the first result with who changed it', async () => {
    setup();
    await typeQuery('checkout');
    expect(rpc.search).toHaveBeenCalledWith({ q: 'checkout' });
    const options = screen.getAllByRole('option');
    expect(options[0]?.getAttribute('aria-selected')).toBe('true');
    expect(search().getAttribute('aria-activedescendant')).toBe(options[0]?.id);
    await act(async () => {
      await vi.advanceTimersByTimeAsync(200);
    });
    expect(rpc.latest).toHaveBeenCalledWith({ id: 'flow1' });
    expect(await screen.findByText('Sam edited it · 6m ago')).toBeTruthy();
    expect(screen.getByRole('button', { name: /Insert Link Here/ })).toBeTruthy();
  });

  it('moves with the arrows, wrapping through the page actions', async () => {
    setup();
    await typeQuery('checkout');
    fireEvent.keyDown(search(), { key: 'ArrowDown' });
    expect(screen.getAllByRole('option')[1]?.getAttribute('aria-selected')).toBe('true');
    fireEvent.keyDown(search(), { key: 'ArrowUp' });
    fireEvent.keyDown(search(), { key: 'ArrowUp' });
    const options = screen.getAllByRole('option');
    expect(options.at(-1)?.getAttribute('aria-selected')).toBe('true');
    expect(options.at(-1)?.textContent).toContain('Capture Part of This Page');
  });

  it('inserts on Enter and opens on Ctrl or Cmd Enter', async () => {
    const { onInsert, onClose } = setup();
    await typeQuery('checkout');
    fireEvent.keyDown(search(), { key: 'ArrowDown' });
    fireEvent.keyDown(search(), { key: 'Enter' });
    expect(onInsert).toHaveBeenCalledWith(incidents);
    fireEvent.keyDown(search(), { key: 'Enter', metaKey: true });
    expect(rpc.open).toHaveBeenCalledWith({ url: incidents.url });
    expect(onClose).toHaveBeenCalled();
  });

  it('answers a quick Enter by the words typed, never by the last rows or a page action', async () => {
    const { onInsert, onAsk } = setup();
    await screen.findByText('Q1 Launch Plan', { selector: 'div' });
    fireEvent.change(search(), { target: { value: 'checkout' } });
    fireEvent.keyDown(search(), { key: 'Enter' });
    expect(onInsert).not.toHaveBeenCalled();
    await act(async () => {
      await vi.advanceTimersByTimeAsync(200);
    });
    expect(onInsert).toHaveBeenCalledTimes(1);
    expect(onInsert).toHaveBeenCalledWith(flow);
    // Nothing matched the words before: the page action standing first is not what Enter means.
    rpc.search.mockResolvedValueOnce([]);
    fireEvent.change(search(), { target: { value: 'zebra' } });
    await act(async () => {
      await vi.advanceTimersByTimeAsync(200);
    });
    fireEvent.change(search(), { target: { value: 'inc' } });
    fireEvent.keyDown(search(), { key: 'Enter' });
    await act(async () => {
      await vi.advanceTimersByTimeAsync(200);
    });
    expect(onAsk).not.toHaveBeenCalled();
    expect(onInsert).toHaveBeenCalledTimes(2);
  });

  it('runs a page action on Enter', async () => {
    const { onCapture, onMakeCard, onAsk } = setup();
    await typeQuery('checkout');
    fireEvent.keyDown(search(), { key: 'ArrowDown' });
    fireEvent.keyDown(search(), { key: 'ArrowDown' });
    fireEvent.keyDown(search(), { key: 'Enter' });
    expect(onAsk).toHaveBeenCalled();
    fireEvent.keyDown(search(), { key: 'ArrowDown' });
    fireEvent.keyDown(search(), { key: 'Enter' });
    expect(onMakeCard).toHaveBeenCalled();
    fireEvent.click(screen.getByRole('option', { name: /Capture Part of This Page/ }));
    expect(onCapture).toHaveBeenCalled();
  });

  it('sends the item to the side panel', async () => {
    const { onClose } = setup();
    await typeQuery('checkout');
    fireEvent.click(screen.getByRole('button', { name: 'In Side Panel' }));
    expect(rpc.openInPanel).toHaveBeenCalledWith({ itemId: 'flow1' });
    expect(onClose).toHaveBeenCalled();
  });

  it('copies the link with no field to insert into', async () => {
    const writeText = vi.fn(async () => undefined);
    Object.defineProperty(navigator, 'clipboard', { value: { writeText }, configurable: true });
    setup({ hasField: false });
    await typeQuery('checkout');
    expect(screen.queryByRole('button', { name: /Insert Link Here/ })).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: /Copy Link/ }));
    await waitFor(() => expect(writeText).toHaveBeenCalledWith(flow.url));
    expect(await screen.findByRole('button', { name: /Copied/ })).toBeTruthy();
  });

  it('closes on Escape and on a click outside', async () => {
    const { onClose } = setup();
    await screen.findByText('Q1 Launch Plan', { selector: 'div' });
    fireEvent.keyDown(search(), { key: 'Escape' });
    expect(onClose).toHaveBeenCalledTimes(1);
    const backdrop = screen.getByRole('dialog').parentElement as HTMLElement;
    fireEvent.mouseDown(backdrop);
    expect(onClose).toHaveBeenCalledTimes(2);
  });

  it('keeps Tab inside the bar', async () => {
    setup();
    await typeQuery('checkout');
    const buttons = screen.getAllByRole('button');
    const last = buttons.at(-1) as HTMLElement;
    last.focus();
    fireEvent.keyDown(last, { key: 'Tab' });
    expect(document.activeElement).toBe(search());
  });

  it('says when nothing matches', async () => {
    rpc.search.mockResolvedValue([]);
    setup();
    fireEvent.change(search(), { target: { value: 'zebra' } });
    await act(async () => {
      await vi.advanceTimersByTimeAsync(200);
    });
    expect(await screen.findByText('Nothing matches “zebra”.')).toBeTruthy();
  });

  it('shows one Sign In when signed out', async () => {
    rpc.session.mockResolvedValue({ signedIn: false });
    setup();
    fireEvent.click(await screen.findByRole('button', { name: 'Sign In' }));
    expect(rpc.signIn).toHaveBeenCalled();
    expect(rpc.home).not.toHaveBeenCalled();
  });

  it('offers to try again when liveworkspace cannot be reached', async () => {
    rpc.session.mockRejectedValueOnce(new RpcError('offline', 'Failed to fetch'));
    setup();
    fireEvent.click(await screen.findByRole('button', { name: 'Try Again' }));
    expect(await screen.findByText('Q1 Launch Plan', { selector: 'div' })).toBeTruthy();
  });

  it('shows Sign In when the token lapsed mid-search', async () => {
    rpc.search.mockRejectedValue(new RpcError('signed_out', 'Sign in'));
    setup();
    fireEvent.change(search(), { target: { value: 'x' } });
    await act(async () => {
      await vi.advanceTimersByTimeAsync(200);
    });
    expect(await screen.findByRole('button', { name: 'Sign In' })).toBeTruthy();
  });
});

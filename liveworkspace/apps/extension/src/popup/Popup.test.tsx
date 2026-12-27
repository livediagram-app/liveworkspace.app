import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { ItemView } from '../shared/types';
import { resetChrome } from '../test/setup';

const rpc = vi.hoisted(() => ({
  session: vi.fn(),
  signIn: vi.fn(async () => undefined),
  home: vi.fn(),
  pins: vi.fn(async () => [] as unknown[]),
  shared: vi.fn(async () => [] as unknown[]),
  search: vi.fn(async () => [] as unknown[]),
  preview: vi.fn(async () => 'data:image/svg+xml,<svg/>'),
  inbox: vi.fn(),
  markAllRead: vi.fn(async () => undefined),
  markRead: vi.fn(async () => undefined),
  reply: vi.fn(async () => undefined),
  open: vi.fn(async () => undefined),
  newItem: vi.fn(async () => undefined),
  joinCall: vi.fn(async () => undefined),
  capture: vi.fn(async () => true),
  openInPanel: vi.fn(async () => undefined),
  trash: vi.fn(async () => undefined),
  restore: vi.fn(async () => undefined),
}));
vi.mock('../ui/rpc', () => ({ rpc }));

import { Popup } from './Popup';

const item = (id: string, over: Partial<ItemView> = {}): ItemView => ({
  id,
  app: 'livediagram',
  title: `Diagram ${id}`,
  url: `https://www.livediagram.app/d/${id}`,
  teamId: 't1',
  updatedAt: Date.now() - 60_000,
  summary: null,
  editor: null,
  call: null,
  ...over,
});

const row = {
  key: 'k1',
  kind: 'thread',
  app: 'livediagram',
  itemId: 'a',
  itemTitle: 'Checkout flow',
  tabId: 't',
  elementId: 'e',
  who: 'Priya Shah',
  colour: null,
  text: 'commented on',
  quote: 'Can we move this?',
  at: Date.now() - 120_000,
  unread: true,
  url: 'https://www.livediagram.app/d/a#t=t',
  canReply: true,
  live: false,
};

const close = vi.fn();
beforeEach(() => {
  resetChrome();
  vi.clearAllMocks();
  window.close = close;
  rpc.session.mockResolvedValue({
    signedIn: true,
    sub: 'u1',
    email: 'sam@example.com',
    teams: [{ id: 't1', name: 'Design' }],
  });
  rpc.home.mockResolvedValue({
    recent: [item('a', { editor: 'Sam' }), item('b', { app: 'liveplanner', title: 'Q1 Launch' })],
    pins: [],
    live: [
      {
        itemId: 'h',
        app: 'livehuddle',
        title: 'Studio',
        people: 2,
        names: ['Lee Park', 'Ana Ruiz'],
        link: 'https://www.livehuddle.app/s/h?call=1',
      },
    ],
    editing: 1,
  });
  rpc.inbox.mockResolvedValue({ count: 1, rows: [row] });
});
afterEach(cleanup);

describe('Popup', () => {
  it('shows one way forward when signed out', async () => {
    rpc.session
      .mockResolvedValueOnce({ signedIn: false })
      .mockResolvedValueOnce({ signedIn: false });
    render(<Popup />);
    fireEvent.click(await screen.findByRole('button', { name: 'Sign In' }));
    expect(rpc.signIn).toHaveBeenCalled();
  });

  it('shows Jump Back In with previews, Live Now beside it, and the Inbox count on its tab', async () => {
    render(<Popup />);
    expect(await screen.findByText('Diagram a')).toBeTruthy();
    expect(screen.getByText('Q1 Launch')).toBeTruthy();
    expect(screen.getByText('Sam edited it lately')).toBeTruthy();
    expect(screen.getByText('1 live now')).toBeTruthy();
    expect(await screen.findByText('Studio')).toBeTruthy();
    expect(await screen.findByLabelText('1 unread')).toBeTruthy();
    expect(screen.queryByText('Priya Shah')).toBeNull();
    expect(screen.getAllByRole('img', { name: /Preview of/ }).length).toBeGreaterThan(0);
  });

  it('leaves Live Now out while no call is on', async () => {
    rpc.home.mockResolvedValueOnce({ recent: [item('a')], pins: [], live: [], editing: 0 });
    render(<Popup />);
    expect(await screen.findByText('Diagram a')).toBeTruthy();
    expect(screen.queryByRole('complementary', { name: 'Live now' })).toBeNull();
  });

  it('opens an item and closes', async () => {
    render(<Popup />);
    fireEvent.click(await screen.findByText('Diagram a'));
    expect(rpc.open).toHaveBeenCalledWith({ url: 'https://www.livediagram.app/d/a' });
    expect(close).toHaveBeenCalled();
  });

  it('moves an item to the Trash from its menu, and Undo brings it back', async () => {
    render(<Popup />);
    fireEvent.contextMenu(await screen.findByText('Diagram a'), { clientX: 20, clientY: 20 });
    fireEvent.click(screen.getByRole('menuitem', { name: 'Move to Trash' }));
    await act(async () => fireEvent.click(screen.getByRole('menuitem', { name: 'Move to Trash' })));
    expect(rpc.trash).toHaveBeenCalledWith({ id: 'a' });
    // Only the menu's own heading still names it.
    expect(screen.getAllByText('Diagram a')).toHaveLength(1);
    await act(async () => fireEvent.click(screen.getByRole('menuitem', { name: 'Undo' })));
    expect(rpc.restore).toHaveBeenCalledWith({ id: 'a' });
    expect(screen.getAllByText('Diagram a')).toHaveLength(2);
  });

  it('joins a call in its small window', async () => {
    render(<Popup />);
    fireEvent.click(await screen.findByRole('button', { name: 'Join' }));
    await waitFor(() =>
      expect(rpc.joinCall).toHaveBeenCalledWith({ link: 'https://www.livehuddle.app/s/h?call=1' }),
    );
  });

  it('searches as the person types, with the keyboard', async () => {
    rpc.search.mockResolvedValue([
      item('x', { title: 'Flow one' }),
      item('y', { title: 'Flow two' }),
    ]);
    render(<Popup />);
    const box = await screen.findByRole('combobox', { name: 'Search everything' });
    fireEvent.change(box, { target: { value: 'flow' } });
    expect(await screen.findByText('Flow two')).toBeTruthy();
    expect(rpc.search).toHaveBeenCalledWith({ q: 'flow', team: null });
    // Enter that finishes an input method's word opens nothing.
    fireEvent.keyDown(box, { key: 'Enter', isComposing: true });
    expect(rpc.open).not.toHaveBeenCalled();
    fireEvent.keyDown(box, { key: 'ArrowDown' });
    fireEvent.keyDown(box, { key: 'Enter' });
    expect(rpc.open).toHaveBeenCalledWith({ url: 'https://www.livediagram.app/d/y' });
    fireEvent.keyDown(box, { key: 'ArrowUp' });
    fireEvent.keyDown(box, { key: 'Escape' });
    expect((box as HTMLInputElement).value).toBe('');
  });

  it('answers Enter by the words typed, never by the rows of the words before', async () => {
    let answer = (_rows: unknown[]) => {};
    rpc.search
      .mockResolvedValueOnce([item('x', { title: 'Flow one' })])
      .mockImplementationOnce(() => new Promise((resolve) => (answer = resolve)))
      .mockResolvedValue([item('z', { title: 'Plan' })]);
    render(<Popup />);
    const box = await screen.findByRole('combobox', { name: 'Search everything' });
    fireEvent.change(box, { target: { value: 'flow' } });
    expect(await screen.findByText('Flow one')).toBeTruthy();
    fireEvent.change(box, { target: { value: 'flow two' } });
    fireEvent.keyDown(box, { key: 'Enter' });
    expect(rpc.open).not.toHaveBeenCalled();
    await waitFor(() => expect(rpc.search).toHaveBeenLastCalledWith({ q: 'flow two', team: null }));
    expect(rpc.open).not.toHaveBeenCalled();
    await act(async () => answer([item('y', { title: 'Flow two' })]));
    expect(rpc.open).toHaveBeenCalledTimes(1);
    expect(rpc.open).toHaveBeenCalledWith({ url: 'https://www.livediagram.app/d/y' });
    // Typing on takes the Enter back.
    fireEvent.change(box, { target: { value: 'pla' } });
    fireEvent.keyDown(box, { key: 'Enter' });
    fireEvent.change(box, { target: { value: 'plan' } });
    expect(await screen.findByText('Plan')).toBeTruthy();
    expect(rpc.open).toHaveBeenCalledTimes(1);
  });

  it('says when a search failed, never that nothing matches', async () => {
    rpc.search.mockRejectedValue(new Error('busy'));
    render(<Popup />);
    fireEvent.change(await screen.findByRole('combobox', { name: 'Search everything' }), {
      target: { value: 'plan' },
    });
    expect(await screen.findByText('Your search didn’t go through.')).toBeTruthy();
    expect(screen.queryByText(/Nothing matches/)).toBeNull();
    rpc.search.mockResolvedValue([]);
    fireEvent.click(screen.getByRole('button', { name: 'Try Again' }));
    expect(await screen.findByText('Nothing matches “plan”.')).toBeTruthy();
  });

  it('says when nothing matches', async () => {
    render(<Popup />);
    fireEvent.change(await screen.findByRole('combobox', { name: 'Search everything' }), {
      target: { value: 'zzz' },
    });
    expect(await screen.findByText('Nothing matches “zzz”.')).toBeTruthy();
  });

  it('switches to Pinned and Shared With Me, with their empty states', async () => {
    render(<Popup />);
    fireEvent.click(await screen.findByRole('tab', { name: 'Pinned' }));
    expect(await screen.findByText('Pin items in the Explorer and they show here.')).toBeTruthy();
    fireEvent.click(screen.getByRole('tab', { name: 'Shared With Me' }));
    expect(await screen.findByText('Nothing shared with you yet.')).toBeTruthy();
  });

  it('offers My Space first, then teams, then Everything, and makes new items in the one chosen', async () => {
    render(<Popup />);
    fireEvent.click(await screen.findByRole('button', { name: 'Showing Everything' }));
    const options = screen.getAllByRole('option').map((o) => o.textContent);
    expect(options).toEqual(['My Space', 'DEDesign', 'Everything']);
    fireEvent.click(screen.getByRole('option', { name: /Design/ }));
    await waitFor(() => expect(rpc.home).toHaveBeenLastCalledWith({ team: 't1' }));
    fireEvent.click(screen.getByRole('button', { name: /New File/ }));
    expect(screen.getByText('In Design')).toBeTruthy();
    fireEvent.click(screen.getByRole('menuitem', { name: /liveplanner/ }));
    expect(rpc.newItem).toHaveBeenCalledWith({ app: 'liveplanner', team: 't1' });
  });

  it('shows My Space alone, and makes new items there without a team', async () => {
    rpc.pins.mockResolvedValueOnce([item('mine', { teamId: null }), item('theirs')]);
    render(<Popup />);
    const button = await screen.findByRole('button', { name: 'Showing Everything' });
    fireEvent.click(button);
    fireEvent.keyDown(screen.getByRole('listbox'), { key: 'Home' });
    fireEvent.keyDown(screen.getByRole('listbox'), { key: 'Enter' });
    await waitFor(() => expect(rpc.home).toHaveBeenLastCalledWith({ team: 'personal' }));
    fireEvent.click(screen.getByRole('tab', { name: 'Pinned' }));
    expect(await screen.findByText('Diagram mine')).toBeTruthy();
    expect(screen.queryByText('Diagram theirs')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: /New File/ }));
    const menu = screen.getByRole('menu');
    fireEvent.keyDown(menu.querySelector('[tabindex="-1"]') as HTMLElement, { key: 'ArrowRight' });
    fireEvent.keyDown(menu.querySelector('[tabindex="-1"]') as HTMLElement, { key: 'Enter' });
    expect(rpc.newItem).toHaveBeenCalledWith({ app: expect.any(String), team: null });
  });

  it('starts Capture, and opens the side panel itself, inside the click', async () => {
    render(<Popup />);
    fireEvent.click(await screen.findByRole('button', { name: 'Capture' }));
    expect(rpc.capture).toHaveBeenCalled();
    await waitFor(() => expect(chrome.windows.getCurrent).toHaveBeenCalled());
    await act(async () => undefined);
    fireEvent.click(screen.getByRole('button', { name: 'Open Side Panel' }));
    expect(chrome.sidePanel.open).toHaveBeenCalledWith({ windowId: 5 });
    expect(rpc.openInPanel).not.toHaveBeenCalled();
  });

  it('replies to a thread in place, and marks all read', async () => {
    render(<Popup />);
    fireEvent.click(await screen.findByRole('tab', { name: /Inbox/ }));
    fireEvent.click(await screen.findByRole('button', { name: 'Reply' }));
    const field = screen.getByRole('textbox', { name: 'Reply to Priya Shah' });
    fireEvent.change(field, { target: { value: 'On it' } });
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: 'Send reply' }));
    });
    expect(rpc.reply).toHaveBeenCalledWith({ row, text: 'On it' });
    expect(rpc.markRead).toHaveBeenCalledWith({ key: 'k1', at: row.at });
    fireEvent.click(screen.getByRole('button', { name: 'Mark All Read' }));
    await waitFor(() => expect(rpc.markAllRead).toHaveBeenCalled());
  });

  it('leaves Escape in a reply to an input method’s word, then puts the reply away', async () => {
    render(<Popup />);
    fireEvent.click(await screen.findByRole('tab', { name: /Inbox/ }));
    fireEvent.click(await screen.findByRole('button', { name: 'Reply' }));
    const field = screen.getByRole('textbox', { name: 'Reply to Priya Shah' });
    fireEvent.change(field, { target: { value: '了解' } });
    fireEvent.keyDown(field, { key: 'Escape', isComposing: true });
    expect(screen.getByRole('textbox', { name: 'Reply to Priya Shah' })).toBe(field);
    fireEvent.keyDown(field, { key: 'Escape' });
    expect(screen.queryByRole('textbox', { name: 'Reply to Priya Shah' })).toBeNull();
    expect(close).not.toHaveBeenCalled();
  });

  it('says when a reply did not send', async () => {
    rpc.reply.mockRejectedValueOnce(new Error('no'));
    render(<Popup />);
    fireEvent.click(await screen.findByRole('tab', { name: /Inbox/ }));
    fireEvent.click(await screen.findByRole('button', { name: 'Reply' }));
    fireEvent.change(screen.getByRole('textbox'), { target: { value: 'Hi' } });
    await act(async () => {
      fireEvent.submit(screen.getByRole('textbox').closest('form') as HTMLFormElement);
    });
    expect(await screen.findByText('That reply didn’t send. Try again.')).toBeTruthy();
  });

  it('offers a retry when the items do not load', async () => {
    rpc.home.mockRejectedValueOnce(new Error('down'));
    render(<Popup />);
    fireEvent.click(await screen.findByRole('button', { name: 'Try Again' }));
    await waitFor(() => expect(rpc.home).toHaveBeenCalledTimes(2));
  });

  it('says the Inbox is caught up, with no count on its tab', async () => {
    rpc.inbox.mockResolvedValueOnce({ count: 0, rows: [] });
    render(<Popup />);
    fireEvent.click(await screen.findByRole('tab', { name: 'Inbox' }));
    expect(await screen.findByText('You’re all caught up.')).toBeTruthy();
  });
});

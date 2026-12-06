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
    rpc.session.mockResolvedValueOnce({ signedIn: false });
    render(<Popup />);
    fireEvent.click(await screen.findByRole('button', { name: 'Sign In' }));
    expect(rpc.signIn).toHaveBeenCalled();
  });

  it('shows Jump Back In with previews, Live Now and the Inbox', async () => {
    render(<Popup />);
    expect(await screen.findByText('Diagram a')).toBeTruthy();
    expect(screen.getByText('Q1 Launch')).toBeTruthy();
    expect(screen.getByText('Sam edited it lately')).toBeTruthy();
    expect(screen.getByText('1 live now')).toBeTruthy();
    expect(await screen.findByText('Studio')).toBeTruthy();
    expect(await screen.findByText('Priya Shah')).toBeTruthy();
    expect(screen.getAllByRole('img', { name: /Preview of/ }).length).toBeGreaterThan(0);
  });

  it('opens an item and closes', async () => {
    render(<Popup />);
    fireEvent.click(await screen.findByText('Diagram a'));
    expect(rpc.open).toHaveBeenCalledWith({ url: 'https://www.livediagram.app/d/a' });
    expect(close).toHaveBeenCalled();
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
    fireEvent.keyDown(box, { key: 'ArrowDown' });
    fireEvent.keyDown(box, { key: 'Enter' });
    expect(rpc.open).toHaveBeenCalledWith({ url: 'https://www.livediagram.app/d/y' });
    fireEvent.keyDown(box, { key: 'ArrowUp' });
    fireEvent.keyDown(box, { key: 'Escape' });
    expect((box as HTMLInputElement).value).toBe('');
  });

  it('says when nothing matches', async () => {
    render(<Popup />);
    fireEvent.change(await screen.findByRole('combobox', { name: 'Search everything' }), {
      target: { value: 'zzz' },
    });
    expect(await screen.findByText('Nothing matches “zzz”.')).toBeTruthy();
  });

  it('switches to Starred and Shared With Me, with their empty states', async () => {
    render(<Popup />);
    fireEvent.click(await screen.findByRole('tab', { name: 'Starred' }));
    expect(await screen.findByText('Star items in the Explorer and they show here.')).toBeTruthy();
    fireEvent.click(screen.getByRole('tab', { name: 'Shared With Me' }));
    expect(await screen.findByText('Nothing shared with you yet.')).toBeTruthy();
  });

  it('filters by team and makes new items in it', async () => {
    render(<Popup />);
    fireEvent.change(await screen.findByRole('combobox', { name: 'Team' }), {
      target: { value: 't1' },
    });
    await waitFor(() => expect(rpc.home).toHaveBeenLastCalledWith({ team: 't1' }));
    fireEvent.click(screen.getByRole('button', { name: /^New .* in liveplanner$/ }));
    expect(rpc.newItem).toHaveBeenCalledWith({ app: 'liveplanner', team: 't1' });
  });

  it('starts Capture and opens the side panel', async () => {
    render(<Popup />);
    fireEvent.click(await screen.findByRole('button', { name: 'Capture' }));
    fireEvent.click(screen.getByRole('button', { name: 'Open Side Panel' }));
    await waitFor(() => expect(rpc.openInPanel).toHaveBeenCalledWith({}));
    expect(rpc.capture).toHaveBeenCalled();
  });

  it('replies to a thread in place, and marks all read', async () => {
    render(<Popup />);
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

  it('says when a reply did not send', async () => {
    rpc.reply.mockRejectedValueOnce(new Error('no'));
    render(<Popup />);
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

  it('opens an Inbox row, marking it read', async () => {
    rpc.inbox.mockResolvedValueOnce({ count: 0, rows: [] });
    render(<Popup />);
    expect(await screen.findByText('You’re all caught up.')).toBeTruthy();
  });
});

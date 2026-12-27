// A verb in the reading pane that finishes after the person chose another row (inbox-reading.md "Share roles"): it
// touches neither the row on show nor their choice, and a reply that fails is given back on its own row.
import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { InboxThread } from '@liveworkspace/index-client';
import { createFakeIndex } from '../../test/fakeClient';
import type { InboxActions, InboxVerb } from '../../types';
import { Explorer, type ExplorerProps } from '../Explorer';

const NOW = Date.now();
const MIN = 60_000;

const thread = (patch: Partial<InboxThread>): InboxThread => ({
  app: 'liveplanner',
  itemId: 'plan-1',
  itemTitle: 'Launch',
  itemTeamId: null,
  tabId: 'tab-1',
  tabName: 'Roadmap',
  elementId: 'el-2',
  elementLabel: 'Budget',
  resolved: false,
  commentCount: 3,
  latestText: 'Can we halve it?',
  latestAuthorName: 'Ada King',
  latestAuthorColor: '#f97316',
  card: null,
  mentionsYou: false,
  youCommented: true,
  onYourItem: false,
  firstAt: 1,
  latestAt: NOW,
  ...patch,
});

const host = (verbs: InboxVerb[], over: Partial<InboxActions>): InboxActions => ({
  offers: () => verbs,
  ...over,
});

function renderInbox(index: ReturnType<typeof createFakeIndex>, over: Partial<ExplorerProps>) {
  render(
    <Explorer
      app="liveplanner"
      client={index.client}
      view={{ kind: 'inbox' }}
      onNavigate={vi.fn()}
      itemHref={(item) => `/open/${item.id}`}
      onCreate={vi.fn()}
      viewerId="user_me"
      {...over}
    />,
  );
}

const listbox = () => screen.getByRole('listbox');
const options = () => within(listbox()).getAllByRole('option');
const titles = () => options().map((o) => o.querySelector('[data-inbox-title]')!.textContent);
const pane = () => document.querySelector<HTMLElement>('[data-inbox-reader]')!;

beforeEach(() => localStorage.clear());

describe('a verb that finishes after the choice moved on', () => {
  const twoThreads = () => {
    const index = createFakeIndex();
    index.inbox.threads.push(
      thread({ elementId: 'e1', elementLabel: 'Budget', latestAt: NOW - MIN }),
      thread({ elementId: 'e2', elementLabel: 'Venue', latestAt: NOW - 2 * MIN }),
      thread({ elementId: 'e3', elementLabel: 'Menu', latestAt: NOW - 3 * MIN }),
    );
    return index;
  };
  const held = () => {
    const out: { ok: () => void; no: () => void }[] = [];
    const fn = vi.fn(
      () =>
        new Promise<void>((resolve, reject) =>
          out.push({ ok: resolve, no: () => reject(new Error('no')) }),
        ),
    );
    return { out, fn };
  };
  const chosen = () => options().find((o) => o.getAttribute('aria-selected') === 'true');

  it('gives a reply back on its own row when it fails after the choice moved on', async () => {
    const { out, fn } = held();
    renderInbox(twoThreads(), { inbox: { actions: host(['reply'], { reply: fn }) } });
    await screen.findByRole('listbox');
    const field = () => screen.getByRole<HTMLTextAreaElement>('textbox', { name: 'Reply' });
    fireEvent.change(field(), { target: { value: 'Halve it.' } });
    fireEvent.keyDown(field(), { key: 'Enter', metaKey: true });
    await waitFor(() => expect(fn).toHaveBeenCalledTimes(1));
    fireEvent.keyDown(listbox(), { key: 'j' });
    await act(async () => out[0]!.no());
    expect(field().value).toBe('');
    expect(within(pane()).queryByRole('alert')).toBeNull();
    expect(await screen.findByText(/Couldn’t send your reply on/)).toBeTruthy();
    fireEvent.keyDown(listbox(), { key: 'k' });
    expect(field().value).toBe('Halve it.');
    expect(within(pane()).getByRole('alert')).toBeTruthy();
  });

  it('keeps words typed while a reply is on its way', async () => {
    const { out, fn } = held();
    renderInbox(twoThreads(), { inbox: { actions: host(['reply'], { reply: fn }) } });
    await screen.findByRole('listbox');
    const field = () => screen.getByRole<HTMLTextAreaElement>('textbox', { name: 'Reply' });
    fireEvent.change(field(), { target: { value: 'Halve it.' } });
    fireEvent.keyDown(field(), { key: 'Enter', metaKey: true });
    await waitFor(() => expect(fn).toHaveBeenCalledTimes(1));
    fireEvent.change(field(), { target: { value: 'And ask Venue.' } });
    await act(async () => out[0]!.ok());
    expect(field().value).toBe('And ask Venue.');
  });

  it('gives a reply back when its row was left and chosen again before it failed', async () => {
    const { out, fn } = held();
    renderInbox(twoThreads(), { inbox: { actions: host(['reply'], { reply: fn }) } });
    await screen.findByRole('listbox');
    const field = () => screen.getByRole<HTMLTextAreaElement>('textbox', { name: 'Reply' });
    fireEvent.change(field(), { target: { value: 'Halve it.' } });
    fireEvent.keyDown(field(), { key: 'Enter', metaKey: true });
    await waitFor(() => expect(fn).toHaveBeenCalledTimes(1));
    fireEvent.keyDown(listbox(), { key: 'j' });
    fireEvent.keyDown(listbox(), { key: 'k' });
    expect(field().value).toBe('');
    await act(async () => out[0]!.no());
    expect(field().value).toBe('Halve it.');
    expect(within(pane()).getByRole('alert')).toBeTruthy();
  });

  it('keeps the row chosen while a resolve was out, and its failure off other rows', async () => {
    const { out, fn } = held();
    renderInbox(twoThreads(), { inbox: { actions: host(['resolve'], { resolve: fn }) } });
    await screen.findByRole('listbox');
    fireEvent.click(within(pane()).getByRole('button', { name: /Resolve/ }));
    fireEvent.click(options()[2]!);
    // The row on show has its own Resolve, free to press.
    fireEvent.click(within(pane()).getByRole('button', { name: /^Resolve/ }));
    expect(fn).toHaveBeenCalledTimes(2);
    await act(async () => out[1]!.no());
    expect(within(pane()).getByRole('alert')).toBeTruthy();
    await act(async () => out[0]!.ok());
    await waitFor(() => expect(titles()).toEqual(['Venue', 'Menu']));
    expect(chosen()?.textContent).toContain('Menu');
  });
});

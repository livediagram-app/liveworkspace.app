// A Plan card's row read on the card itself (inbox-reading.md "A Plan card's row: the whole card, in place"): the
// host's view under the strip (why, where, 1 of N, Snooze, Done, Open), its states, and the card's own keys, Done and
// Snooze driving the same handlers as the pane's.
import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { useLayoutEffect, useState } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type {
  CollabCard,
  InboxAction,
  InboxCardNotice,
  InboxThread,
} from '@liveworkspace/index-client';
import { createFakeIndex } from '../../test/fakeClient';
import type { InboxFocus, InboxItemView, InboxItemViewEvents, InboxTarget } from '../../types';
import { Explorer, type ExplorerProps } from '../Explorer';

const NOW = new Date(2026, 11, 15, 12, 0).getTime();
const MIN = 60_000;

const card = (id: string, title: string): CollabCard & { id: string } => ({
  id,
  key: 7,
  ref: 'WI-7',
  type: 'task',
  typeLabel: 'Work Item',
  title,
  board: { tabId: 'board-tab', elementId: 'board-1', title: 'Backlog', tabName: 'Board' },
});

const cardThread = (patch: Partial<InboxThread> = {}): InboxThread => ({
  app: 'liveplanner',
  itemId: 'plan-1',
  itemTitle: 'Work Tracker',
  itemTeamId: null,
  tabId: 'cards',
  tabName: '',
  elementId: 'thread-1',
  elementLabel: 'Is this ready?',
  resolved: false,
  commentCount: 1,
  latestText: 'Is this ready?',
  latestAuthorName: 'Priya Shah',
  latestAuthorColor: '#f97316',
  latestAuthorId: 'user_priya',
  card: card('card-1', 'Ship it'),
  mentionsYou: true,
  youCommented: false,
  onYourItem: false,
  firstAt: 1,
  latestAt: NOW - 5 * MIN,
  ...patch,
});

const assigned = (): InboxAction => ({
  app: 'liveplanner',
  itemId: 'plan-1',
  itemTitle: 'Work Tracker',
  itemTeamId: null,
  tabId: 'cards',
  tabName: '',
  elementId: 'card-2',
  actionId: 'card-2',
  elementLabel: 'Write it up',
  name: 'Write it up',
  description: '',
  status: 'open',
  assigneeId: 'user_me',
  assigneeName: 'Me',
  assignerId: 'user_ana',
  assignerName: 'Ana Ruiz',
  teamId: null,
  card: card('card-2', 'Write it up'),
  createdAt: 1,
  updatedAt: NOW - 10 * MIN,
});

const moved = (patch: Partial<InboxCardNotice> = {}): InboxCardNotice => ({
  id: 'cn:1',
  app: 'liveplanner',
  itemId: 'plan-1',
  itemTitle: 'Work Tracker',
  itemTeamId: null,
  kind: 'status',
  card: card('card-3', 'Move it'),
  from: 'review~ctzr',
  to: 'doing~ctzr',
  fromName: 'Under Review',
  toName: 'Doing',
  by: { id: 'user_ben', name: 'Ben Ode' },
  at: NOW - 2 * MIN,
  ...patch,
});

// The host's card: what it was asked to draw, and its events, for the test to answer as the card would.
let shown: { target: InboxTarget; focus: InboxFocus; on: InboxItemViewEvents } | null = null;
let mounts = 0;
function FakeCard(props: { target: InboxTarget; focus: InboxFocus; on: InboxItemViewEvents }) {
  useLayoutEffect(() => {
    shown = props;
  });
  // Counted once per mount.
  const [mounted] = useState(() => ++mounts);
  return (
    <div data-fake-card={props.target.cardId} data-mounted={mounted}>
      <div data-card-composer="">
        <textarea aria-label="Card reply" />
      </div>
    </div>
  );
}

const itemView: InboxItemView = (target, focus, on) =>
  target.app === 'liveplanner' && target.cardId ? (
    <FakeCard target={target} focus={focus} on={on} />
  ) : null;

function renderInbox(index: ReturnType<typeof createFakeIndex>, over: Partial<ExplorerProps> = {}) {
  return render(
    <Explorer
      app="liveplanner"
      client={index.client}
      view={{ kind: 'inbox' }}
      onNavigate={vi.fn()}
      itemHref={(item) => `https://${item.app}.app/open/${item.id}`}
      onCreate={vi.fn()}
      viewerId="user_me"
      {...over}
    />,
  );
}

const strip = () => document.querySelector('[data-inbox-strip]') as HTMLElement;
const reader = () => document.querySelector('[data-inbox-reader]') as HTMLElement;

beforeEach(() => {
  vi.useFakeTimers({ shouldAdvanceTime: true, now: NOW });
  shown = null;
  mounts = 0;
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
  localStorage.clear();
});

describe('a Plan card’s row', () => {
  it('draws the host’s card under the strip, loading until the card says it is drawn', async () => {
    const index = createFakeIndex();
    index.inbox.threads.push(cardThread());
    index.inbox.actions.push(assigned());
    renderInbox(index, { inbox: { itemView } });
    await waitFor(() => expect(strip()).toBeTruthy());
    expect(reader().getAttribute('data-inbox-reader')).toBe('card');
    expect(shown?.target).toMatchObject({ itemId: 'plan-1', cardId: 'card-1' });
    expect(shown?.focus).toEqual({ kind: 'thread', threadId: 'thread-1' });
    const s = within(strip());
    expect(s.getByText('Priya mentioned you')).toBeTruthy();
    expect(s.getByText('1 of 2')).toBeTruthy();
    expect(strip().textContent).toContain('Work Tracker›Backlog');
    expect(s.getByRole('button', { name: /Done/ })).toBeTruthy();
    expect(s.getByRole('button', { name: /Snooze/ })).toBeTruthy();
    expect(s.getByRole('link', { name: 'Open in liveplanner' })).toBeTruthy();
    // No copy of the thread, no picture.
    expect(document.querySelector('[data-inbox-card-frame]')).toBeNull();
    expect(screen.getByRole('status', { name: 'Loading the card' })).toBeTruthy();
    act(() => shown!.on.onReady('view'));
    expect(screen.queryByRole('status', { name: 'Loading the card' })).toBeNull();
    expect(s.getByText('View Only')).toBeTruthy();
  });

  it('keeps one view as the rows move, J from the card moving on and the focus moving with it', async () => {
    const index = createFakeIndex();
    index.inbox.threads.push(cardThread());
    index.inbox.actions.push(assigned());
    renderInbox(index, { inbox: { itemView } });
    await waitFor(() => expect(strip()).toBeTruthy());
    act(() => shown!.on.onKey('j'));
    await waitFor(() => expect(within(strip()).getByText('2 of 2')).toBeTruthy());
    expect(shown?.target.cardId).toBe('card-2');
    expect(shown?.focus).toEqual({ kind: 'field', field: 'assignee' });
    expect(within(strip()).getByText('Ana assigned this to you')).toBeTruthy();
    // The same view, its props changed: never mounted again.
    expect(mounts).toBe(1);
    fireEvent.click(within(strip()).getByRole('button', { name: 'Previous' }));
    await waitFor(() => expect(within(strip()).getByText('1 of 2')).toBeTruthy());
  });

  it('takes the row out with Done, says so with Undo, and Undo brings it back', async () => {
    const onTelemetry = vi.fn();
    const index = createFakeIndex();
    index.inbox.threads.push(cardThread());
    index.inbox.actions.push(assigned());
    renderInbox(index, { inbox: { itemView, onTelemetry } });
    await waitFor(() => expect(strip()).toBeTruthy());
    fireEvent.click(within(strip()).getByRole('button', { name: /Done/ }));
    await waitFor(() => expect(document.querySelectorAll('[data-inbox-row]')).toHaveLength(1));
    expect(onTelemetry).toHaveBeenCalledWith('Changed', 'Done');
    // The pane moved on to the next row.
    expect(within(strip()).getByText('1 of 1')).toBeTruthy();
    fireEvent.click(await screen.findByRole('button', { name: 'Undo' }));
    await waitFor(() => expect(document.querySelectorAll('[data-inbox-row]')).toHaveLength(2));
  });

  it('snoozes with H from the card', async () => {
    const onTelemetry = vi.fn();
    const index = createFakeIndex();
    index.inbox.threads.push(cardThread());
    index.inbox.actions.push(assigned());
    renderInbox(index, { inbox: { itemView, onTelemetry } });
    await waitFor(() => expect(strip()).toBeTruthy());
    act(() => shown!.on.onKey('h'));
    await waitFor(() => expect(document.querySelectorAll('[data-inbox-row]')).toHaveLength(1));
    expect(onTelemetry).toHaveBeenCalledWith('Changed', 'Snooze');
    expect(await screen.findByText('Snoozed until 9:00 tomorrow.')).toBeTruthy();
  });

  it('says a deleted card calmly in place, with what the row holds and Done', async () => {
    const index = createFakeIndex();
    index.inbox.threads.push(cardThread());
    renderInbox(index, { inbox: { itemView } });
    await waitFor(() => expect(strip()).toBeTruthy());
    act(() => shown!.on.onGone('deleted'));
    const gone = document.querySelector('[data-inbox-card-gone]') as HTMLElement;
    expect(gone.getAttribute('data-inbox-card-gone')).toBe('deleted');
    expect(within(gone).getByText('This card was deleted')).toBeTruthy();
    expect(within(gone).getByText('Ship it')).toBeTruthy();
    expect(gone.textContent).toContain('“Is this ready?”');
    expect(within(gone).getByRole('button', { name: /Done/ })).toBeTruthy();
  });

  it('marks the row read on a reply in the card, says Resolved on a resolve, and R reaches the card’s reply box', async () => {
    const index = createFakeIndex();
    index.inbox.read = { before: 0, at: {} };
    index.inbox.threads.push(cardThread());
    renderInbox(index, { inbox: { itemView } });
    await waitFor(() => expect(strip()).toBeTruthy());
    act(() => shown!.on.onActed('reply'));
    await waitFor(() =>
      expect(
        index.calls.some((c) => c.method === 'markInbox' && 'read' in (c.args[0] as object)),
      ).toBe(true),
    );
    act(() => shown!.on.onActed('resolve'));
    expect(within(strip()).getByText('Resolved')).toBeTruthy();
    fireEvent.keyDown(strip(), { key: 'r' });
    expect(document.activeElement).toBe(screen.getByRole('textbox', { name: 'Card reply' }));
  });

  it('R from the list tells a framed card to put the caret in its reply box', async () => {
    const index = createFakeIndex();
    index.inbox.threads.push(cardThread());
    const heard = vi.fn();
    const framedView: InboxItemView = (target) =>
      target.cardId ? (
        <iframe
          title="Framed card"
          ref={(el) => {
            el?.addEventListener('inbox-card:reply', heard);
          }}
        />
      ) : null;
    renderInbox(index, { inbox: { itemView: framedView } });
    await waitFor(() => expect(strip()).toBeTruthy());
    const list = await screen.findByRole('listbox');
    fireEvent.keyDown(list, { key: 'r' });
    expect(heard).toHaveBeenCalledTimes(1);
    expect(document.activeElement).toBe(screen.getByTitle('Framed card'));
  });

  it('keeps the pane as it was for a row with no card, with Done and Snooze in its place line', async () => {
    const index = createFakeIndex();
    index.inbox.threads.push(cardThread({ card: null, elementId: 'el-1' }));
    renderInbox(index, { inbox: { itemView } });
    await waitFor(() => expect(reader()).toBeTruthy());
    expect(reader().getAttribute('data-inbox-reader')).toBe('Thread');
    expect(strip()).toBeNull();
    expect(screen.getByRole('button', { name: 'Done (E)' })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Snooze until 9:00 tomorrow (H)' })).toBeTruthy();
  });
});

describe('a card moved by someone else', () => {
  it('says where it went by the states’ names, and marks the move by their ids', async () => {
    const index = createFakeIndex();
    index.inbox.cardNotices = [moved()];
    renderInbox(index, { inbox: { itemView } });
    await waitFor(() => expect(strip()).toBeTruthy());
    expect(within(strip()).getByText('Ben moved this to Doing')).toBeTruthy();
    expect(screen.getAllByText('Moved from Under Review').length).toBeGreaterThan(0);
    expect(shown?.focus).toMatchObject({ kind: 'status', from: 'review~ctzr', to: 'doing~ctzr' });
    expect(document.body.textContent).not.toContain('~ctzr');
  });

  it('says only that it moved for a notice from before names, never an id', async () => {
    const index = createFakeIndex();
    index.inbox.cardNotices = [moved({ fromName: undefined, toName: null })];
    renderInbox(index, { inbox: { itemView } });
    await waitFor(() => expect(strip()).toBeTruthy());
    expect(within(strip()).getByText('Ben moved this card')).toBeTruthy();
    expect(document.body.textContent).not.toContain('~ctzr');
  });
});

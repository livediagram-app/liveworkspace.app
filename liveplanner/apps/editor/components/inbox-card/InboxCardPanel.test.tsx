// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { ITEM_TYPES, type CardPanelLayout, type Item, type ItemTypeDef } from '@liveplanner/items';
import type { InboxCardFocus } from '@liveplanner/api-schema';
import type { CardThread } from '@liveplanner/project';
import { PlanProvider, type PlanContextValue } from '@/components/plan/PlanContext';
import { CardThreadsProvider } from '@/components/plan/threads/CardThreadsContext';
import { comment, contextOf, fakeThreads, thread } from '@/components/plan/threads/thread-test-kit';
import { InboxCardPanel, type InboxCardEvents } from './InboxCardPanel';

// liveworkspace/docs/specs/004-index/inbox-reading.md "A Plan card's row: the whole card, in place" and
// docs/specs/026-plan/items.md "The card in the Inbox": the real card panel in its type's own layout, with its comment
// box, opened where the row points and marked there; a Viewer reads it under View Only; a card that's gone says so.

vi.mock('@liveworkspace/workbench/hooks/ui/useIsMobileViewport', () => ({
  useIsMobileViewport: () => false,
}));
vi.mock('@/lib/api/item-history', () => ({
  fetchItemHistory: () => Promise.resolve({ entries: [], visited: [] }),
}));

beforeAll(() => {
  window.matchMedia ??= ((query: string) => ({
    matches: false,
    media: query,
    addEventListener: () => {},
    removeEventListener: () => {},
    addListener: () => {},
    removeListener: () => {},
    onchange: null,
    dispatchEvent: () => false,
  })) as unknown as typeof window.matchMedia;
  Element.prototype.scrollIntoView ??= () => {};
});

afterEach(cleanup);

const BY = { id: 'p', name: 'Maya', color: '#2563eb' };
const STATUSES = [
  { status: 'todo', name: 'To Do' },
  { status: 'doing', name: 'In Progress' },
  { status: 'done', name: 'Done' },
];
const typeOf = (layout?: CardPanelLayout): ItemTypeDef => ({
  ...ITEM_TYPES[1],
  fields: [...ITEM_TYPES[1].fields, 'due'],
  ...(layout ? { layout } : {}),
});
const cardOf = (fields: Item['fields'] = {}): Item => ({
  id: 'card-1',
  type: 'task',
  key: 1,
  rank: 'r',
  fields: { title: 'Ship the storage layer', status: 'doing', due: '2026-12-20', ...fields },
  rev: 1,
  createdAt: 0,
  updatedAt: 0,
  createdBy: BY,
  updatedBy: BY,
});

function show(
  focus: InboxCardFocus,
  opts: {
    item?: Item | null;
    layout?: CardPanelLayout;
    canEdit?: boolean;
    canComment?: boolean;
    status?: 'loading' | 'ready';
  } = {},
) {
  const item = opts.item === undefined ? cardOf() : opts.item;
  const fake = fakeThreads([thread('th-a', { title: 'Storage plan' })]);
  const plan = {
    items: new Map(item ? [[item.id, item]] : []),
    types: [typeOf(opts.layout)],
    status: opts.status ?? 'ready',
    statusPhases: new Map(),
    statusNames: new Map(STATUSES.map((s) => [s.status, s.name])),
    statusTypes: new Map(),
    presence: new Map(),
    people: [],
    announce: vi.fn(),
    notify: vi.fn(),
    patchItem: vi.fn(() => Promise.resolve(true)),
    canEdit: opts.canEdit ?? true,
    canEditCards: opts.canEdit ?? true,
  } as unknown as PlanContextValue;
  const events: Required<InboxCardEvents> = {
    onReady: vi.fn(),
    onGone: vi.fn(),
    onActed: vi.fn(),
  };
  const drawn = (threads = fake.threads) => (
    <PlanProvider value={plan}>
      <CardThreadsProvider value={contextOf(threads, { canComment: opts.canComment ?? true })}>
        <InboxCardPanel cardId="card-1" focus={focus} events={events} onOpenCard={vi.fn()} />
      </CardThreadsProvider>
    </PlanProvider>
  );
  const { rerender } = render(drawn());
  // The plan's threads as someone else's write leaves them.
  const threadsBecome = (next: CardThread[]) => rerender(drawn(fakeThreads(next).threads));
  return { events, threads: fake.threads, plan, threadsBecome };
}

describe('the Inbox’s card', () => {
  it.each(['command-center', 'bento-hero', 'work-conversation', 'card-story'] as const)(
    'draws the card in its type’s own layout: %s',
    async (layout) => {
      show({ kind: 'card' }, { layout });
      // The layouts past Command Center load on demand.
      await waitFor(() =>
        expect(document.querySelector(`[data-card-layout="${layout}"]`)).toBeTruthy(),
      );
      expect(screen.getAllByText('Ship the storage layer').length).toBeGreaterThan(0);
    },
  );

  it('rings the thread’s comments in a chat layout, tagging its newest', async () => {
    show({ kind: 'thread', threadId: 'th-a' }, { layout: 'work-conversation' });
    const newest = await waitFor(() => {
      const el = document.querySelector('[data-card-feed] [data-inbox-focus="thread"]');
      expect(el).toBeTruthy();
      return el!;
    });
    expect(newest.className).toContain('ring-amber-400');
    expect(newest.textContent).toContain('From your Inbox');
  });

  it('opens a thread’s row on the thread, ringed and tagged, the reply aimed at it', async () => {
    const { threads, events } = show({ kind: 'thread', threadId: 'th-a' });
    expect(threads.focus).toHaveBeenCalledWith('th-a');
    const tile = document.querySelector('[data-thread="th-a"]')!;
    expect(tile.getAttribute('data-inbox-focus')).toBe('thread');
    expect(tile.className).toContain('ring-amber-400');
    expect(screen.getByText('From your Inbox')).toBeTruthy();
    expect(await screen.findByText(/Replying to/)).toBeTruthy();
    expect(screen.getByRole('textbox', { name: 'Reply to Storage plan' })).toBeTruthy();
    expect(events.onReady).toHaveBeenCalledWith('card-1', true, true);
  });

  // docs/specs/013-workspace/workbench-embeds.md "Its messages": `card-acted` when the reader acts in it.
  it('tells the Inbox of the reader’s own reply, never of a teammate’s reply or resolve', async () => {
    const { events, threadsBecome } = show({ kind: 'thread', threadId: 'th-a' });
    const theirs = thread('th-a', {
      title: 'Storage plan',
      comments: [comment('th-a-c1'), comment('th-a-c2')],
    });
    threadsBecome([theirs]);
    threadsBecome([{ ...theirs, resolved: true, resolvedBy: 'Ada King' }]);
    threadsBecome([theirs]);
    expect(events.onActed).not.toHaveBeenCalled();
    const box = await screen.findByRole('textbox', { name: 'Reply to Storage plan' });
    fireEvent.change(box, { target: { value: 'On it' } });
    fireEvent.keyDown(box, { key: 'Enter', ctrlKey: true });
    await waitFor(() => expect(events.onActed).toHaveBeenCalledWith('card-1', 'reply'));
    expect(events.onActed).toHaveBeenCalledTimes(1);
  });

  it('opens a due row on Due, ringed and tagged', () => {
    show({ kind: 'due' });
    const due = document.querySelector('[data-item-field="due"]')!;
    expect(due.getAttribute('data-inbox-focus')).toBe('');
    expect(due.textContent).toContain('Due');
  });

  it('marks the status track for a status move', () => {
    show({ kind: 'status', from: 'todo', to: 'doing', by: 'Priya', at: Date.now() - 60_000 });
    expect(document.querySelector('[data-inbox-focus="status"]')).toBeTruthy();
    expect(screen.getByText(/^Priya moved it here from To Do/)).toBeTruthy();
  });

  it.each(['command-center', 'bento-hero', 'work-conversation', 'card-story'] as const)(
    'marks a status move in every layout that shows the status: %s',
    async (layout) => {
      show(
        { kind: 'status', from: 'todo', to: 'doing', by: 'Priya', at: Date.now() - 60_000 },
        { layout },
      );
      await waitFor(() =>
        expect(document.querySelector(`[data-card-layout="${layout}"]`)).toBeTruthy(),
      );
      const marked = await waitFor(() => {
        const el = document.querySelector('[data-inbox-focus="status"]');
        expect(el).toBeTruthy();
        return el!;
      });
      expect(marked.textContent).toMatch(/Priya moved it here from To Do/);
      // Card Story rings the state it went to on its time bar.
      if (layout === 'card-story') expect(marked.querySelector('[data-moved="to"]')).toBeTruthy();
    },
  );

  it('never names a state it left by its id', () => {
    show({ kind: 'status', from: 'review~ctzr', to: 'doing', by: 'Priya', at: Date.now() });
    const line = screen.getByText(/^Priya moved it here/);
    expect(line.textContent).not.toContain('review~ctzr');
  });

  it('tags the thread on a line of its own, never beside the heading’s buttons', () => {
    show({ kind: 'thread', threadId: 'th-a' });
    const tag = document.querySelector('[data-inbox-thread-tag]')!;
    expect(tag.textContent).toBe('From your Inbox');
    const newThread = screen.getByRole('button', { name: 'New Thread' });
    expect(newThread.parentElement!.querySelector('[data-inbox-tag]')).toBeNull();
  });

  it('shows a Viewer the card under View Only, with nothing to change and no comment box', () => {
    const { events } = show({ kind: 'card' }, { canEdit: false, canComment: false });
    expect(screen.getByText('View Only.')).toBeTruthy();
    expect(screen.queryByRole('textbox', { name: 'Add a comment' })).toBeNull();
    expect(screen.queryByRole('button', { name: /move here$/ })).toBeNull();
    expect(events.onReady).toHaveBeenCalledWith('card-1', false, false);
  });

  it('lets a Participant reply under View Only', () => {
    show({ kind: 'card' }, { canEdit: false, canComment: true });
    expect(screen.getByText(/You can reply to its threads/)).toBeTruthy();
  });

  it('says a card that has gone is gone, and tells the Inbox', () => {
    const { events } = show({ kind: 'card' }, { item: null });
    expect(screen.getByText('This card was deleted')).toBeTruthy();
    expect(events.onGone).toHaveBeenCalledWith('card-1', 'deleted');
    cleanup();
    const trashed = show({ kind: 'card' }, { item: cardOf({ status: 'trash' }) });
    expect(trashed.events.onGone).toHaveBeenCalledWith('card-1', 'deleted');
  });

  it('loads while the plan’s cards are coming', () => {
    const { events } = show({ kind: 'card' }, { item: null, status: 'loading' });
    expect(screen.getByRole('status', { name: 'Loading the card' })).toBeTruthy();
    expect(events.onGone).not.toHaveBeenCalled();
  });
});

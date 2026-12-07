// The reading pane's picture of a Plan card (liveworkspace/docs/specs/004-index/inbox-reading.md "The picture", Work
// Tracker 1611): a card's thread and a card assigned to the reader show the card itself in place of its board's
// thumbnail; drawn from the row at once, filled in by the card's read, the item's thumbnail when the card can't be
// read; one read per card for the visit; the same for an Editor, a Participant and a Viewer, whose verbs stay their
// own; another app's thread keeps its thumbnail.
import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { CollabCard, InboxAction, InboxThread, Level } from '@liveworkspace/index-client';
import { createFakeIndex, makeItem } from '../../test/fakeClient';
import { inboxCardPreviewOf } from '../../inbox-card-preview';
import type { InboxActions, InboxCardPreview, InboxTarget, InboxVerb } from '../../types';
import { Explorer, type ExplorerProps } from '../Explorer';
import { InboxCardFace } from './InboxCardPreview';

const NOW = new Date(2026, 11, 7, 12, 0).getTime();

const card: CollabCard = {
  id: 'card-7',
  key: 1592,
  ref: 'WI-1592',
  type: 'wi',
  typeLabel: 'Work Item',
  title: 'Inbox picture shows the card',
  board: { tabId: 'tab-b', elementId: 'board-1', title: 'Backlog', tabName: 'Backlog' },
  column: { name: 'In Progress', color: '#f97316', done: false },
};

const thread = (patch: Partial<InboxThread> = {}): InboxThread => ({
  app: 'liveplanner',
  itemId: 'plan-1',
  itemTitle: 'Work Tracker',
  itemTeamId: null,
  tabId: '~cards',
  tabName: '',
  elementId: 'th-1',
  elementLabel: 'Ada: which card is this?',
  resolved: false,
  commentCount: 2,
  latestText: 'This one',
  latestAuthorName: 'Ada King',
  latestAuthorColor: '#f97316',
  latestAuthorId: 'user_ada',
  card,
  mentionsYou: true,
  youCommented: false,
  onYourItem: false,
  firstAt: 1,
  latestAt: NOW - 60_000,
  ...patch,
});

const assigned = (): InboxAction => ({
  app: 'liveplanner',
  itemId: 'plan-1',
  itemTitle: 'Work Tracker',
  itemTeamId: null,
  tabId: '~cards',
  tabName: '',
  elementId: 'card-7',
  actionId: 'card-7',
  elementLabel: card.title,
  name: card.title,
  description: '',
  status: 'open',
  assigneeId: 'user_me',
  assigneeName: 'Me',
  assignerId: 'user_ada',
  assignerName: 'Ada King',
  teamId: null,
  card: { ...card, id: undefined },
  createdAt: 1,
  updatedAt: NOW - 30_000,
});

const preview: InboxCardPreview = {
  ref: 'WI-1592',
  title: 'Inbox picture shows the card',
  type: { id: 'wi', label: 'Work Item', color: '#7c3aed' },
  priority: { level: 'high', label: 'High', color: '#ea580c' },
  description: 'The picture shows the whole board.',
  fields: [{ label: 'App', value: 'liveworkspace, liveplanner' }],
  labels: [
    { name: 'inbox', color: '#2563eb' },
    { name: 'ui', color: '#16a34a' },
    { name: 'a', color: '#16a34a' },
    { name: 'b', color: '#16a34a' },
    { name: 'c', color: '#16a34a' },
  ],
  assignee: { name: 'Ada King', color: '#2563eb' },
};

function indexWith(access: Level = 'edit') {
  const index = createFakeIndex({ items: [makeItem(1, { id: 'plan-1', access })] });
  index.inbox.read = { before: 0, at: {} };
  return index;
}

const actions = (over: Partial<InboxActions> = {}): InboxActions => ({
  offers: (t: InboxTarget) =>
    t.kind === 'CardThread' ? (['reply', 'resolve'] as InboxVerb[]) : ([] as InboxVerb[]),
  reply: vi.fn(async () => {}),
  resolve: vi.fn(async () => {}),
  loadCard: vi.fn(async () => preview),
  ...over,
});

const thumbnail = () => <span data-test-thumb="">Board picture</span>;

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
      renderThumbnail={thumbnail}
      {...over}
    />,
  );
}

const pane = () => document.querySelector('[data-inbox-reader]') as HTMLElement;
const face = () => pane().querySelector<HTMLElement>('[data-inbox-card]');
async function ready() {
  await screen.findByRole('listbox', { name: /^Inbox/ });
  await waitFor(() => expect(pane()).toBeTruthy());
}
const settle = () => act(() => void vi.advanceTimersByTime(300));

beforeEach(() => {
  vi.useFakeTimers({ shouldAdvanceTime: true, now: NOW });
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.unstubAllGlobals();
  // @ts-expect-error jsdom has none; a test that stubbed it takes it away again.
  delete window.matchMedia;
  localStorage.clear();
});

describe('the card picture', () => {
  it('draws the card from the row at once, then fills it in from one read', async () => {
    let answer: (p: InboxCardPreview) => void = () => {};
    const loadCard = vi.fn(
      () => new Promise<InboxCardPreview | null>((resolve) => (answer = resolve)),
    );
    const index = indexWith();
    index.inbox.threads.push(thread());
    renderInbox(index, { inbox: { actions: actions({ loadCard }), cardGlyph: () => <svg /> } });
    await ready();
    // At once, from the row: the number, type, title and status, with placeholders for the rest; no board picture.
    expect(face()!.getAttribute('data-inbox-card')).toBe('pending');
    expect(face()!.getAttribute('aria-busy')).toBe('true');
    expect(within(face()!).getByText('WI-1592')).toBeTruthy();
    expect(within(face()!).getByText('Work Item')).toBeTruthy();
    expect(within(face()!).getByText('In Progress')).toBeTruthy();
    expect(face()!.querySelector('[data-inbox-card-pending]')).toBeTruthy();
    expect(pane().querySelector('[data-test-thumb]')).toBeNull();
    const frame = pane().querySelector('[data-inbox-card-frame]')!;
    expect(frame.getAttribute('data-inbox-card-frame')).toBe('card');
    expect(frame.className).toContain('h-60');

    settle();
    await waitFor(() => expect(loadCard).toHaveBeenCalledTimes(1));
    const [target, cardId] = loadCard.mock.calls[0] as unknown as [InboxTarget, string];
    expect(target).toMatchObject({ kind: 'CardThread', itemId: 'plan-1', cardId: 'card-7' });
    expect(cardId).toBe('card-7');
    act(() => answer(preview));
    await waitFor(() => expect(face()!.getAttribute('data-inbox-card')).toBe('read'));
    const card = within(face()!);
    expect(card.getByRole('img', { name: 'High priority' })).toBeTruthy();
    expect(card.getByText('The picture shows the whole board.')).toBeTruthy();
    expect(card.getByText('App')).toBeTruthy();
    expect(card.getByText('liveworkspace, liveplanner')).toBeTruthy();
    expect(
      within(card.getByRole('list', { name: 'Labels' })).getAllByRole('listitem'),
    ).toHaveLength(5);
    expect(card.getByText('+1')).toBeTruthy();
    expect(card.getByText('Ada King')).toBeTruthy();
    // The assignee's disc carries their initials, as the board's does.
    expect(card.getByText('AK')).toBeTruthy();
    expect(face()!.querySelector('[data-inbox-card-pending]')).toBeNull();
    expect(face()!.hasAttribute('aria-busy')).toBe(false);
    // The same frame, the same height: nothing below it moved.
    expect(pane().querySelector('[data-inbox-card-frame]')).toBe(frame);
  });

  it('reads each card once for the visit', async () => {
    const loadCard = vi.fn(async () => preview);
    const index = indexWith();
    index.inbox.threads.push(thread(), thread({ elementId: 'th-2', latestAt: NOW - 120_000 }));
    index.inbox.actions.push(assigned());
    renderInbox(index, { inbox: { actions: actions({ loadCard }) } });
    await ready();
    const rows = () =>
      within(screen.getByRole('listbox', { name: /^Inbox/ })).getAllByRole('option');
    for (const row of [0, 1, 2, 0]) {
      fireEvent.click(rows()[row]!);
      settle();
      await waitFor(() => expect(face()?.getAttribute('data-inbox-card')).toBe('read'));
    }
    // The two threads on card-7 share one read; the assigned card (its row names the card by its element) shares it.
    expect(loadCard).toHaveBeenCalledTimes(1);
  });

  it('shows a card assigned to the reader too, by its row’s element', async () => {
    const loadCard = vi.fn(async () => preview);
    const index = indexWith();
    index.inbox.actions.push(assigned());
    renderInbox(index, { inbox: { actions: actions({ loadCard }) } });
    await ready();
    settle();
    await waitFor(() => expect(face()?.getAttribute('data-inbox-card')).toBe('read'));
    expect((loadCard.mock.calls[0] as unknown as [InboxTarget, string])[1]).toBe('card-7');
  });

  it('falls back to the item’s thumbnail when the card can’t be read, with no error', async () => {
    const errors = vi.spyOn(console, 'error');
    for (const loadCard of [
      vi.fn(async () => null),
      vi.fn(async () => {
        throw new Error('inbox action: 500');
      }),
    ]) {
      const index = indexWith();
      index.inbox.threads.push(thread());
      renderInbox(index, { inbox: { actions: actions({ loadCard }) } });
      await ready();
      settle();
      await waitFor(() => expect(pane().querySelector('[data-test-thumb]')).toBeTruthy());
      expect(face()).toBeNull();
      const frame = pane().querySelector('[data-inbox-card-frame]')!;
      expect(frame.getAttribute('data-inbox-card-frame')).toBe('thumb');
      expect(frame.className).toContain('h-60');
      expect(pane().querySelector('[role="alert"]')).toBeNull();
      cleanup();
    }
    // Nothing but the test runner's own act() notice.
    const ours = errors.mock.calls.filter(([m]) => !String(m).includes('support act('));
    expect(ours).toEqual([]);
    errors.mockRestore();
  });

  it('keeps the card drawn from the row when there is no thumbnail either', async () => {
    const index = indexWith();
    index.inbox.threads.push(thread());
    renderInbox(index, {
      inbox: { actions: actions({ loadCard: vi.fn(async () => null) }) },
      renderThumbnail: undefined,
    });
    await ready();
    settle();
    await waitFor(() => expect(face()?.getAttribute('data-inbox-card')).toBe('row'));
    expect(within(face()!).getByText('Inbox picture shows the card')).toBeTruthy();
    expect(face()!.querySelector('[data-inbox-card-pending]')).toBeNull();
  });

  it('keeps the thumbnail for another app’s thread, a local row and a page that can’t read cards', async () => {
    const loadCard = vi.fn(async () => preview);
    const index = indexWith();
    index.inbox.threads.push(thread({ card: null, tabId: 'tab-1', elementId: 'el-2' }));
    renderInbox(index, { inbox: { actions: actions({ loadCard }) } });
    await ready();
    settle();
    await waitFor(() => expect(pane().querySelector('[data-test-thumb]')).toBeTruthy());
    expect(pane().querySelector('[data-inbox-card-frame]')).toBeNull();
    expect(loadCard).not.toHaveBeenCalled();
    cleanup();

    const noLoader = indexWith();
    noLoader.inbox.threads.push(thread());
    renderInbox(noLoader, { inbox: { actions: actions({ loadCard: undefined }) } });
    await ready();
    settle();
    await waitFor(() => expect(pane().querySelector('[data-test-thumb]')).toBeTruthy());
    expect(face()).toBeNull();
  });

  it('uses the tighter frame on a phone', async () => {
    const mql = (query: string) => ({
      matches: query.includes('max-width: 767px'),
      media: query,
      addEventListener: () => {},
      removeEventListener: () => {},
    });
    vi.stubGlobal('matchMedia', mql);
    window.matchMedia = mql as unknown as typeof window.matchMedia;
    const index = indexWith();
    index.inbox.threads.push(thread());
    renderInbox(index, { inbox: { actions: actions() } });
    await screen.findByRole('listbox', { name: /^Inbox/ });
    fireEvent.click(
      within(screen.getByRole('listbox', { name: /^Inbox/ })).getAllByRole('option')[0]!,
    );
    await waitFor(() => expect(pane()).toBeTruthy());
    const frame = pane().querySelector('[data-inbox-card-frame]')!;
    expect(frame.className).toContain('h-52');
  });
});

describe('share roles', () => {
  it('shows a Viewer, a Participant and an Editor the same card; their verbs stay their own', async () => {
    for (const [level, verbs] of [
      ['view', false],
      ['participate', true],
      ['edit', true],
    ] as const) {
      const index = indexWith(level);
      index.inbox.threads.push(thread());
      renderInbox(index, { inbox: { actions: actions() } });
      await ready();
      settle();
      await waitFor(() => expect(face()?.getAttribute('data-inbox-card')).toBe('read'));
      expect(within(face()!).getByText('liveworkspace, liveplanner')).toBeTruthy();
      if (verbs) {
        expect(await within(pane()).findByRole('button', { name: /Resolve/ })).toBeTruthy();
      } else {
        expect(await within(pane()).findByText(/You can view this plan/)).toBeTruthy();
        expect(within(pane()).queryByRole('button', { name: /Resolve/ })).toBeNull();
      }
      cleanup();
    }
  });
});

describe('InboxCardFace', () => {
  const basics = { ref: '#3', title: 'Row title', typeLabel: 'Task', column: null };

  it('draws a done column with a check, and nothing it has no part for', () => {
    const { container } = render(
      <InboxCardFace
        basics={{ ...basics, column: { name: 'Done', done: true } }}
        preview={{
          ...preview,
          priority: null,
          description: null,
          fields: [],
          labels: [],
          assignee: null,
          ref: '',
        }}
      />,
    );
    const face = container.querySelector('[data-inbox-card]')!;
    expect(face.querySelector('[data-inbox-card-status] svg')).toBeTruthy();
    expect(face.querySelector('[data-inbox-card-priority]')).toBeNull();
    expect(face.querySelector('[data-inbox-card-fields]')).toBeNull();
    expect(face.querySelector('[data-inbox-card-assignee]')).toBeNull();
    expect(face.getAttribute('aria-label')).toBe('Card Inbox picture shows the card');
  });

  it('paints a part with no colour in the neutral slate, tighter on a phone', () => {
    const { container } = render(
      <InboxCardFace
        basics={{ ...basics, column: { name: 'Doing', done: false } }}
        preview={{
          ...preview,
          type: { ...preview.type, color: null },
          priority: { level: 'low', label: 'Low', color: null },
          labels: [{ name: 'x', color: null }],
          assignee: { name: 'bo', color: null },
        }}
        compact
      />,
    );
    const face = container.querySelector('[data-inbox-card]') as HTMLElement;
    expect(face.className).toContain('px-3 py-2.5');
    expect(face.querySelector('[data-inbox-card-fields]')!.getAttribute('style')).toContain('1rem');
    expect(face.querySelector('[data-inbox-card-assignee]')!.textContent).toContain('BO');
    const neutral = 'rgb(100, 116, 139)';
    const status = face.querySelector('[data-inbox-card-status] [aria-hidden]') as HTMLElement;
    expect(status.style.backgroundColor).toBe(neutral);
  });

  it('draws the row alone with no footer when it has no status', () => {
    const { container } = render(<InboxCardFace basics={basics} preview={null} compact />);
    const face = container.querySelector('[data-inbox-card]')!;
    expect(face.getAttribute('data-inbox-card')).toBe('row');
    expect(face.textContent).toContain('#3');
    expect(face.querySelector('[data-inbox-card-status]')).toBeNull();
  });
});

describe('inboxCardPreviewOf', () => {
  it('keeps the well-formed parts of an answer and cuts each to its cap', () => {
    const p = inboxCardPreviewOf({
      preview: {
        ref: 'WI-1',
        title: '  A title  ',
        type: { id: 'wi', label: 'Work Item', color: 'red; background: url(x)' },
        priority: { level: 'meh', label: 'Meh', color: '#fff' },
        description: 'd'.repeat(500),
        fields: [
          { label: 'A', value: 'v'.repeat(200) },
          { label: '', value: 'no name' },
          'junk',
          { label: 'B', value: 'b' },
          { label: 'C', value: 'c' },
          { label: 'D', value: 'd' },
          { label: 'E', value: 'e' },
        ],
        labels: [{ name: 'x', color: '#123456' }, { name: '' }, 7, ...Array(9).fill({ name: 'y' })],
        assignee: { name: 'Ada', color: 'nope' },
      },
    })!;
    expect(p.title).toBe('A title');
    expect(p.type.color).toBeNull();
    expect(p.priority).toBeNull();
    expect(p.description).toHaveLength(200);
    expect(p.fields.map((f) => f.label)).toEqual(['A', 'B', 'C', 'D']);
    expect(p.fields[0]!.value).toHaveLength(80);
    expect(p.labels).toHaveLength(6);
    expect(p.labels[0]).toEqual({ name: 'x', color: '#123456' });
    expect(p.labels[1]!.color).toBeNull();
    expect(p.assignee).toEqual({ name: 'Ada', color: null });
  });

  it('reads a good priority, and no card from an answer with no title or type', () => {
    expect(
      inboxCardPreviewOf({
        preview: {
          title: 't',
          type: { label: 'Task' },
          priority: { level: 'urgent', label: 'Urgent', color: '#dc2626' },
        },
      })!.priority,
    ).toEqual({ level: 'urgent', label: 'Urgent', color: '#dc2626' });
    expect(inboxCardPreviewOf({ preview: { title: 't' } })).toBeNull();
    expect(inboxCardPreviewOf({ preview: { type: { label: 'Task' } } })).toBeNull();
    expect(inboxCardPreviewOf(null)).toBeNull();
    expect(inboxCardPreviewOf({ preview: [] })).toBeNull();
  });
});

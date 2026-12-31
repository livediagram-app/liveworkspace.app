// @vitest-environment jsdom
import {
  act as reactAct,
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from '@testing-library/react';
import { afterEach, beforeAll, describe, expect, it, onTestFinished, vi } from 'vitest';
import {
  ITEM_TYPES,
  type CardPanelLayout,
  type CustomFieldDef,
  type Item,
  type ItemTypeDef,
} from '@liveplanner/items';
import { ItemPanel } from '../ItemPanel';
import { PlanProvider, type PlanContextValue } from '../PlanContext';
import { PRACTICE_KEY } from '@/hooks/plan/practice-items';
import { CardThreadsProvider } from '../threads/CardThreadsContext';
import { comment, contextOf, fakeThreads, thread } from '../threads/thread-test-kit';

// docs/specs/026-plan/item-types.md "Card layouts", plan-board.md "The card layouts": a card opens in its type's
// layout, one set of parts arranged four ways, each editing in place and keeping the share roles.

const env = vi.hoisted(() => ({ mobile: false }));
vi.mock('@liveworkspace/workbench/hooks/ui/useIsMobileViewport', () => ({
  useIsMobileViewport: () => env.mobile,
}));
vi.mock('@/lib/api/item-history', () => ({
  fetchItemHistory: () => Promise.resolve({ entries: [], visited: [] }),
}));
// A picture's address (only a card in a plan with a pictures' scope asks for one).
vi.mock('@/lib/api/images', async () => ({
  ...(await vi.importActual<typeof import('@/lib/api/images')>('@/lib/api/images')),
  apiImageUrl: async (_scope: unknown, id: string) => `blob:${id}`,
  releaseImageUrl: () => {},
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
});

afterEach(() => {
  cleanup();
  env.mobile = false;
});

const BY = { id: 'p', name: 'Maya', color: '#2563eb' };
const BLOCKED_BY: CustomFieldDef = {
  id: 'f-bb',
  label: 'Blocked By',
  kind: 'card',
  linkType: 'task',
  multiple: true,
  blocks: true,
};
const typeIn = (layout?: CardPanelLayout): ItemTypeDef => ({
  ...ITEM_TYPES[1],
  fields: [...ITEM_TYPES[1].fields, 'due', BLOCKED_BY.id],
  custom: [...(ITEM_TYPES[1].custom ?? []), BLOCKED_BY],
  ...(layout ? { layout } : {}),
});
const STATUSES = [
  { status: 'todo', name: 'To Do' },
  { status: 'doing', name: 'In Progress' },
  { status: 'done', name: 'Done' },
];
const PHASES = new Map([
  ['todo', 'todo'],
  ['doing', 'doing'],
  ['done', 'done'],
]);
const cardOf = (fields: Item['fields'], extra: Partial<Item> = {}): Item => ({
  id: 'card-1',
  type: 'task',
  key: 1,
  rank: 'r',
  fields: { title: 'Ship the storage layer', status: 'doing', ...fields },
  rev: 1,
  createdAt: 0,
  updatedAt: 0,
  createdBy: BY,
  updatedBy: BY,
  ...extra,
});
const blocker: Item = { ...cardOf({ title: 'Sync resolver' }), id: 'card-9', key: 9 };

function open(
  item: Item,
  layout?: CardPanelLayout,
  opts: {
    canEdit?: boolean;
    canComment?: boolean;
    threads?: ReturnType<typeof thread>[];
    // The plan's pictures' scope: a card's pictures open its image viewer only with one.
    itemsScope?: { ownerId: string; projectId: string; shareCode: string | null };
  } = {},
) {
  const onSave = vi.fn();
  const types = [typeIn(layout)];
  const fake = fakeThreads(opts.threads ?? []);
  const plan = {
    items: new Map([
      [item.id, item],
      [blocker.id, blocker],
    ]),
    types,
    statusPhases: PHASES,
    statusNames: new Map(STATUSES.map((s) => [s.status, s.name])),
    presence: new Map([['card-1', { name: 'Leo', color: '#16a34a', state: 'view' }]]),
    announce: vi.fn(),
    notify: vi.fn(),
    canEdit: opts.canEdit ?? true,
    canEditCards: opts.canEdit ?? true,
    ...(opts.itemsScope ? { itemsScope: opts.itemsScope } : {}),
  } as unknown as PlanContextValue;
  const noop = vi.fn();
  render(
    <PlanProvider value={plan}>
      <CardThreadsProvider value={contextOf(fake.threads, { canComment: opts.canComment ?? true })}>
        <ItemPanel
          item={item}
          types={types}
          statuses={STATUSES}
          people={[]}
          labels={new Map()}
          canEdit={opts.canEdit ?? true}
          onSave={onSave}
          onPatch={noop}
          onType={noop}
          onOpenItem={noop}
          onTrash={noop}
          onDuplicate={noop}
          onFlag={noop}
          onArchive={noop}
          onClose={noop}
          trail={[item]}
          statusNames={new Map(STATUSES.map((s) => [s.status, s.name]))}
        />
      </CardThreadsProvider>
    </PlanProvider>,
  );
  return { onSave, act: fake.threads.act };
}

describe('Command Center, the default', () => {
  it('opens a type with no layout as Command Center, the track moving the card for an Editor', () => {
    const { onSave } = open(cardOf({}));
    expect(document.querySelector('[data-card-layout="command-center"]')).toBeTruthy();
    const track = screen.getByRole('list', { name: 'Status' });
    expect(within(track).getByText(/^In Progress, current status, for \d+ days$/)).toBeTruthy();
    fireEvent.click(within(track).getByRole('button', { name: 'Done, not visited, move here' }));
    expect(onSave).toHaveBeenCalledWith('status', 'done');
    expect(screen.getByText('Leo is here')).toBeTruthy();
  });

  it('lists the checklist once: no summary over the tab that holds it', () => {
    const { onSave } = open(
      cardOf({
        checklist: [
          { text: 'Write tests', done: false },
          { text: 'Ship', done: true },
        ],
      }),
    );
    expect(screen.getAllByRole('checkbox', { name: 'Write tests' })).toHaveLength(1);
    expect(screen.queryByRole('region', { name: 'Checklist' })).toBeNull();
    fireEvent.click(screen.getByRole('checkbox', { name: 'Write tests' }));
    expect(onSave).toHaveBeenCalledWith('checklist', [
      { text: 'Write tests', done: true },
      { text: 'Ship', done: true },
    ]);
  });

  it('shows the Blocked chip and the pinned composer, which starts a thread', async () => {
    const { act } = open(cardOf({ 'f-bb': ['card-9'] }));
    expect(screen.getByRole('button', { name: /Blocked by \S*9/ })).toBeTruthy();
    const box = screen.getByRole('textbox', { name: 'Add a comment' });
    fireEvent.change(box, { target: { value: 'On it' } });
    fireEvent.click(screen.getByRole('button', { name: 'Comment' }));
    expect(act).toHaveBeenCalledWith(
      expect.objectContaining({ kind: 'start', itemId: 'card-1', text: 'On it' }),
    );
  });

  it('reads the track and shows no composer for a Viewer', () => {
    open(cardOf({}), undefined, { canEdit: false, canComment: false });
    const track = screen.getByRole('list', { name: 'Status' });
    expect(within(track).queryAllByRole('button')).toHaveLength(0);
    expect(screen.queryByRole('textbox', { name: 'Add a comment' })).toBeNull();
  });

  it('folds the track to Move to {next} on a phone', () => {
    env.mobile = true;
    const { onSave } = open(cardOf({}));
    expect(screen.getByText(/Step 2 of 3/)).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Move to Done' }));
    expect(onSave).toHaveBeenCalledWith('status', 'done');
  });

  it('keeps a practice card in Command Center, with no track and no composer', () => {
    open(cardOf({}, { key: PRACTICE_KEY }), 'card-story');
    expect(document.querySelector('[data-card-layout="command-center"]')).toBeTruthy();
    expect(screen.queryByRole('list', { name: 'Status' })).toBeNull();
    expect(screen.queryByRole('textbox', { name: 'Add a comment' })).toBeNull();
  });
});

describe('Bento Hero', () => {
  it('draws a hero from the type when the card has no cover, then its tiles', async () => {
    open(cardOf({ due: '2099-01-01' }), 'bento-hero');
    expect(await screen.findByRole('region', { name: 'People' })).toBeTruthy();
    expect(document.querySelector('[data-card-hero="drawn"]')).toBeTruthy();
    expect(screen.getByRole('region', { name: 'Dates' })).toBeTruthy();
    expect(screen.getByRole('region', { name: 'Conversation' })).toBeTruthy();
    expect(screen.getByRole('textbox', { name: 'Title' })).toBeTruthy();
    // No description and no pictures: no Description tile.
    expect(document.querySelector('[data-card-description-tile]')).toBeNull();
  });

  it('links an address in the newest comment on its Conversation tile (linked-text.md)', async () => {
    const t = thread('t-l', { comments: [comment('c-l', { text: 'https://example.com/new' })] });
    open(cardOf({}), 'bento-hero', { threads: [t] });
    const tile = await screen.findByRole('region', { name: 'Conversation' });
    expect(within(tile).getByRole('link').getAttribute('href')).toBe('https://example.com/new');
  });

  it('signs an assistant’s newest comment with the assistant on its Conversation tile', async () => {
    const ai = comment('c-ai', { text: 'Checked', ai: true, agent: 'Claude Code' });
    open(cardOf({}), 'bento-hero', { threads: [thread('t-ai', { comments: [ai] })] });
    const tile = await screen.findByRole('region', { name: 'Conversation' });
    expect(within(tile).getByText('Claude Code')).toBeTruthy();
    expect(within(tile).queryByText('Ada King')).toBeNull();
  });

  it('shows the description and its pictures as a tile, edited on its tab', async () => {
    const pictures = Array.from({ length: 6 }, (_, i) => ({
      id: `img-${i}`,
      name: `Shot ${i}.png`,
      size: 1,
      type: 'image/png',
    }));
    open(
      cardOf({ description: '## Goal\nShip the **storage** layer', attachments: pictures }),
      'bento-hero',
    );
    const tile = await screen.findByRole('region', { name: 'Description' });
    expect(tile.textContent).toContain('Ship the storage layer');
    expect(screen.getAllByRole('img', { name: /^Shot \d\.png$/ })).toHaveLength(4);
    expect(tile.textContent).toContain('+2');
    expect(screen.getByRole('button', { name: 'Open Description' })).toBeTruthy();
    // The pictures are the Description tile's: no Files tile repeats them.
    expect(screen.queryByRole('region', { name: 'Files' })).toBeNull();
    // Details takes the last row whole, so no hole is left beside it.
    const details = document.querySelector(
      '[data-card-layout="bento-hero"] section[aria-label="Details"]',
    );
    expect(details?.className).toContain('col-span-full');
  });

  it('opens a Description tile picture full screen over the card (plan-board.md "Viewing a card\'s pictures")', async () => {
    const pictures = ['a', 'b'].map((id) => ({
      id,
      name: `${id}.png`,
      size: 1,
      type: 'image/png',
    }));
    open(cardOf({ attachments: pictures }), 'bento-hero', {
      itemsScope: { ownerId: 'o', projectId: 'p', shareCode: null },
    });
    const tile = await screen.findByRole('region', { name: 'Description' });
    fireEvent.click(await within(tile).findByRole('button', { name: 'b.png' }));
    const viewer = await screen.findByRole('dialog', { name: 'b.png' });
    expect(within(viewer).getByText('2 of 2')).toBeTruthy();
    expect(screen.getByRole('dialog', { name: /^Item/ })).toBeTruthy();
  });

  it('Open Pictures opens the viewer at the first picture, the cover (plan-board.md, the Bento tiles)', async () => {
    const plain = { id: 'a', name: 'a.png', size: 1, type: 'image/png' };
    const cover = { id: 'b', name: 'b.png', size: 1, type: 'image/png', cover: true };
    const pictures = [plain, cover];
    open(cardOf({ attachments: pictures }), 'bento-hero', {
      itemsScope: { ownerId: 'o', projectId: 'p', shareCode: null },
    });
    fireEvent.click(await screen.findByRole('button', { name: 'Open Pictures' }));
    const viewer = await screen.findByRole('dialog', { name: 'b.png' });
    // The tile's first is the cover; the viewer keeps the card's own order, so it is the second of two.
    expect(within(viewer).getByText('2 of 2')).toBeTruthy();
    expect(screen.getByRole('dialog', { name: /^Item/ })).toBeTruthy();
  });

  it('Open Description goes to its tab and brings it into sight under the tiles', async () => {
    const scroll = vi.fn();
    const was = Element.prototype.scrollIntoView;
    Element.prototype.scrollIntoView = scroll;
    onTestFinished(() => {
      Element.prototype.scrollIntoView = was;
    });
    open(cardOf({ description: 'Ship it' }), 'bento-hero');
    fireEvent.click(await screen.findByRole('button', { name: 'Open Description' }));
    await waitFor(() => expect(scroll).toHaveBeenCalled());
    expect(screen.getByRole('tabpanel').id).toMatch(/-panel-/);
  });

  it('stacks its tiles by the panel’s own width: one column below 640 px, then two, then four', async () => {
    open(cardOf({ due: '2099-01-01' }), 'bento-hero');
    const dates = await screen.findByRole('region', { name: 'Dates' });
    const scroller = document.querySelector('[data-card-layout="bento-hero"]')!;
    expect(scroller.className).toContain('@container/bento');
    const grid = document.querySelector('[data-bento-grid]')!;
    const classes = grid.className.split(' ');
    expect(classes).toContain('grid-cols-1');
    expect(classes).toContain('@min-[640px]/bento:grid-cols-2');
    expect(classes).toContain('@min-[56rem]/bento:grid-cols-4');
    // No viewport breakpoint: a narrow panel on a wide window still stacks.
    expect(classes.some((c) => /^(min-\[|sm:|md:|lg:)/.test(c))).toBe(false);
    expect(dates.className).toContain('@min-[640px]/bento:col-span-2');
    expect(dates.className).not.toContain('sm:col-span-2');
  });
});

describe('Work and Conversation', () => {
  const asks = thread('t-ai', {
    cards: [{ projectId: 'plan-a', itemId: 'card-1', key: 1 }],
    comments: [
      comment('c-ai', {
        text: 'Which limit should uploads keep?\n- Keep 5 MB\n- Raise to 20 MB',
        ai: true,
        needsResponse: true,
        authorName: 'Claude',
      }),
    ],
  });

  it('mixes the conversation into a chat, an AI question answered in one tap', async () => {
    const { act } = open(cardOf({}), 'work-conversation', { threads: [asks] });
    const chat = await screen.findByRole('region', { name: 'Chat' });
    expect(within(chat).getByText('Which limit should uploads keep?')).toBeTruthy();
    fireEvent.click(within(chat).getByRole('button', { name: 'Raise to 20 MB' }));
    expect(act).toHaveBeenCalledWith({ kind: 'reply', threadId: 't-ai', text: 'Raise to 20 MB' });
  });

  it('signs an assistant’s comment in the chat with the assistant, never its person', async () => {
    const ai = comment('c-ai', { text: 'Checked', ai: true, agent: 'Claude Code' });
    open(cardOf({}), 'work-conversation', { threads: [thread('t-ai', { comments: [ai] })] });
    const chat = await screen.findByRole('region', { name: 'Chat' });
    const said = within(chat).getByRole('article', { name: 'Claude Code, Generated by AI' });
    expect(within(said).getByText('Claude Code')).toBeTruthy();
    expect(within(said).queryByText('Ada King')).toBeNull();
  });

  it('links the addresses in the chat, an AI’s Markdown among them (linked-text.md)', async () => {
    const linked = thread('t-links', {
      comments: [
        comment('c-a', { text: 'See https://example.com/a.' }),
        comment('c-b', { text: 'Done: [the PR](https://example.com/pr)', ai: true }),
      ],
    });
    open(cardOf({}), 'work-conversation', { threads: [linked] });
    const chat = await screen.findByRole('region', { name: 'Chat' });
    const links = within(chat).getAllByRole('link');
    expect(links.map((a) => a.textContent).sort()).toEqual(['https://example.com/a', 'the PR']);
    // The bubble's own colour: the brand blue would vanish on the reader's own.
    for (const a of links) expect(a.className).toContain('text-inherit');
  });

  it('points the composer at a thread with Reply', async () => {
    open(cardOf({}), 'work-conversation', { threads: [asks] });
    const chat = await screen.findByRole('region', { name: 'Chat' });
    fireEvent.click(within(chat).getByRole('button', { name: 'Reply' }));
    expect(await screen.findByRole('textbox', { name: /^Reply to/ })).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'New Thread Instead' }));
    expect(await screen.findByRole('textbox', { name: 'Add a comment' })).toBeTruthy();
  });

  it('keeps a thread picked while the last comment is still being sent', async () => {
    const plain = thread('t-plain', { title: 'Later', comments: [comment('c-p')] });
    const { act } = open(cardOf({}), 'work-conversation', { threads: [plain] });
    let sent: (thread: null) => void = () => {};
    vi.mocked(act).mockReturnValue(new Promise<null>((r) => (sent = r)));
    const chat = await screen.findByRole('region', { name: 'Chat' });
    const box = await screen.findByRole('textbox', { name: 'Add a comment' });
    fireEvent.change(box, { target: { value: 'First' } });
    fireEvent.keyDown(box, { key: 'Enter', ctrlKey: true });
    expect(act).toHaveBeenCalledWith(expect.objectContaining({ kind: 'start', text: 'First' }));
    fireEvent.click(within(chat).getByRole('button', { name: 'Reply' }));
    expect(await screen.findByRole('textbox', { name: 'Reply to Later' })).toBeTruthy();
    await reactAct(async () => sent(null));
    expect(screen.getByRole('textbox', { name: 'Reply to Later' })).toBeTruthy();
    // That reply sent, the composer goes back to a new thread.
    vi.mocked(act).mockResolvedValue(null);
    const reply = screen.getByRole('textbox', { name: 'Reply to Later' });
    fireEvent.change(reply, { target: { value: 'Second' } });
    fireEvent.keyDown(reply, { key: 'Enter', ctrlKey: true });
    expect(await screen.findByRole('textbox', { name: 'Add a comment' })).toBeTruthy();
  });

  it('shows the answers as a list for someone who cannot comment', async () => {
    open(cardOf({}), 'work-conversation', { threads: [asks], canComment: false });
    const chat = await screen.findByRole('region', { name: 'Chat' });
    expect(within(chat).queryByRole('button', { name: 'Raise to 20 MB' })).toBeNull();
    expect(within(chat).getByText('Raise to 20 MB')).toBeTruthy();
  });

  it('is Work, Details and Chat tabs on a phone', async () => {
    env.mobile = true;
    open(cardOf({}), 'work-conversation', { threads: [asks] });
    const tabs = await screen.findByRole('tablist', { name: 'Card' });
    expect(
      within(tabs)
        .getAllByRole('tab')
        .map((t) => t.textContent),
    ).toEqual(['Work', 'Details', 'Chat']);
    fireEvent.click(within(tabs).getByRole('tab', { name: 'Chat' }));
    expect(await screen.findByText('Which limit should uploads keep?')).toBeTruthy();
    expect(screen.getByRole('textbox', { name: 'Add a comment' })).toBeTruthy();
  });
});

describe('Card Story', () => {
  it('puts what it waits on first and tells its story, with Work a switch away', async () => {
    open(cardOf({ 'f-bb': ['card-9'] }), 'card-story');
    const waits = await screen.findByRole('region', { name: 'What it waits on' });
    expect(within(waits).getByText(/9 Sync resolver$/)).toBeTruthy();
    expect(screen.getByRole('list', { name: 'Time in each status' })).toBeTruthy();
    fireEvent.click(screen.getByRole('tab', { name: 'Work' }));
    expect(await screen.findByRole('tab', { name: 'Work', selected: true })).toBeTruthy();
  });

  it('lists the checklist beside the story, each step ticked there', async () => {
    const { onSave } = open(
      cardOf({ checklist: [{ text: 'Call references', done: false }] }),
      'card-story',
    );
    const summary = await screen.findByRole('region', { name: 'Checklist' });
    fireEvent.click(within(summary).getByRole('checkbox', { name: 'Call references' }));
    expect(onSave).toHaveBeenCalledWith('checklist', [{ text: 'Call references', done: true }]);
  });

  it('folds what it waits on to one line on a phone', async () => {
    env.mobile = true;
    open(cardOf({ 'f-bb': ['card-9'] }), 'card-story');
    expect(await screen.findByText('Waits on')).toBeTruthy();
  });
});

import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { AskReply } from '../shared/ask';
import type { Place } from '../shared/places';
import type { ItemView } from '../shared/types';
import { event, resetChrome } from '../test/setup';

const rpc = vi.hoisted(() => ({
  session: vi.fn(),
  signIn: vi.fn(async () => undefined),
  pins: vi.fn(async () => [] as unknown[]),
  pin: vi.fn(async () => undefined),
  home: vi.fn(async (): Promise<unknown> => ({ recent: [], pins: [], live: [], editing: 0 })),
  search: vi.fn(async () => [] as unknown[]),
  item: vi.fn(async (): Promise<unknown> => null),
  preview: vi.fn(async () => null),
  latest: vi.fn(async () => ({ who: 'Sam', what: 'edited it', at: Date.now() - 60_000 })),
  panelItem: vi.fn(async (_arg: object): Promise<string | null> => null),
  takeAsk: vi.fn(async (_arg: object): Promise<unknown> => null),
  places: vi.fn(async () => [] as Place[]),
  send: vi.fn(async () => ({
    link: 'https://plan/link',
    label: 'Q1 Launch › To do',
    undo: { kind: 'card' },
  })),
  undoSend: vi.fn(async () => undefined),
  open: vi.fn(async () => undefined),
  markRead: vi.fn(async () => undefined),
  inbox: vi.fn(async (): Promise<unknown> => ({ count: 0, rows: [] })),
  history: vi.fn(async (): Promise<unknown> => []),
  capture: vi.fn(async () => true),
  joinCall: vi.fn(async () => undefined),
  trash: vi.fn(async () => undefined),
  restore: vi.fn(async () => undefined),
}));
vi.mock('../ui/rpc', () => ({ rpc }));

import { SidePanel } from './SidePanel';
import { forgetPlaces } from './useDropSend';

const item = (id: string, over: Partial<ItemView> = {}): ItemView => ({
  id,
  app: 'liveplanner',
  title: `Plan ${id}`,
  url: `https://www.liveplanner.app/project/${id}`,
  teamId: null,
  updatedAt: Date.now() - 60_000,
  summary: null,
  editor: null,
  call: null,
  ...over,
});

const column: Place = {
  kind: 'card',
  itemId: 'p1',
  title: 'Q1 Launch',
  part: 't1\ntodo\ncard',
  partName: 'To do',
};

type FakePort = {
  onMessage: ReturnType<typeof event>;
  onDisconnect: ReturnType<typeof event>;
  postMessage: ReturnType<typeof vi.fn>;
  disconnect: ReturnType<typeof vi.fn>;
};
let port: FakePort;
type Stub = {
  runtime: { connect: ReturnType<typeof vi.fn> };
  tabs: { query: ReturnType<typeof vi.fn> };
};
type Events = { onActivated: ReturnType<typeof event> };
let chromeStub: Stub;

beforeEach(() => {
  chromeStub = resetChrome();
  forgetPlaces();
  port = { onMessage: event(), onDisconnect: event(), postMessage: vi.fn(), disconnect: vi.fn() };
  chromeStub.runtime.connect = vi.fn(() => port);
  chromeStub.tabs.query = vi.fn(async () => [
    { id: 4, title: 'Checkout · Acme', url: 'https://acme.example/checkout' },
  ]);
  rpc.session.mockResolvedValue({ signedIn: true, sub: 'u1', email: null, teams: [] });
  rpc.pins.mockResolvedValue([
    item('p1', { title: 'Q1 Launch' }),
    item('d1', { app: 'livediagram', title: 'Checkout Flow' }),
  ]);
  rpc.places.mockResolvedValue([column]);
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  vi.clearAllMocks();
});

const dataTransfer = (data: Record<string, string>) => ({
  types: Object.keys(data),
  files: [] as unknown as FileList,
  getData: (type: string) => data[type] ?? '',
  dropEffect: 'none',
});

describe('SidePanel', () => {
  it('asks a signed-out person to sign in', async () => {
    rpc.session.mockResolvedValue({ signedIn: false });
    render(<SidePanel />);
    fireEvent.click(await screen.findByRole('button', { name: 'Sign In' }));
    expect(rpc.signIn).toHaveBeenCalled();
  });

  it('beside a page: the page’s actions, then Pinned and Jump Back In as rows, a row opening its item with Back', async () => {
    rpc.home.mockResolvedValue({
      recent: [item('r1', { app: 'livediagram', title: 'Workers Architecture' })],
      pins: [],
      live: [],
      editing: 0,
    });
    render(<SidePanel />);
    expect(await screen.findByText('Checkout · Acme')).toBeTruthy();
    expect(screen.getByText('acme.example')).toBeTruthy();
    expect(await screen.findByRole('button', { name: /Q1 Launch/ })).toBeTruthy();
    expect(await screen.findByRole('button', { name: /Workers Architecture/ })).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Capture' }));
    expect(rpc.capture).toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: /Checkout Flow/ }));
    expect(await screen.findByRole('heading', { name: 'Checkout Flow' })).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Open in a Tab' }));
    expect(rpc.open).toHaveBeenCalledWith({ url: 'https://www.liveplanner.app/project/d1' });
    fireEvent.click(screen.getByRole('button', { name: 'Back' }));
    expect(await screen.findByText('Checkout · Acme')).toBeTruthy();
  });

  it('beside one of the person’s items: no preview, what waits for them there, and its Activity, following the tab', async () => {
    chromeStub.tabs.query = vi.fn(async () => [
      { id: 7, title: 'Q1 Launch', url: 'https://www.liveplanner.app/project/plan1' },
    ]);
    rpc.item.mockResolvedValue(item('plan1', { title: 'Q1 Launch' }));
    rpc.inbox.mockResolvedValue({
      count: 1,
      rows: [
        {
          key: 'k1',
          kind: 'thread',
          app: 'liveplanner',
          itemId: 'plan1',
          itemTitle: 'Q1 Launch',
          who: 'Priya Shah',
          colour: null,
          text: 'commented on',
          quote: 'Ship Friday?',
          at: Date.now(),
          unread: true,
          url: 'https://x',
          canReply: true,
          live: false,
        },
      ],
    });
    rpc.history.mockResolvedValue([
      { id: 'e1', who: 'Sam', self: false, what: 'edited it', text: null, at: Date.now() - 1000 },
      { id: 'e2', who: 'Sam', self: false, what: 'edited it', text: null, at: Date.now() - 2000 },
      { id: 'e3', who: 'Ada', self: false, what: 'commented', text: 'Nice', at: Date.now() - 3000 },
    ]);
    render(<SidePanel />);
    expect(await screen.findByRole('heading', { name: 'Q1 Launch' })).toBeTruthy();
    expect(rpc.item).toHaveBeenCalledWith({ id: 'plan1' });
    expect(screen.queryByRole('button', { name: 'Open in a Tab' })).toBeNull();
    expect(screen.queryAllByRole('img', { name: /Preview of/ })).toHaveLength(0);
    expect(await screen.findByText('Priya Shah')).toBeTruthy();
    expect(await screen.findByText('· 2 times')).toBeTruthy();
    expect(screen.getByText('Nice')).toBeTruthy();
    // Switching to a tab on another site turns the panel to that page.
    chromeStub.tabs.query = vi.fn(async () => [
      { id: 8, title: 'News', url: 'https://news.example/today' },
    ]);
    await act(async () => {
      (chrome.tabs.onActivated as unknown as { fire: () => void }).fire();
    });
    expect(await screen.findByText('news.example')).toBeTruthy();
  });

  const row = (over: Record<string, unknown> = {}) => ({
    key: 'k1',
    kind: 'thread',
    app: 'liveplanner',
    itemId: 'plan1',
    itemTitle: 'Q1 Launch',
    tabId: 't',
    elementId: 'e',
    who: 'Priya Shah',
    colour: null,
    text: 'commented on',
    quote: null,
    at: Date.now(),
    unread: true,
    url: 'https://www.liveplanner.app/explorer/inbox?at=k1',
    canReply: false,
    live: false,
    ...over,
  });

  it('never keeps the last tab’s item beside a tab whose item can’t be read', async () => {
    const tabs = vi.fn(async () => [
      { id: 7, title: 'Q1 Launch', url: 'https://www.liveplanner.app/project/plan1' },
    ]);
    chromeStub.tabs.query = tabs;
    rpc.item.mockResolvedValueOnce(item('plan1', { title: 'Q1 Launch' }));
    render(<SidePanel />);
    expect(await screen.findByRole('heading', { name: 'Q1 Launch' })).toBeTruthy();
    rpc.item.mockRejectedValueOnce(new Error('not found'));
    tabs.mockResolvedValue([
      { id: 8, title: 'Theirs', url: 'https://www.liveplanner.app/project/plan2' },
    ]);
    act(() => void (chromeStub.tabs as unknown as Events).onActivated.fire({}));
    await waitFor(() => expect(rpc.item).toHaveBeenLastCalledWith({ id: 'plan2' }));
    expect(await screen.findByRole('region', { name: 'This page' })).toBeTruthy();
    expect(screen.queryByRole('heading', { name: 'Q1 Launch' })).toBeNull();
  });

  it('says an answer stopped when another question takes its place', async () => {
    rpc.takeAsk.mockResolvedValueOnce({ question: 'First?', at: Date.now() });
    render(<SidePanel />);
    expect(await screen.findByText('First?')).toBeTruthy();
    rpc.takeAsk.mockResolvedValueOnce({ question: 'Second?', at: Date.now() });
    await act(() => chrome.storage.session.set({ pendingAsk: { question: 'Second?' } }));
    expect(await screen.findByText('Second?')).toBeTruthy();
    expect(screen.getByText('The answer stopped. Ask again.')).toBeTruthy();
    expect(screen.getAllByText('Reading the page and your workspace…')).toHaveLength(1);
  });

  it('opens a For You row in a tab and stays open beside it (the panel is not the popup)', async () => {
    chromeStub.tabs.query = vi.fn(async () => [
      { id: 7, title: 'Q1 Launch', url: 'https://www.liveplanner.app/project/plan1' },
    ]);
    rpc.item.mockResolvedValue(item('plan1', { title: 'Q1 Launch' }));
    rpc.inbox.mockResolvedValue({ count: 1, rows: [row()] });
    const close = vi.spyOn(window, 'close').mockImplementation(() => {});
    render(<SidePanel />);
    fireEvent.click(await screen.findByRole('button', { name: /Priya Shah/ }));
    expect(rpc.markRead).toHaveBeenCalledWith({ key: 'k1', at: expect.any(Number) });
    expect(rpc.open).toHaveBeenCalledWith({
      url: 'https://www.liveplanner.app/explorer/inbox?at=k1',
    });
    expect(close).not.toHaveBeenCalled();
    close.mockRestore();
  });

  it('beside another page, shows the Inbox only while something in it is unread', async () => {
    rpc.inbox.mockResolvedValue({ count: 0, rows: [row({ unread: false })] });
    render(<SidePanel />);
    expect(await screen.findByText('acme.example')).toBeTruthy();
    await waitFor(() => expect(rpc.inbox).toHaveBeenCalled());
    await act(async () => {});
    expect(screen.queryByRole('region', { name: 'Inbox' })).toBeNull();
    expect(screen.queryByText('Priya Shah')).toBeNull();
  });

  it('moves a pinned row to the Trash, and Undo reads Pinned again', async () => {
    rpc.home.mockResolvedValue({ recent: [], pins: [], live: [], editing: 0 });
    render(<SidePanel />);
    fireEvent.contextMenu(await screen.findByRole('button', { name: /Checkout Flow/ }), {
      clientX: 20,
      clientY: 20,
    });
    fireEvent.click(screen.getByRole('menuitem', { name: 'Move to Trash' }));
    await act(async () => fireEvent.click(screen.getByRole('menuitem', { name: 'Move to Trash' })));
    expect(rpc.trash).toHaveBeenCalledWith({ id: 'd1' });
    expect(screen.queryByRole('button', { name: /Checkout Flow/ })).toBeNull();
    const reads = rpc.pins.mock.calls.length;
    await act(async () => fireEvent.click(screen.getByRole('menuitem', { name: 'Undo' })));
    expect(rpc.restore).toHaveBeenCalledWith({ id: 'd1' });
    await waitFor(() => expect(rpc.pins.mock.calls.length).toBeGreaterThan(reads));
    expect(await screen.findByRole('button', { name: /Checkout Flow/ })).toBeTruthy();
  });

  it('reads a picked item again when the panel comes into view, so its preview follows edits', async () => {
    Object.defineProperty(document, 'visibilityState', { value: 'visible', configurable: true });
    rpc.panelItem.mockResolvedValueOnce('p1');
    rpc.item.mockResolvedValueOnce(item('p1', { title: 'Q1 Launch' }));
    rpc.item.mockResolvedValue(item('p1', { title: 'Q1 Launch v2', updatedAt: Date.now() + 1000 }));
    render(<SidePanel />);
    expect(await screen.findByRole('heading', { name: 'Q1 Launch' })).toBeTruthy();
    // The pane listens for the panel coming into view from the effect that also reads the latest edit: wait for that
    // effect, since the heading is drawn a moment before it runs and an event sent in between is lost (it was, in CI).
    await waitFor(() => expect(rpc.latest).toHaveBeenCalledWith({ id: 'p1' }));
    fireEvent(document, new Event('visibilitychange'));
    fireEvent.click(await screen.findByRole('button', { name: 'Open Q1 Launch v2 in a tab' }));
    expect(rpc.open).toHaveBeenCalledWith({ url: 'https://www.liveplanner.app/project/p1' });
  });

  it('opens on the item the background named', async () => {
    rpc.panelItem.mockResolvedValueOnce('k9');
    rpc.item.mockResolvedValueOnce(item('k9', { app: 'liveknowledge', title: 'Handbook' }));
    render(<SidePanel />);
    expect(await screen.findByRole('heading', { name: 'Handbook' })).toBeTruthy();
    expect(rpc.item).toHaveBeenCalledWith({ id: 'k9' });
    // Both name the panel's own window, so another window's stay where they are.
    expect(rpc.panelItem).toHaveBeenCalledWith({ windowId: 5 });
    expect(rpc.takeAsk).toHaveBeenCalledWith({ windowId: 5 });
  });

  it('shows where a drag will land and sends the drop there with the page’s title and link, then undoes it', async () => {
    rpc.panelItem.mockResolvedValueOnce('p1');
    rpc.item.mockResolvedValue(item('p1', { title: 'Q1 Launch' }));
    render(<SidePanel />);
    await screen.findByRole('heading', { name: 'Q1 Launch' });
    await waitFor(() => expect(rpc.places).toHaveBeenCalledWith({ kind: 'card', itemId: 'p1' }));
    const drag = dataTransfer({ 'text/plain': 'Your bank needs to confirm this payment.' });
    fireEvent.dragEnter(document, { dataTransfer: drag });
    const zone = await screen.findByTestId('drop-zone');
    expect(zone.textContent).toContain('Drop to add a new card');
    await waitFor(() => expect(zone.textContent).toContain('In Q1 Launch › To do'));
    fireEvent.drop(zone, { dataTransfer: drag });
    await waitFor(() =>
      expect(rpc.send).toHaveBeenCalledWith({
        place: column,
        payload: {
          title: 'Checkout · Acme',
          url: 'https://acme.example/checkout',
          quote: 'Your bank needs to confirm this payment.',
          note: null,
          image: null,
        },
      }),
    );
    expect(await screen.findByText('Added to Q1 Launch › To do')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Undo' }));
    await waitFor(() =>
      expect(rpc.undoSend).toHaveBeenCalledWith({ place: column, undo: { kind: 'card' } }),
    );
    expect(await screen.findByText('Removed')).toBeTruthy();
  });

  it('takes a dropped link onto a pinned row', async () => {
    render(<SidePanel />);
    const tab = await screen.findByRole('button', { name: /Checkout Flow/ });
    const drag = dataTransfer({
      'text/uri-list': 'https://docs.example/retries',
      'text/plain': 'https://docs.example/retries',
    });
    fireEvent.dragOver(tab, { dataTransfer: drag });
    fireEvent.drop(tab, { dataTransfer: drag });
    await waitFor(() => expect(rpc.places).toHaveBeenCalledWith({ kind: 'diagram', itemId: 'd1' }));
    await waitFor(() =>
      expect(rpc.send).toHaveBeenCalledWith(
        expect.objectContaining({
          payload: expect.objectContaining({
            quote: null,
            note: 'https://docs.example/retries',
            url: 'https://acme.example/checkout',
          }),
        }),
      ),
    );
  });

  it('says when a drop could not be sent', async () => {
    rpc.send.mockRejectedValueOnce(new Error('You can view this plan but not add cards to it'));
    rpc.panelItem.mockResolvedValueOnce('p1');
    rpc.item.mockResolvedValue(item('p1', { title: 'Q1 Launch' }));
    render(<SidePanel />);
    await screen.findByRole('heading', { name: 'Q1 Launch' });
    await waitFor(() => expect(rpc.places).toHaveBeenCalled());
    const drag = dataTransfer({ 'text/plain': 'words' });
    fireEvent.dragEnter(document, { dataTransfer: drag });
    fireEvent.drop(await screen.findByTestId('drop-zone'), { dataTransfer: drag });
    expect(await screen.findByText('You can view this plan but not add cards to it')).toBeTruthy();
    // The column it was for may have gone: the next drop reads where to land again.
    rpc.places.mockResolvedValue([{ ...column, part: 't1\ndoing\ncard', partName: 'Doing' }]);
    fireEvent.dragEnter(document, { dataTransfer: drag });
    fireEvent.drop(await screen.findByTestId('drop-zone'), { dataTransfer: drag });
    expect(await screen.findByText(/^Added to/)).toBeTruthy();
    expect(rpc.send).toHaveBeenLastCalledWith(
      expect.objectContaining({ place: expect.objectContaining({ partName: 'Doing' }) }),
    );
  });

  it('stops the answer under way for a new chat, so none of it lands in the next answer', async () => {
    rpc.takeAsk.mockResolvedValueOnce({ question: 'First?', at: Date.now() });
    render(<SidePanel />);
    expect(await screen.findByText('First?')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'New Chat' }));
    expect(port.disconnect).toHaveBeenCalled();
    fireEvent.change(screen.getByRole('textbox', { name: 'Ask AI' }), {
      target: { value: 'Second?' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Send' }));
    expect(chromeStub.runtime.connect).toHaveBeenCalledTimes(2);
  });

  it('starts again when another account is signed in on the website, never sending the last one’s questions', async () => {
    rpc.takeAsk.mockResolvedValueOnce({ question: 'What is our margin?', at: Date.now() });
    render(<SidePanel />);
    expect(await screen.findByText('What is our margin?')).toBeTruthy();
    rpc.session.mockResolvedValue({ signedIn: true, sub: 'u2', email: null, teams: [] });
    act(() => void window.dispatchEvent(new Event('focus')));
    await waitFor(() => expect(screen.queryByText('What is our margin?')).toBeNull());
    // The old panel's clean-up runs just after its page goes.
    await waitFor(() => expect(port.disconnect).toHaveBeenCalled());
  });

  it('streams an answer over the Ask port with the page as a removable chip and sources as chips', async () => {
    rpc.takeAsk.mockResolvedValueOnce({
      context: {
        title: 'Checkout · Acme',
        url: 'https://acme.example/checkout',
        text: 'Payment failed',
        selection: false,
      },
      at: Date.now(),
    });
    render(<SidePanel />);
    expect((await screen.findAllByText('Checkout · Acme')).length).toBeGreaterThan(0);
    const box = screen.getByRole('textbox', { name: 'Ask AI' });
    fireEvent.change(box, { target: { value: 'Is this a known bug?' } });
    // The Enter that picks an input method's word asks nothing yet.
    fireEvent.keyDown(box, { key: 'Enter', isComposing: true });
    expect(port.postMessage).not.toHaveBeenCalled();
    fireEvent.keyDown(box, { key: 'Enter' });
    expect(chromeStub.runtime.connect).toHaveBeenCalledWith({ name: 'ask' });
    expect(port.postMessage).toHaveBeenCalledWith({
      question: 'Is this a known bug?',
      context: {
        title: 'Checkout · Acme',
        url: 'https://acme.example/checkout',
        text: 'Payment failed',
        selection: false,
      },
      history: [],
    });
    const reply = (r: AskReply) => act(() => void port.onMessage.fire(r));
    reply({ type: 'delta', text: 'It matches ' });
    reply({ type: 'delta', text: '3DS payments fail on retry.' });
    expect(await screen.findByText('It matches 3DS payments fail on retry.')).toBeTruthy();
    reply({
      type: 'sources',
      sources: [
        { title: '3DS payments fail', url: 'https://plan/card', app: 'liveplanner', itemId: 'p1' },
        { title: 'This Page', url: 'https://acme.example/checkout', app: null, itemId: null },
      ],
    });
    reply({ type: 'done' });
    fireEvent.click(await screen.findByRole('button', { name: 'Open 3DS payments fail' }));
    expect(rpc.open).toHaveBeenCalledWith({ url: 'https://plan/card' });
    expect(screen.getByText('This Page').tagName).toBe('SPAN');

    // A follow-up carries the conversation; removing the page leaves it out.
    fireEvent.click(screen.getByRole('button', { name: 'Remove the Page' }));
    fireEvent.change(box, { target: { value: 'And the fix?' } });
    fireEvent.click(screen.getByRole('button', { name: 'Send' }));
    expect(port.postMessage).toHaveBeenLastCalledWith({
      question: 'And the fix?',
      context: null,
      history: [
        { question: 'Is this a known bug?', answer: 'It matches 3DS payments fail on retry.' },
      ],
    });
    reply({ type: 'error', message: 'The day’s built-in questions are used' });
    expect(await screen.findByText('The day’s built-in questions are used')).toBeTruthy();
  });

  it('asks the question it was opened with', async () => {
    rpc.takeAsk.mockResolvedValueOnce({
      question: 'Summarise this',
      context: { title: 'T', url: 'https://t.example', text: 'x', selection: true },
      at: Date.now(),
    });
    render(<SidePanel />);
    await waitFor(() =>
      expect(port.postMessage).toHaveBeenCalledWith(
        expect.objectContaining({ question: 'Summarise this' }),
      ),
    );
    expect(await screen.findByText('Summarise this')).toBeTruthy();
  });

  it('says when finding an item failed, never that nothing matches', async () => {
    rpc.search.mockRejectedValueOnce(new Error('busy'));
    render(<SidePanel />);
    fireEvent.click(await screen.findByRole('button', { name: 'Find an Item' }));
    fireEvent.change(screen.getByRole('combobox', { name: 'Find an item' }), {
      target: { value: 'launch' },
    });
    expect(await screen.findByText('Your search didn’t go through.')).toBeTruthy();
    expect(screen.queryByText(/Nothing matches/)).toBeNull();
  });

  it('answers a quick Enter by the words typed, not by the rows before', async () => {
    rpc.search.mockResolvedValueOnce([item('n1', { title: 'Launch Notes' })]);
    rpc.search.mockResolvedValue([item('n2', { title: 'Launch Plan' })]);
    render(<SidePanel />);
    fireEvent.click(await screen.findByRole('button', { name: 'Pin an Item' }));
    const box = screen.getByRole('combobox', { name: 'Pin an item' });
    fireEvent.change(box, { target: { value: 'launch' } });
    expect(await screen.findByText('Launch Notes')).toBeTruthy();
    fireEvent.change(box, { target: { value: 'launch plan' } });
    fireEvent.keyDown(box, { key: 'Enter' });
    await waitFor(() => expect(rpc.pin).toHaveBeenCalledWith({ id: 'n2', on: true }));
    expect(rpc.pin).toHaveBeenCalledTimes(1);
  });

  it('pins an item found through the plus', async () => {
    rpc.search.mockResolvedValue([item('n1', { app: 'livedocuments', title: 'Launch Notes' })]);
    render(<SidePanel />);
    fireEvent.click(await screen.findByRole('button', { name: 'Pin an Item' }));
    fireEvent.change(screen.getByRole('combobox', { name: 'Pin an item' }), {
      target: { value: 'launch' },
    });
    fireEvent.click(await screen.findByText('Launch Notes'));
    expect(rpc.pin).toHaveBeenCalledWith({ id: 'n1', on: true });
    expect(await screen.findByRole('heading', { name: 'Launch Notes' })).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Unpin' }));
    expect(rpc.pin).toHaveBeenLastCalledWith({ id: 'n1', on: false });
  });
});

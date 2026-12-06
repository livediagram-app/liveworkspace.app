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
  home: vi.fn(async () => ({ recent: [], pins: [], live: [], editing: 0 })),
  search: vi.fn(async () => [] as unknown[]),
  item: vi.fn(async (): Promise<unknown> => null),
  preview: vi.fn(async () => null),
  latest: vi.fn(async () => ({ who: 'Sam', what: 'edited it', at: Date.now() - 60_000 })),
  panelItem: vi.fn(async (): Promise<string | null> => null),
  takeAsk: vi.fn(async (): Promise<unknown> => null),
  places: vi.fn(async () => [] as Place[]),
  send: vi.fn(async () => ({
    link: 'https://plan/link',
    label: 'Q1 Launch › To do',
    undo: { kind: 'card' },
  })),
  undoSend: vi.fn(async () => undefined),
  open: vi.fn(async () => undefined),
}));
vi.mock('../ui/rpc', () => ({ rpc }));

import { SidePanel } from './SidePanel';
import { forgetFraming } from './frame';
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
let chromeStub: Stub;

beforeEach(() => {
  chromeStub = resetChrome();
  forgetFraming();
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
  // An editor that refuses the frame (its frame-ancestors leave the extension out): the panel shows the preview instead.
  vi.stubGlobal(
    'fetch',
    vi.fn(
      async () =>
        new Response('', { headers: { 'Content-Security-Policy': "frame-ancestors 'none'" } }),
    ),
  );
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

  it('shows the pins as tabs and the first one, with its preview and Open when its editor won’t frame', async () => {
    render(<SidePanel />);
    const tabs = await screen.findByRole('navigation', { name: 'Pinned items' });
    await waitFor(() => expect(tabs.querySelectorAll('button[aria-pressed]')).toHaveLength(2));
    expect(await screen.findByRole('heading', { name: 'Q1 Launch' })).toBeTruthy();
    expect(await screen.findByText(/opens in its own tab to edit/)).toBeTruthy();
    expect(screen.getByText(/Sam edited it/)).toBeTruthy();
    expect(screen.queryByTitle('Q1 Launch, live')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Checkout Flow' }));
    expect(await screen.findByRole('heading', { name: 'Checkout Flow' })).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Open' }));
    expect(rpc.open).toHaveBeenCalledWith({ url: 'https://www.liveplanner.app/project/d1' });
  });

  it('frames the live editor when the app lets the extension frame it', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(
        async () =>
          new Response('', {
            headers: {
              'Content-Security-Policy': "frame-ancestors 'self' chrome-extension://test-extension",
            },
          }),
      ),
    );
    render(<SidePanel />);
    const frame = await screen.findByTitle('Q1 Launch, live');
    expect(frame.getAttribute('src')).toBe('https://www.liveplanner.app/project/p1');
  });

  it('opens on the item the background named', async () => {
    rpc.panelItem.mockResolvedValueOnce('k9');
    rpc.item.mockResolvedValueOnce(item('k9', { app: 'liveknowledge', title: 'Handbook' }));
    render(<SidePanel />);
    expect(await screen.findByRole('heading', { name: 'Handbook' })).toBeTruthy();
    expect(rpc.item).toHaveBeenCalledWith({ id: 'k9' });
  });

  it('shows where a drag will land and sends the drop there with the page’s title and link, then undoes it', async () => {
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

  it('takes a dropped link onto a pinned tab', async () => {
    render(<SidePanel />);
    const tab = await screen.findByRole('button', { name: 'Checkout Flow' });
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
    render(<SidePanel />);
    await screen.findByRole('heading', { name: 'Q1 Launch' });
    await waitFor(() => expect(rpc.places).toHaveBeenCalled());
    const drag = dataTransfer({ 'text/plain': 'words' });
    fireEvent.dragEnter(document, { dataTransfer: drag });
    fireEvent.drop(await screen.findByTestId('drop-zone'), { dataTransfer: drag });
    expect(await screen.findByText('You can view this plan but not add cards to it')).toBeTruthy();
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
    expect(await screen.findByText('Checkout · Acme')).toBeTruthy();
    const box = screen.getByRole('textbox', { name: 'Ask AI' });
    fireEvent.change(box, { target: { value: 'Is this a known bug?' } });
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
    expect(screen.getByRole('button', { name: 'Launch Notes' })).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Unpin' }));
    expect(rpc.pin).toHaveBeenLastCalledWith({ id: 'n1', on: false });
  });
});

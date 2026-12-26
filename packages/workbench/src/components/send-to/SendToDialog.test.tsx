// @vitest-environment jsdom
// Send To's dialog (liveworkspace/docs/specs/004-index/send-to.md "The dialog", "The step", "Progress, cancel and the
// link"): the four tiles and their reasons, the arrow keys, Plan and Knowledge Base handing over to their own pickers,
// and Slide Deck and Infographic making an empty document, opening it with the outline in its fragment, a Cancel
// trashing one made meanwhile, a refusal said in fixed words, and the link at the end; Add as a connected tab linking
// the source and the new document before it opens (Work Tracker 1677). Also the host and the read-only toolbar button.
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { IndexError, readDocumentSendFragment } from '@liveworkspace/index-client';
import { forcePro } from '@liveworkspace/subscription-ui/flag';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const toast = vi.hoisted(() => ({ success: vi.fn(), info: vi.fn(), warning: vi.fn() }));
const knowledge = vi.hoisted(() => ({ sendToKnowledge: vi.fn() }));
const plan = vi.hoisted(() => ({ sendElements: vi.fn(), canSendElements: vi.fn(() => true) }));
const track = vi.hoisted(() => vi.fn());
vi.mock('../../hooks/ui/useToast', () => ({ useToast: () => toast }));
vi.mock('../../lib/index-client', () => ({ indexClient: {} }));
vi.mock('../ai/WorkbenchAiSource', () => ({
  WorkbenchAiSource: ({ allowance, id }: { allowance: string; id: string }) => (
    <p id={id} data-ai-source="">
      {allowance}
    </p>
  ),
}));
vi.mock('../send-to-knowledge/send-to-knowledge-entry', () => knowledge);
vi.mock('../send-to-plan/send-menu-item', () => plan);
vi.mock('../../bindings', () => ({ workbench: { track } }));

import { SendToButton } from './SendToButton';
import { SendToDialog, tileAfterKey, tileColumns, type SendToSession } from './SendToDialog';
import { draftCost, draftSteps } from './SendToDocumentStep';
import { SendToHost } from './SendToHost';
import { onSendTo, openSendTo, type SendToAsk } from './send-to-entry';

const SESSION: SendToSession = { app: 'livediagram', signedIn: true, offline: false };
const ELEMENTS = [
  { id: 'a', type: 'sticky', label: 'Hire', x: 0, y: 0 },
  { id: 'b', type: 'sticky', label: 'Train', x: 50, y: 0 },
];
const CAPTURE = {
  tabId: 't1',
  elementIds: ['a', 'b'],
  heading: 'Hire',
  picture: async () => null,
  selection: {
    items: [
      { id: 'a', kind: 'sticky', label: 'Hire' },
      { id: 'b', kind: 'sticky', label: 'Train' },
    ],
    links: [{ from: 'a', to: 'b' }],
  },
};

let tab: {
  closed: boolean;
  close: ReturnType<typeof vi.fn>;
  opener: unknown;
  location: { href: string };
};
beforeEach(() => {
  tab = { closed: false, close: vi.fn(), opener: {}, location: { href: '' } };
  vi.spyOn(window, 'open').mockReturnValue(tab as never);
});
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  toast.success.mockReset();
  knowledge.sendToKnowledge.mockReset();
  plan.sendElements.mockReset();
  plan.canSendElements.mockReset().mockReturnValue(true);
  track.mockReset();
  toast.warning.mockReset();
  forcePro(null);
  localStorage.clear();
});

function setup(
  over: { ask?: Partial<SendToAsk>; session?: Partial<SendToSession>; client?: object } = {},
) {
  const onClose = vi.fn();
  const client = {
    newDocumentForSend: vi.fn().mockResolvedValue({
      item: { id: 'D', title: 'Retro Deck' },
      link: 'https://docs/document/D',
    }),
    deleteItem: vi.fn().mockResolvedValue(undefined),
    linkedTabs: vi.fn(),
    linkedTabsSource: vi.fn().mockResolvedValue({ source: 'can' }),
    linkTabs: vi.fn().mockResolvedValue({ source: 'made', target: 'made' }),
    ...over.client,
  };
  const ask: SendToAsk = { elements: ELEMENTS, ...over.ask };
  render(
    <SendToDialog
      ask={ask}
      session={{ ...SESSION, ...over.session }}
      source={{ itemId: 'S', title: 'Retro' }}
      onClose={onClose}
      client={client as never}
    />,
  );
  return { onClose, client };
}

// A matchMedia answering every query alike, with the listener calls the dialog's hooks make.
const media = (matches: boolean) => (query: string) => ({
  matches,
  media: query,
  addEventListener: () => {},
  removeEventListener: () => {},
});

const tile = (name: string) =>
  screen.getByRole<HTMLButtonElement>('button', { name: new RegExp(`^${name}`) });

describe('the tiles', () => {
  it('shows each tile its destination app logo, centred, greyed ones too', () => {
    setup({ ask: { knowledge: () => CAPTURE }, session: { signedIn: false } });
    const apps = ['liveplanner', 'liveknowledge', 'livedocuments', 'livedocuments'];
    const tiles = [...document.querySelectorAll<HTMLElement>('[data-send-to-tile]')];
    expect(tiles.map((t) => t.dataset.sendToApp)).toEqual(apps);
    for (const t of tiles) {
      expect(t.querySelector('svg')).toBeTruthy();
      expect(t.className).toContain('items-center');
      expect(t.className).toContain('text-center');
    }
  });

  it('offers the four destinations in a group named for them, and counts the open', () => {
    setup({ ask: { knowledge: () => CAPTURE } });
    expect(screen.getByRole('dialog', { name: 'Send To' })).toBeTruthy();
    const group = screen.getByRole('group', { name: 'Destinations' });
    expect([...group.querySelectorAll('[data-send-to-tile]')].map((b) => b.textContent)).toEqual([
      'PlanMake cards from these in liveplanner',
      'Knowledge BaseWrite these up on a knowledgebase page',
      'Slide DeckAI drafts a new deck from these',
      'InfographicAI drafts a new infographic from these',
    ]);
    expect(tile('Plan').getAttribute('aria-disabled')).toBeNull();
    expect(track).toHaveBeenCalledWith('UI', 'Opened', 'SendTo');
  });

  it('greys a tile out of reach with why, and does nothing on its press', () => {
    plan.canSendElements.mockReturnValue(false);
    const { onClose } = setup({ ask: { elements: [{ id: 'p', type: 'image' }] } });
    const planTile = tile('Plan');
    expect(planTile.getAttribute('aria-disabled')).toBe('true');
    expect(planTile.textContent).toContain('Nothing selected has words to make a card from.');
    expect(tile('Knowledge Base').textContent).toContain('Not offered in livediagram yet.');
    expect(tile('Slide Deck').textContent).toContain('Nothing selected has words for AI');
    fireEvent.click(planTile);
    fireEvent.click(tile('Slide Deck'));
    expect(onClose).not.toHaveBeenCalled();
    expect(plan.sendElements).not.toHaveBeenCalled();
    expect(screen.getByRole('dialog', { name: 'Send To' })).toBeTruthy();
  });

  it('says Offline and signed out before anything else', () => {
    setup({ session: { offline: true } });
    expect(tile('Plan').textContent).toContain('Saved only in this browser.');
    cleanup();
    setup({ session: { signedIn: false } });
    expect(tile('Infographic').textContent).toContain('Sign in to send these');
  });

  it('moves through the tiles as a grid: rows with Up and Down, across with wrapping, Home and End', () => {
    setup({ ask: { knowledge: () => CAPTURE } });
    const group = screen.getByRole('group', { name: 'Destinations' });
    const key = (k: string) => fireEvent.keyDown(group, { key: k });
    tile('Plan').focus();
    key('ArrowDown');
    expect(document.activeElement).toBe(tile('Slide Deck'));
    // The bottom row stops at its edge.
    key('ArrowDown');
    expect(document.activeElement).toBe(tile('Slide Deck'));
    key('ArrowRight');
    expect(document.activeElement).toBe(tile('Infographic'));
    key('ArrowUp');
    expect(document.activeElement).toBe(tile('Knowledge Base'));
    key('ArrowUp');
    expect(document.activeElement).toBe(tile('Knowledge Base'));
    // Across wraps round, the last tile to the first and back.
    key('ArrowRight');
    expect(document.activeElement).toBe(tile('Slide Deck'));
    key('End');
    expect(document.activeElement).toBe(tile('Infographic'));
    key('ArrowRight');
    expect(document.activeElement).toBe(tile('Plan'));
    key('ArrowLeft');
    expect(document.activeElement).toBe(tile('Infographic'));
    key('Home');
    expect(document.activeElement).toBe(tile('Plan'));
    key('Enter');
    expect(document.activeElement).toBe(tile('Plan'));
    (document.activeElement as HTMLElement).blur();
    key('ArrowRight');
    expect(document.activeElement).toBe(document.body);
  });

  it('steps one tile with Up and Down on a phone, where the tiles are one column', () => {
    vi.stubGlobal('matchMedia', media(false));
    try {
      expect(tileColumns()).toBe(1);
      setup({ ask: { knowledge: () => CAPTURE } });
      const group = screen.getByRole('group', { name: 'Destinations' });
      tile('Plan').focus();
      fireEvent.keyDown(group, { key: 'ArrowDown' });
      expect(document.activeElement).toBe(tile('Knowledge Base'));
      fireEvent.keyDown(group, { key: 'ArrowUp' });
      expect(document.activeElement).toBe(tile('Plan'));
    } finally {
      vi.unstubAllGlobals();
    }
    vi.stubGlobal('matchMedia', media(true));
    expect(tileColumns()).toBe(2);
    vi.unstubAllGlobals();
  });

  it('works out each key in a grid of any width', () => {
    expect(tileAfterKey('ArrowDown', 0, 4, 2)).toBe(2);
    expect(tileAfterKey('ArrowDown', 3, 4, 1)).toBe(3);
    expect(tileAfterKey('ArrowUp', 1, 4, 1)).toBe(0);
    expect(tileAfterKey('Tab', 1, 4, 2)).toBeNull();
  });

  it('hands Plan to the shared picker, or the app’s own, closing first', () => {
    const { onClose } = setup();
    fireEvent.click(tile('Plan'));
    expect(onClose).toHaveBeenCalledOnce();
    expect(plan.sendElements).toHaveBeenCalledWith(ELEMENTS);
    cleanup();
    const own = vi.fn();
    setup({ ask: { plan: own } });
    fireEvent.click(tile('Plan'));
    expect(own).toHaveBeenCalledOnce();
    expect(plan.sendElements).toHaveBeenCalledOnce();
  });

  it('hands Knowledge Base the app’s capture, read on the press', () => {
    const capture = vi.fn(() => CAPTURE);
    const { onClose } = setup({ ask: { knowledge: capture } });
    fireEvent.click(tile('Knowledge Base'));
    expect(onClose).toHaveBeenCalledOnce();
    expect(knowledge.sendToKnowledge).toHaveBeenCalledWith(CAPTURE);
  });
});

describe('a deck or an infographic', () => {
  it('shows what is sent, the name and the cost, and goes back', async () => {
    setup({ ask: { knowledge: () => CAPTURE } });
    fireEvent.click(tile('Slide Deck'));
    expect(await screen.findByRole('dialog', { name: 'Send to Slide Deck' })).toBeTruthy();
    expect(track).toHaveBeenCalledWith('UI', 'Opened', 'SendToDocument');
    const sent = document.querySelector('[data-send-to-outline]')!;
    expect(sent.textContent).toBe('# Retro\n\n- Hire\n- Train\n\nConnections:\n- Hire → Train');
    expect(screen.getByText(/2 items, 1 arrow\./)).toBeTruthy();
    expect(screen.getByLabelText<HTMLInputElement>('Name').value).toBe('Retro Deck');
    expect(document.querySelector('[data-ai-source]')!.textContent).toBe(
      'Uses about 3 of your built-in AI questions for today.',
    );
    fireEvent.click(screen.getByRole('button', { name: 'Back' }));
    expect(await screen.findByRole('dialog', { name: 'Send To' })).toBeTruthy();
    // Back hands focus to the tile that was chosen, not to Close.
    await waitFor(() => expect(document.activeElement).toBe(tile('Slide Deck')));
    // Escape goes back from the step too, rather than closing, and focus returns the same way.
    fireEvent.click(tile('Infographic'));
    await screen.findByRole('dialog', { name: 'Send to Infographic' });
    fireEvent.keyDown(document.activeElement ?? document.body, { key: 'Escape' });
    expect(await screen.findByRole('dialog', { name: 'Send To' })).toBeTruthy();
    await waitFor(() => expect(document.activeElement).toBe(tile('Infographic')));
  });

  it('makes the document, opens it drafting, and ends on its link', async () => {
    const { client, onClose } = setup();
    fireEvent.click(tile('Infographic'));
    fireEvent.change(await screen.findByLabelText('Name'), { target: { value: ' Facts ' } });
    fireEvent.click(screen.getByRole('button', { name: /Make Infographic/ }));
    expect(await screen.findByText(/is being drafted in livedocuments/)).toBeTruthy();
    expect(client.newDocumentForSend).toHaveBeenCalledWith({
      kind: 'infographic',
      name: 'Facts',
      sourceId: 'S',
      attempt: expect.any(String),
    });
    const [base, fragment] = tab.location.href.split('#');
    expect(base).toBe('https://docs/document/D');
    expect(readDocumentSendFragment(fragment!)).toEqual({
      kind: 'infographic',
      prompt: '# Retro\n\n- Hire\n- Train',
    });
    // Opened already, so the link only opens it: no second draft.
    const open = screen.getByRole('link', { name: 'Open Infographic' });
    expect(open.getAttribute('href')).toBe('https://docs/document/D');
    expect(track).toHaveBeenCalledWith('UI', 'Created', 'SendToDocument');
    expect(toast.success).toHaveBeenCalledWith('Infographic made: Retro Deck', expect.anything());
    const [, options] = toast.success.mock.calls[0] as [
      string,
      { action: { onSelect: () => void } },
    ];
    options.action.onSelect();
    expect(window.open).toHaveBeenLastCalledWith('https://docs/document/D', '_blank', 'noopener');
    fireEvent.click(screen.getByRole('button', { name: 'Done' }));
    expect(onClose).toHaveBeenCalledOnce();
  });

  it('opens no tab where the browser throws, and the link then drafts', async () => {
    vi.mocked(window.open).mockImplementation(() => {
      throw new Error('blocked');
    });
    setup();
    fireEvent.click(tile('Slide Deck'));
    fireEvent.click(await screen.findByRole('button', { name: /Make Deck/ }));
    const open = await screen.findByRole('link', { name: 'Open Deck' });
    expect(open.getAttribute('href')).toContain('#send=');
  });

  it('carries the words on the link when the browser held the tab back', async () => {
    vi.mocked(window.open).mockReturnValue(null);
    setup({
      client: {
        newDocumentForSend: vi
          .fn()
          .mockResolvedValue({ item: { id: 'D', title: '' }, link: 'https://docs/document/D' }),
      },
    });
    fireEvent.click(tile('Slide Deck'));
    fireEvent.click(await screen.findByRole('button', { name: /Make Deck/ }));
    const open = await screen.findByRole('link', { name: 'Open Deck' });
    expect(readDocumentSendFragment(open.getAttribute('href')!.split('#')[1]!)?.kind).toBe(
      'slides',
    );
    expect(screen.getByText('Retro Deck')).toBeTruthy();
  });

  it('puts a document made after a Cancel in the Trash and opens nothing', async () => {
    let answer: (v: unknown) => void = () => {};
    const { client } = setup({
      client: { newDocumentForSend: vi.fn(() => new Promise((r) => (answer = r))) },
    });
    fireEvent.click(tile('Slide Deck'));
    fireEvent.click(await screen.findByRole('button', { name: /Make Deck/ }));
    expect(await screen.findByText('Making the deck…')).toBeTruthy();
    // Escape does not close it while the document is being made.
    fireEvent.keyDown(document.activeElement ?? document.body, { key: 'Escape' });
    expect(screen.getByText('Making the deck…')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));
    expect(tab.close).toHaveBeenCalled();
    expect(screen.queryByText('Making the deck…')).toBeNull();
    await act(async () =>
      answer({ item: { id: 'LATE', title: 'x' }, link: 'https://docs/document/LATE' }),
    );
    expect(client.deleteItem).toHaveBeenCalledWith('LATE');
    // A Trash that fails is let go: the person sees nothing of it.
    client.deleteItem.mockRejectedValueOnce(new Error('offline'));
    fireEvent.click(screen.getByRole('button', { name: /Make Deck/ }));
    fireEvent.click(await screen.findByRole('button', { name: 'Cancel' }));
    await act(async () =>
      answer({ item: { id: 'LATER', title: 'x' }, link: 'https://docs/document/LATER' }),
    );
    expect(client.deleteItem).toHaveBeenLastCalledWith('LATER');
    expect(tab.location.href).toBe('');
    expect(toast.success).not.toHaveBeenCalled();
  });

  it('keeps one attempt while it is tried again, and a new one once made', async () => {
    const newDocumentForSend = vi
      .fn()
      .mockRejectedValueOnce(new IndexError(503, 'document_unavailable'))
      .mockResolvedValue({ item: { id: 'D', title: '' }, link: 'https://docs/document/D' });
    setup({ client: { newDocumentForSend } });
    fireEvent.click(tile('Slide Deck'));
    fireEvent.click(await screen.findByRole('button', { name: /Make Deck/ }));
    await screen.findByRole('alert');
    fireEvent.click(screen.getByRole('button', { name: /Make Deck/ }));
    await screen.findByRole('link', { name: 'Open Deck' });
    const [first, again] = newDocumentForSend.mock.calls.map(
      ([a]) => (a as { attempt: string }).attempt,
    );
    expect(again).toBe(first);
  });

  it('bins a document whose answer was lost after a Cancel, and never picks it up again', async () => {
    const fails: ((e: unknown) => void)[] = [];
    const newDocumentForSend = vi.fn((_ask: { attempt: string }) =>
      fails.length === 0
        ? new Promise((_, r) => fails.push(r))
        : Promise.resolve({ item: { id: 'LATE', title: 'x' }, link: 'https://docs/document/LATE' }),
    );
    const { client } = setup({ client: { newDocumentForSend } });
    fireEvent.click(tile('Slide Deck'));
    fireEvent.click(await screen.findByRole('button', { name: /Make Deck/ }));
    fireEvent.click(await screen.findByRole('button', { name: 'Cancel' }));
    await act(async () => fails[0]!(new IndexError(503, 'document_unavailable')));
    await waitFor(() => expect(client.deleteItem).toHaveBeenCalledWith('LATE'));
    fireEvent.click(screen.getByRole('button', { name: /Make Deck/ }));
    await screen.findByRole('link', { name: 'Open Deck' });
    const [first, retake, next] = newDocumentForSend.mock.calls.map(([a]) => a.attempt);
    expect(retake).toBe(first);
    expect(next).not.toBe(first);
  });

  it('asks for nothing more after a Cancel that a refusal follows', async () => {
    let fail: (e: unknown) => void = () => {};
    const { client } = setup({
      client: { newDocumentForSend: vi.fn(() => new Promise((_, r) => (fail = r))) },
    });
    fireEvent.click(tile('Slide Deck'));
    fireEvent.click(await screen.findByRole('button', { name: /Make Deck/ }));
    fireEvent.click(await screen.findByRole('button', { name: 'Cancel' }));
    await act(async () => fail(new IndexError(404, 'not_found')));
    expect(client.newDocumentForSend).toHaveBeenCalledOnce();
  });

  it('closes on Cancel when nothing is under way, and keeps quiet on a refusal after a Cancel', async () => {
    let fail: (e: unknown) => void = () => {};
    const { onClose } = setup({
      client: { newDocumentForSend: vi.fn(() => new Promise((_, r) => (fail = r))) },
    });
    fireEvent.click(tile('Slide Deck'));
    fireEvent.click(await screen.findByRole('button', { name: /Make Deck/ }));
    fireEvent.click(await screen.findByRole('button', { name: 'Cancel' }));
    await act(async () => fail(new Error('gone')));
    // Asked for once more, to bin what was made; that failing is let go too.
    await act(async () => fail(new Error('still gone')));
    expect(screen.queryByRole('alert')).toBeNull();
    expect(track).not.toHaveBeenCalledWith('UI', 'Refused', 'SendToDocument');
    fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));
    expect(onClose).toHaveBeenCalledOnce();
  });

  it.each([
    [new IndexError(429, 'rate_limited'), 'That is a lot at once. Try again in a minute.'],
    [new IndexError(403, 'sign_in_required'), 'Sign in to send these to another app.'],
    [new IndexError(404, 'not_found'), "You can't send from here any more. Reload and try again."],
    [
      new IndexError(503, 'document_unavailable'),
      "livedocuments couldn't be reached. Try again in a moment.",
    ],
    [new Error('offline'), "livedocuments couldn't be reached. Try again in a moment."],
  ])('says a refusal in fixed words (%s)', async (error, words) => {
    setup({ client: { newDocumentForSend: vi.fn().mockRejectedValue(error) } });
    fireEvent.click(tile('Slide Deck'));
    fireEvent.click(await screen.findByRole('button', { name: /Make Deck/ }));
    expect((await screen.findByRole('alert')).textContent).toBe(words);
    expect(tab.close).toHaveBeenCalled();
    expect(track).toHaveBeenCalledWith('UI', 'Refused', 'SendToDocument');
  });

  it('makes nothing without a name', async () => {
    const { client } = setup();
    fireEvent.click(tile('Slide Deck'));
    fireEvent.change(await screen.findByLabelText('Name'), { target: { value: '   ' } });
    const make = screen.getByRole<HTMLButtonElement>('button', { name: /Make Deck/ });
    expect(make.disabled).toBe(true);
    fireEvent.submit(make.closest('form')!);
    expect(client.newDocumentForSend).not.toHaveBeenCalled();
  });

  it('counts one item and several arrows', async () => {
    setup({ ask: { elements: [ELEMENTS[0]!] } });
    fireEvent.click(tile('Slide Deck'));
    expect(await screen.findByText(/^1 item\./)).toBeTruthy();
    cleanup();
    const both = {
      ...CAPTURE.selection,
      links: [...CAPTURE.selection.links, { from: 'b', to: 'a' }],
    };
    setup({ ask: { knowledge: () => ({ ...CAPTURE, selection: both }) } });
    fireEvent.click(tile('Slide Deck'));
    expect(await screen.findByText(/^2 items, 2 arrows\./)).toBeTruthy();
  });

  it('says a long selection was cut', async () => {
    const many = Array.from({ length: 900 }, (_, i) => ({
      id: `e${i}`,
      type: 'sticky',
      label: `A sticky with some words on it, number ${i}`,
    }));
    setup({ ask: { elements: many } });
    fireEvent.click(tile('Slide Deck'));
    expect(await screen.findByText(/too long to send whole/)).toBeTruthy();
  });

  it('keeps quiet once the dialog is gone before the index answers', async () => {
    let answer: (v: unknown) => void = () => {};
    let fail: (e: unknown) => void = () => {};
    const made = vi.fn(() => new Promise((r) => (answer = r)));
    setup({ client: { newDocumentForSend: made } });
    fireEvent.click(tile('Slide Deck'));
    fireEvent.click(await screen.findByRole('button', { name: /Make Deck/ }));
    cleanup();
    await act(async () =>
      answer({ item: { id: 'D', title: 'T' }, link: 'https://docs/document/D' }),
    );
    expect(toast.success).toHaveBeenCalledOnce();
    setup({ client: { newDocumentForSend: vi.fn(() => new Promise((_, r) => (fail = r))) } });
    fireEvent.click(tile('Slide Deck'));
    fireEvent.click(await screen.findByRole('button', { name: /Make Deck/ }));
    cleanup();
    await act(async () => fail(new Error('x')));
    expect(screen.queryByRole('alert')).toBeNull();
  });
});

describe('Add as a connected tab', () => {
  const connect = () => screen.getByRole('switch', { name: 'Add as a connected tab' });

  it('links the source and the new document before pointing its tab at it', async () => {
    const order: string[] = [];
    const { client } = setup({
      client: {
        linkTabs: vi.fn(async () => {
          order.push(`link ${tab.location.href || 'unopened'}`);
          return { source: 'made', target: 'made' };
        }),
      },
    });
    fireEvent.click(tile('Slide Deck'));
    await screen.findByRole('dialog', { name: 'Send to Slide Deck' });
    expect(connect().getAttribute('aria-checked')).toBe('true');
    expect(screen.getByRole('switch', { name: 'Both ways' }).getAttribute('aria-checked')).toBe(
      'true',
    );
    expect(
      screen.getByText('Retro and Retro Deck each get a tab that opens the other.'),
    ).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: /Make Deck/ }));
    await screen.findByRole('link', { name: 'Open Deck' });
    expect(client.linkedTabsSource).toHaveBeenCalledWith('S', expect.anything());
    expect(client.linkTabs).toHaveBeenCalledWith('S', 'D');
    expect(order).toEqual(['link unopened']);
    expect(tab.location.href).toContain('https://docs/document/D#send=');
    expect(track).toHaveBeenCalledWith('Tab', 'Added', 'ConnectedBoth');
  });

  it('links one way with Both ways off, and remembers it for the next deck', async () => {
    const { client } = setup();
    fireEvent.click(tile('Slide Deck'));
    fireEvent.click(await screen.findByRole('switch', { name: 'Both ways' }));
    await screen.findByText('Retro gets a tab that opens Retro Deck.');
    fireEvent.click(screen.getByRole('button', { name: /Make Deck/ }));
    await screen.findByRole('link', { name: 'Open Deck' });
    expect(client.linkTabs).toHaveBeenCalledWith('S', 'D', { oneWay: true });
    cleanup();
    setup();
    fireEvent.click(tile('Slide Deck'));
    expect(
      (await screen.findByRole('switch', { name: 'Both ways' })).getAttribute('aria-checked'),
    ).toBe('false');
    // Each destination keeps its own: an infographic still starts both ways.
    fireEvent.click(screen.getByRole('button', { name: 'Back' }));
    fireEvent.click(await screen.findByRole('button', { name: /^Infographic/ }));
    expect(
      (await screen.findByRole('switch', { name: 'Both ways' })).getAttribute('aria-checked'),
    ).toBe('true');
  });

  it('links nothing when off', async () => {
    const { client } = setup();
    fireEvent.click(tile('Infographic'));
    await screen.findByRole('dialog', { name: 'Send to Infographic' });
    fireEvent.click(connect());
    await waitFor(() => expect(connect().getAttribute('aria-checked')).toBe('false'));
    fireEvent.click(screen.getByRole('button', { name: /Make Infographic/ }));
    await screen.findByRole('link', { name: 'Open Infographic' });
    expect(client.linkTabs).not.toHaveBeenCalled();
  });

  it('starts off for a source the person may not change, saying only the new one gets a tab', async () => {
    const { client } = setup({
      client: { linkedTabsSource: vi.fn().mockResolvedValue({ source: 'cannot' }) },
    });
    fireEvent.click(tile('Slide Deck'));
    expect(
      await screen.findByText('Only Retro Deck gets a tab: you can’t change Retro’s tabs.'),
    ).toBeTruthy();
    expect(connect().getAttribute('aria-checked')).toBe('false');
    expect(screen.queryByRole('switch', { name: 'Both ways' })).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: /Make Deck/ }));
    await screen.findByRole('link', { name: 'Open Deck' });
    expect(client.linkTabs).not.toHaveBeenCalled();
  });

  it('says a failed link and still ends on the document', async () => {
    setup({ client: { linkTabs: vi.fn().mockRejectedValue(new Error('down')) } });
    fireEvent.click(tile('Slide Deck'));
    fireEvent.click(await screen.findByRole('button', { name: /Make Deck/ }));
    expect(await screen.findByRole('link', { name: 'Open Deck' })).toBeTruthy();
    expect(toast.warning).toHaveBeenCalledWith(
      'Sent. The two files could not be connected as tabs just now.',
    );
  });

  it('holds the switches still while the document is made', async () => {
    setup({ client: { newDocumentForSend: vi.fn(() => new Promise(() => {})) } });
    fireEvent.click(tile('Slide Deck'));
    fireEvent.click(await screen.findByRole('button', { name: /Make Deck/ }));
    await screen.findByText('Making the deck…');
    expect((connect() as HTMLButtonElement).matches(':disabled')).toBe(true);
  });

  it('puts the document in the Trash when Cancel lands while it links', async () => {
    let linked: (v: unknown) => void = () => {};
    const { client } = setup({
      client: { linkTabs: vi.fn(() => new Promise((r) => (linked = r))) },
    });
    fireEvent.click(tile('Slide Deck'));
    fireEvent.click(await screen.findByRole('button', { name: /Make Deck/ }));
    await waitFor(() => expect(client.linkTabs).toHaveBeenCalled());
    fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));
    await act(async () => linked({ source: 'made', target: 'made' }));
    expect(client.deleteItem).toHaveBeenCalledWith('D');
    expect(tab.location.href).toBe('');
    expect(toast.success).not.toHaveBeenCalled();
  });
});

describe('what drafting costs', () => {
  it('is the outline and a page a main point, within the bounds, in credits with Pro on', () => {
    expect(draftSteps('slides', 0)).toBe(7);
    expect(draftSteps('infographic', 1)).toBe(4);
    expect(draftSteps('slides', 5)).toBe(6);
    expect(draftSteps('slides', 40)).toBe(21);
    forcePro(true);
    expect(draftCost(4)).toBe('Uses about 4 AI credits.');
  });
});

describe('the host and the toolbar button', () => {
  it('opens the dialog when asked, closes it, and offers the button only while up', async () => {
    const { container, rerender } = render(
      <SendToButton ask={() => ({ elements: ELEMENTS })} className="btn" />,
    );
    expect(container.innerHTML).toBe('');
    rerender(
      <>
        <SendToHost
          app="livedesign"
          itemId="S"
          title="Retro"
          session={{ signedIn: true, offline: false }}
        />
        <SendToButton ask={() => ({ elements: ELEMENTS })} className="btn" size={16} />
      </>,
    );
    // The host subscribes in an effect: the button reads it on its next render.
    rerender(
      <>
        <SendToHost
          app="livedesign"
          itemId="S"
          title="Retro"
          session={{ signedIn: true, offline: false }}
        />
        <SendToButton ask={() => ({ elements: ELEMENTS })} className="btn" />
      </>,
    );
    fireEvent.click(screen.getByRole('button', { name: 'Send selected elements to another app' }));
    expect(await screen.findByRole('dialog', { name: 'Send To' })).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Close' }));
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    act(() => openSendTo({ elements: [] }));
    expect(screen.queryByRole('dialog')).toBeNull();
    const stop = onSendTo(() => {});
    stop();
  });
});

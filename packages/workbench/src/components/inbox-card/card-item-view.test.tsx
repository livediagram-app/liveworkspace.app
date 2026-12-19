// @vitest-environment jsdom

// A host's card view for the Inbox (inbox-reading.md "How the card gets here"): only a liveplanner card's row that is
// not Offline is framed, lazily, and the frame shows the card page with its ticket once one is given; every other row
// keeps the pane as it was (null). An app editor's view is an account's alone, never in a workspace frame.
import { render, screen, waitFor } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { appCardItemView } from './app-card-item-view';
import type { CardTicket, RequestCardTicket } from './card-ticket';
import { cardItemView, isFramedCard, type CardRowTarget } from './card-item-view';
import type { CardFrameEvents } from './useInboxCardFrame';

const ORIGIN = 'https://www.liveplanner.app';
const CARD_ROW: CardRowTarget = { app: 'liveplanner', itemId: 'p1', cardId: 'c1', local: false };
const on: CardFrameEvents = { onReady: vi.fn(), onGone: vi.fn(), onActed: vi.fn(), onKey: vi.fn() };

describe('isFramedCard', () => {
  it('takes a liveplanner card that is not Offline, with its card id', () => {
    expect(isFramedCard(CARD_ROW)).toBe(true);
    expect(isFramedCard({ ...CARD_ROW, app: 'livediagram' })).toBe(false);
    expect(isFramedCard({ ...CARD_ROW, local: true })).toBe(false);
    expect(isFramedCard({ ...CARD_ROW, cardId: null })).toBe(false);
    expect(isFramedCard({ ...CARD_ROW, cardId: '' })).toBe(false);
    expect(isFramedCard({ app: 'liveplanner', itemId: 'p1', local: false })).toBe(false);
  });
});

describe('cardItemView', () => {
  const view = (request: RequestCardTicket) =>
    cardItemView({ origin: () => ORIGIN, hostName: 'liveworkspace', request });

  it('answers null for a row it does not frame', () => {
    const request = vi.fn<RequestCardTicket>();
    expect(view(request)({ ...CARD_ROW, app: 'livedocuments' }, { kind: 'card' }, on)).toBeNull();
    expect(view(request)({ ...CARD_ROW, local: true }, { kind: 'card' }, on)).toBeNull();
    expect(request).not.toHaveBeenCalled();
  });

  it('frames the card page, sandboxed, once its ticket comes', async () => {
    const ticket: CardTicket = {
      ok: true,
      ticket: 't.1',
      path: '/embed/card?d=p1&card=c1',
      expiresAt: 1,
    };
    const request = vi.fn<RequestCardTicket>(async () => ticket);
    const { container } = render(<>{view(request)(CARD_ROW, { kind: 'card' }, on)}</>);
    const frame = await screen.findByTitle('The card, in liveplanner');
    expect(frame.getAttribute('src')).toBe(`${ORIGIN}/embed/card?d=p1&card=c1#ticket=t.1`);
    expect(frame.getAttribute('sandbox')).toContain('allow-scripts');
    expect(frame.getAttribute('referrerpolicy')).toBe('no-referrer');
    expect(container.querySelector('[data-inbox-card-frame="live"]')).not.toBeNull();
    expect(request).toHaveBeenCalledWith('p1', 'c1');
  });

  it('draws no frame while the ticket is out, nor when there is none', async () => {
    const request = vi.fn<RequestCardTicket>(async () => ({ ok: false, reason: 'deleted' }));
    const { container } = render(<>{view(request)(CARD_ROW, { kind: 'card' }, on)}</>);
    await waitFor(() =>
      expect(container.querySelector('[data-inbox-card-frame="gone"]')).not.toBeNull(),
    );
    expect(container.querySelector('iframe')).toBeNull();
    expect(on.onGone).toHaveBeenCalledWith('deleted');
  });
});

describe('appCardItemView', () => {
  it('gives none to a guest, to no one, or inside a workspace frame', () => {
    expect(appCardItemView(null, 'livediagram', '/d/1')).toBeUndefined();
    expect(appCardItemView('guest_1', 'livediagram', '/d/1')).toBeUndefined();
    expect(appCardItemView('user_1', 'livediagram', '/embed/workbench')).toBeUndefined();
  });

  it('gives an account one view, asking its ticket at the app’s own address', async () => {
    const first = appCardItemView('user_1', 'livediagram', '/d/1');
    expect(first).toBeTypeOf('function');
    expect(appCardItemView('user_2', 'livedocuments')).toBe(first);
    expect(first!({ ...CARD_ROW, app: 'livediagram' }, { kind: 'card' }, on)).toBeNull();
    // Unconfigured bindings have no bearer: no request goes out, and the card couldn't load (Try Again).
    const fetchSpy = vi.spyOn(globalThis, 'fetch');
    const { container } = render(<>{first!(CARD_ROW, { kind: 'card' }, on)}</>);
    await waitFor(() =>
      expect(container.querySelector('[data-inbox-card-frame="gone"]')).not.toBeNull(),
    );
    expect(on.onGone).toHaveBeenCalledWith('failed');
    expect(fetchSpy).not.toHaveBeenCalled();
    fetchSpy.mockRestore();
  });
});

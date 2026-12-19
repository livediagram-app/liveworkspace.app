// @vitest-environment jsdom

// The Inbox's card frame (inbox-reading.md "How the card gets here"): a card ticket per plan, the card page answered as
// its workbench, the card and focus posted in place, what the page says of the card on show handed to the Inbox, and
// nothing heard from another origin or another window.
import { act, renderHook, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { CardTicket } from './card-ticket';
import {
  INBOX_CARD_REPLY_EVENT,
  useInboxCardFrame,
  type CardFocus,
  type CardFrameEvents,
} from './useInboxCardFrame';

const ORIGIN = 'https://www.liveplanner.app';
const OK: CardTicket = { ok: true, ticket: 't.1', path: '/embed/card?d=p1&card=c1', expiresAt: 1 };
const CARD: CardFocus = { kind: 'card' };

let frame: HTMLIFrameElement;
let posted: { message: Record<string, unknown>; origin: string }[];

beforeEach(() => {
  frame = document.createElement('iframe');
  document.body.appendChild(frame);
  posted = [];
  vi.spyOn(frame.contentWindow!, 'postMessage').mockImplementation(
    ((message: Record<string, unknown>, origin: string) =>
      void posted.push({ message, origin })) as typeof window.postMessage,
  );
});

afterEach(() => {
  frame.remove();
  vi.restoreAllMocks();
});

const events = (): CardFrameEvents => ({
  onReady: vi.fn(),
  onGone: vi.fn(),
  onActed: vi.fn(),
  onKey: vi.fn(),
});

type Props = { planId: string; cardId: string; focus: CardFocus };

function setup(on: CardFrameEvents, request = vi.fn(async () => OK)) {
  const frameRef = { current: frame };
  const view = renderHook(
    ({ planId, cardId, focus }: Props) =>
      useInboxCardFrame({
        planId,
        cardId,
        focus,
        on,
        origin: ORIGIN,
        hostName: 'liveworkspace',
        request,
        frameRef,
      }),
    { initialProps: { planId: 'p1', cardId: 'c1', focus: CARD } },
  );
  return { ...view, request };
}

const say = (data: unknown, opts: { origin?: string; source?: MessageEventSource | null } = {}) =>
  act(() => {
    window.dispatchEvent(
      new MessageEvent('message', {
        data,
        origin: opts.origin ?? ORIGIN,
        source: opts.source === undefined ? frame.contentWindow : opts.source,
      }),
    );
  });

const types = () => posted.map((p) => p.message.type);

describe('the Inbox card frame', () => {
  it('frames the card page with a card ticket for the plan and its card', async () => {
    const { result, request } = setup(events());
    expect(result.current.state).toBe('loading');
    await waitFor(() => expect(result.current.state).toBe('live'));
    expect(result.current).toEqual({
      state: 'live',
      src: `${ORIGIN}/embed/card?d=p1&card=c1#ticket=t.1`,
    });
    expect(request).toHaveBeenCalledWith('p1', 'c1');
  });

  it('answers hello with the ack, the theme and the focus, posted to liveplanner alone', async () => {
    const { result } = setup(events());
    await waitFor(() => expect(result.current.state).toBe('live'));
    say({ type: 'liveplanner:hello', v: 1 });
    expect(types()).toEqual([
      'liveplanner:hello-ack',
      'liveplanner:theme',
      'liveplanner:inbox-focus',
    ]);
    expect(posted.every((p) => p.origin === ORIGIN)).toBe(true);
    expect(posted[2]!.message).toEqual({
      type: 'liveplanner:inbox-focus',
      v: 1,
      cardId: 'c1',
      focus: CARD,
    });
  });

  it('ignores a message from another origin, or another window', async () => {
    const on = events();
    const { result } = setup(on);
    await waitFor(() => expect(result.current.state).toBe('live'));
    say({ type: 'liveplanner:hello', v: 1 }, { origin: 'https://evil.example' });
    say({ type: 'liveplanner:card-ready', v: 1, cardId: 'c1', role: 'edit' }, { source: window });
    say({ type: 'liveplanner:card-keys', v: 1, key: 'e' }, { origin: 'https://evil.example' });
    expect(posted).toEqual([]);
    expect(on.onReady).not.toHaveBeenCalled();
    expect(on.onKey).not.toHaveBeenCalled();
  });

  it('posts the focus again, in place, when the row moves to another card of the plan', async () => {
    const { result, rerender, request } = setup(events());
    await waitFor(() => expect(result.current.state).toBe('live'));
    say({ type: 'liveplanner:hello', v: 1 });
    posted = [];
    const thread: CardFocus = { kind: 'thread', threadId: 'th1' };
    rerender({ planId: 'p1', cardId: 'c2', focus: thread });
    expect(posted).toEqual([
      {
        message: { type: 'liveplanner:inbox-focus', v: 1, cardId: 'c2', focus: thread },
        origin: ORIGIN,
      },
    ]);
    // The same plan: no new ticket.
    expect(request).toHaveBeenCalledTimes(1);
    // The same card and focus again: nothing more.
    rerender({ planId: 'p1', cardId: 'c2', focus: { kind: 'thread', threadId: 'th1' } });
    expect(posted).toHaveLength(1);
  });

  it('routes ready, gone, acted and keys for the card on show', async () => {
    const on = events();
    const { result } = setup(on);
    await waitFor(() => expect(result.current.state).toBe('live'));
    say({ type: 'liveplanner:card-ready', v: 1, cardId: 'c1', role: 'view' });
    say({ type: 'liveplanner:card-acted', v: 1, cardId: 'c1', verb: 'reply' });
    say({ type: 'liveplanner:card-gone', v: 1, cardId: 'c1', reason: 'deleted' });
    say({ type: 'liveplanner:card-keys', v: 1, key: 'j' });
    // Of a card no longer on show, or malformed: not the Inbox's.
    say({ type: 'liveplanner:card-ready', v: 1, cardId: 'old', role: 'edit' });
    say({ type: 'liveplanner:card-keys', v: 1, key: 'x' });
    expect(on.onReady).toHaveBeenCalledTimes(1);
    expect(on.onReady).toHaveBeenCalledWith('view');
    expect(on.onActed).toHaveBeenCalledWith('reply');
    expect(on.onGone).toHaveBeenCalledWith('deleted');
    expect(on.onKey).toHaveBeenCalledTimes(1);
    expect(on.onKey).toHaveBeenCalledWith('j');
  });

  it('renews with a fresh ticket, and takes an ending as its reason', async () => {
    const on = events();
    const request = vi.fn(async () => OK);
    const { result } = setup(on, request);
    await waitFor(() => expect(result.current.state).toBe('live'));
    say({ type: 'liveplanner:renew', v: 1 });
    await waitFor(() => expect(types()).toContain('liveplanner:ticket'));
    expect(posted.find((p) => p.message.type === 'liveplanner:ticket')!.message.ticket).toBe('t.1');
    say({ type: 'liveplanner:ended', v: 1, reason: 'revoked' });
    expect(result.current).toEqual({ state: 'gone', reason: 'no-access' });
    expect(on.onGone).toHaveBeenCalledWith('no-access');
  });

  it('loses the card when a renewal is refused', async () => {
    const on = events();
    const request = vi
      .fn<() => Promise<CardTicket>>()
      .mockResolvedValueOnce(OK)
      .mockResolvedValueOnce({ ok: false, reason: 'no-access' });
    const { result } = setup(on, request);
    await waitFor(() => expect(result.current.state).toBe('live'));
    say({ type: 'liveplanner:renew', v: 1 });
    await waitFor(() => expect(result.current).toEqual({ state: 'gone', reason: 'no-access' }));
    expect(on.onGone).toHaveBeenCalledWith('no-access');
    expect(types()).not.toContain('liveplanner:ticket');
  });

  it('tells the page a theme change in place, asking no new ticket', async () => {
    const { result, request } = setup(events());
    await waitFor(() => expect(result.current.state).toBe('live'));
    say({ type: 'liveplanner:hello', v: 1 });
    posted.length = 0;
    document.documentElement.classList.add('dark');
    await waitFor(() =>
      expect(posted).toContainEqual({
        message: { type: 'liveplanner:theme', v: 1, colourScheme: 'dark' },
        origin: ORIGIN,
      }),
    );
    document.documentElement.classList.remove('dark');
    await waitFor(() =>
      expect(posted.filter((p) => p.message.type === 'liveplanner:theme')).toHaveLength(2),
    );
    expect(request).toHaveBeenCalledTimes(1);
    expect(result.current.state).toBe('live');
  });

  it('says a renewal that could not be had is a failure to load, not lost access', async () => {
    const on = events();
    const request = vi
      .fn<() => Promise<CardTicket>>()
      .mockResolvedValueOnce(OK)
      .mockResolvedValueOnce({ ok: false, reason: 'failed' });
    const { result } = setup(on, request);
    await waitFor(() => expect(result.current.state).toBe('live'));
    say({ type: 'liveplanner:renew', v: 1 });
    await waitFor(() => expect(result.current).toEqual({ state: 'gone', reason: 'failed' }));
    expect(on.onGone).toHaveBeenCalledWith('failed');
  });

  it('asks the page to put the caret in its reply box when R is pressed in the list', async () => {
    const { result } = setup(events());
    await waitFor(() => expect(result.current.state).toBe('live'));
    posted.length = 0;
    frame.dispatchEvent(new Event(INBOX_CARD_REPLY_EVENT));
    expect(posted).toEqual([
      { message: { type: 'liveplanner:inbox-reply', v: 1 }, origin: ORIGIN },
    ]);
  });

  it('says why when there is no ticket', async () => {
    const on = events();
    const { result } = setup(
      on,
      vi.fn(async (): Promise<CardTicket> => ({ ok: false, reason: 'deleted' })),
    );
    await waitFor(() => expect(result.current).toEqual({ state: 'gone', reason: 'deleted' }));
    expect(on.onGone).toHaveBeenCalledWith('deleted');
  });
});

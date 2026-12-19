'use client';

// The Inbox's frame of liveplanner's card page (liveworkspace/docs/specs/004-index/inbox-reading.md "How the card gets
// here"; liveplanner/docs/specs/013-workspace/workbench-embeds.md "The card page"). One frame per plan: a card ticket
// for the plan and its first card frames `/embed/card`, and while the rows shown stay on that plan each new card or
// focus is posted to it (`liveplanner:inbox-focus`) rather than loaded again. The page is answered as its workbench:
// `hello` with `hello-ack` and the theme, `renew` with a fresh ticket (asked again, so a reader who lost access loses
// the card), `ended` taken as its reason. What it says of the card (`card-ready`, `card-gone`, `card-acted`, and the
// Inbox's keys pressed in it, `card-keys`) is handed to the Inbox, for the card on show alone.
//
// Every message is heard only from the frame's own window at liveplanner's origin, and posted only to that origin.

import { useEffect, useLayoutEffect, useRef, useState, type RefObject } from 'react';
import type { CardTicket, RequestCardTicket } from './card-ticket';

/** Where on the card to look: the same union as liveplanner's `liveplanner:inbox-focus` (and the Explorer's
 *  `InboxFocus`). */
export type CardFocus =
  | { kind: 'card' }
  | { kind: 'thread'; threadId: string }
  | { kind: 'field'; field: string }
  | { kind: 'due' }
  | { kind: 'status'; from: string | null; to: string; by: string | null; at: number };

export type CardRole = 'view' | 'participate' | 'edit';
export type CardGone = 'deleted' | 'no-access' | 'failed';
export type CardVerb = 'reply' | 'resolve' | 'edit';
export type CardKey = 'j' | 'k' | 'e' | 'h' | 'u' | 'Enter' | 'Escape';

/** What the frame tells the Inbox (the Explorer's `InboxItemViewEvents`). */
export type CardFrameEvents = {
  onReady: (role: CardRole) => void;
  onGone: (reason: CardGone) => void;
  onActed: (verb: CardVerb) => void;
  onKey: (key: CardKey) => void;
};

const PREFIX = 'liveplanner:';
/** The event the Explorer's card reader fires on the frame for R pressed in the Inbox's list (its `InboxCardReader`
 *  names the same string; this package never imports the Explorer). */
export const INBOX_CARD_REPLY_EVENT = 'inbox-card:reply';
const ROLES: readonly string[] = ['view', 'participate', 'edit'];
const GONE: readonly string[] = ['deleted', 'no-access'];
const VERBS: readonly string[] = ['reply', 'resolve', 'edit'];
const KEYS: readonly string[] = ['j', 'k', 'e', 'h', 'u', 'Enter', 'Escape'];
// The page's `ended` reasons, as the Inbox says them.
const ENDED: Record<string, CardGone> = {
  trashed: 'deleted',
  revoked: 'no-access',
  refused: 'no-access',
  expired: 'failed',
};

const appearanceNow = (): 'light' | 'dark' =>
  typeof document !== 'undefined' && document.documentElement.classList.contains('dark')
    ? 'dark'
    : 'light';

const goneOf = (ticket: Extract<CardTicket, { ok: false }>): CardGone => ticket.reason;

export type InboxCardFrameState =
  { state: 'loading' } | { state: 'live'; src: string } | { state: 'gone'; reason: CardGone };

export function useInboxCardFrame({
  planId,
  cardId,
  focus,
  on,
  origin,
  hostName,
  request,
  frameRef,
}: {
  planId: string;
  cardId: string;
  focus: CardFocus;
  on: CardFrameEvents;
  // liveplanner's origin, where the card page is and the only one heard and posted to.
  origin: string;
  // This page's name, as the card page shows its workbench's.
  hostName: string;
  request: RequestCardTicket;
  frameRef: RefObject<HTMLIFrameElement | null>;
}): InboxCardFrameState {
  // The latest of each, for listeners that outlive a render.
  const latest = useRef({ cardId, focus, on, request });
  useLayoutEffect(() => {
    latest.current = { cardId, focus, on, request };
  });
  const [held, setHeld] = useState<{ planId: string; frame: InboxCardFrameState } | null>(null);
  const frame: InboxCardFrameState = held?.planId === planId ? held.frame : { state: 'loading' };
  // Whether the page has said hello (it then hears focuses), for this plan's frame.
  const [helloed, setHelloed] = useState<string | null>(null);

  // A ticket for the plan, asked once per plan: the frame's first card is the one on show then.
  useEffect(() => {
    let live = true;
    void latest.current.request(planId, latest.current.cardId).then((ticket) => {
      if (!live) return;
      if (!ticket.ok) {
        const reason = goneOf(ticket);
        setHeld({ planId, frame: { state: 'gone', reason } });
        latest.current.on.onGone(reason);
        return;
      }
      setHeld({
        planId,
        frame: { state: 'live', src: `${origin}${ticket.path}#ticket=${ticket.ticket}` },
      });
    });
    return () => {
      live = false;
    };
  }, [planId, origin]);

  const framed = frame.state === 'live';
  const lastPosted = useRef<string | null>(null);
  // The page's messages, from its own window at liveplanner's origin only, heard from the commit that frames it.
  useLayoutEffect(() => {
    if (!framed) return;
    const post = (message: Record<string, unknown>) =>
      frameRef.current?.contentWindow?.postMessage(message, origin);
    const postFocus = () => {
      const { cardId: card, focus: where } = latest.current;
      lastPosted.current = `${card}|${JSON.stringify(where)}`;
      post({ type: `${PREFIX}inbox-focus`, v: 1, cardId: card, focus: where });
    };
    const onMessage = (event: MessageEvent) => {
      const win = frameRef.current?.contentWindow;
      if (!win || event.source !== win || event.origin !== origin) return;
      const data = event.data as Record<string, unknown> | null;
      if (!data || typeof data !== 'object' || typeof data.type !== 'string') return;
      if (!data.type.startsWith(PREFIX)) return;
      const type = data.type.slice(PREFIX.length);
      const { on: events, cardId: shown } = latest.current;
      // What the page says of a card is the Inbox's only while that card is on show.
      const ofShown = data.cardId === shown;
      switch (type) {
        case 'hello':
          post({ type: `${PREFIX}hello-ack`, v: 1, name: hostName });
          post({ type: `${PREFIX}theme`, v: 1, colourScheme: appearanceNow() });
          postFocus();
          setHelloed(planId);
          return;
        case 'renew':
          void latest.current.request(planId, latest.current.cardId).then((ticket) => {
            if (ticket.ok) post({ type: `${PREFIX}ticket`, v: 1, ticket: ticket.ticket });
            else {
              const reason = goneOf(ticket);
              setHeld({ planId, frame: { state: 'gone', reason } });
              latest.current.on.onGone(reason);
            }
          });
          return;
        case 'ended': {
          const reason = ENDED[typeof data.reason === 'string' ? data.reason : ''] ?? 'failed';
          setHeld({ planId, frame: { state: 'gone', reason } });
          events.onGone(reason);
          return;
        }
        case 'card-ready':
          if (ofShown && typeof data.role === 'string' && ROLES.includes(data.role))
            events.onReady(data.role as CardRole);
          return;
        case 'card-gone':
          if (ofShown && typeof data.reason === 'string' && GONE.includes(data.reason))
            events.onGone(data.reason as CardGone);
          return;
        case 'card-acted':
          if (ofShown && typeof data.verb === 'string' && VERBS.includes(data.verb))
            events.onActed(data.verb as CardVerb);
          return;
        case 'card-keys':
          if (typeof data.key === 'string' && KEYS.includes(data.key))
            events.onKey(data.key as CardKey);
          return;
      }
    };
    window.addEventListener('message', onMessage);
    return () => window.removeEventListener('message', onMessage);
  }, [framed, planId, origin, hostName, frameRef]);

  // The Inbox's theme as it changes (light, dark), told to the page in place: never a new frame or a new ticket.
  useEffect(() => {
    if (helloed !== planId || typeof MutationObserver === 'undefined') return;
    let told = appearanceNow();
    const observer = new MutationObserver(() => {
      const now = appearanceNow();
      if (now === told) return;
      told = now;
      frameRef.current?.contentWindow?.postMessage(
        { type: `${PREFIX}theme`, v: 1, colourScheme: now },
        origin,
      );
    });
    observer.observe(document.documentElement, { attributes: true, attributeFilter: ['class'] });
    return () => observer.disconnect();
  }, [helloed, planId, origin, frameRef]);

  // R in the Inbox's list (INBOX_CARD_REPLY_EVENT on the frame, from the Explorer's reader): the page puts the caret
  // in the card's reply box (`liveplanner:inbox-reply`).
  useEffect(() => {
    const el = frameRef.current;
    if (!framed || !el) return;
    const onReply = () =>
      el.contentWindow?.postMessage({ type: `${PREFIX}inbox-reply`, v: 1 }, origin);
    el.addEventListener(INBOX_CARD_REPLY_EVENT, onReply);
    return () => el.removeEventListener(INBOX_CARD_REPLY_EVENT, onReply);
  }, [framed, origin, frameRef]);

  // A new card or focus on the same plan: told to the page in place, once it has said hello.
  const focusKey = `${cardId}|${JSON.stringify(focus)}`;
  useEffect(() => {
    if (helloed !== planId || lastPosted.current === focusKey) return;
    lastPosted.current = focusKey;
    // The card and focus as of this render (`latest`, set in the layout effect before this one).
    const { cardId: card, focus: where } = latest.current;
    frameRef.current?.contentWindow?.postMessage(
      { type: `${PREFIX}inbox-focus`, v: 1, cardId: card, focus: where },
      origin,
    );
  }, [focusKey, helloed, planId, origin, frameRef]);

  return frame;
}

// A Plan card's row as the item's own view opens it (liveworkspace/docs/specs/004-index/inbox-reading.md "Where it
// opens, and what it marks"): which rows have a card to draw (`itemTarget`), where on the card to look
// (`inboxFocusOf`), worked out from the row alone with no request, and when a Snooze ends (`snoozeUntil`). Pure.

import { actionDueWords } from '@liveworkspace/index-client/action-due';
import type { InboxFocus, InboxTarget } from '../../types';
import { entryTarget } from './inbox-entry-place';
import type { InboxEntry } from './sections';

const CARD: InboxFocus = { kind: 'card' };

/** The card a row is about: a card's own id (a card assigned, one of a card's threads, a card's status move), or null
 *  for a row with no card of its own (a thread from before card threads names the card by nothing but its element). */
export function rowCardId(e: InboxEntry): string | null {
  switch (e.kind) {
    case 'Card':
      return e.row.card?.id ?? e.row.elementId;
    case 'CardThread':
      return e.row.card?.id ?? null;
    case 'CardNotice':
      return e.row.card.id;
    default:
      return null;
  }
}

/** The row as the host's `itemView` finds it: a liveplanner card's row (never an Offline one, which no page but its
 *  editor can open), with the card's id; null for every other row, which keeps the pane as it was. */
export function itemTarget(e: InboxEntry): InboxTarget | null {
  if (e.row.app !== 'liveplanner') return null;
  const cardId = rowCardId(e);
  if (!cardId) return null;
  if (e.kind === 'CardNotice') {
    const r = e.row;
    return {
      kind: 'Card',
      app: r.app,
      itemId: r.itemId,
      tabId: r.card.board?.tabId ?? '',
      elementId: cardId,
      actionId: null,
      local: false,
      cardId,
    };
  }
  const target = entryTarget(e);
  if (!target || target.local) return null;
  return { ...target, cardId };
}

/** Where the card opens for a row (inbox-reading.md "Where it opens"): one of its threads; a status move; a card
 *  coming due or past due, its Due; a card assigned, the person field that names the reader (its action id is the
 *  card's for the Assignee, `<card>~<field>` for another person field); else the card. `now` reads the due day in
 *  the reader's zone. */
export function inboxFocusOf(e: InboxEntry, now: number): InboxFocus {
  switch (e.kind) {
    case 'CardThread':
      return e.row.card?.id ? { kind: 'thread', threadId: e.row.elementId } : CARD;
    case 'CardNotice': {
      const r = e.row;
      return {
        kind: 'status',
        from: r.from || null,
        to: r.to,
        by: r.by.name?.trim() || null,
        at: r.at,
      };
    }
    case 'Card': {
      const r = e.row;
      const tone = actionDueWords(r.card?.due, now)?.tone;
      if (tone === 'past' || tone === 'soon') return { kind: 'due' };
      const cardId = rowCardId(e);
      if (cardId && r.actionId === cardId) return { kind: 'field', field: 'assignee' };
      const prefix = `${cardId}~`;
      if (cardId && r.actionId.startsWith(prefix) && r.actionId.length > prefix.length)
        return { kind: 'field', field: r.actionId.slice(prefix.length) };
      return CARD;
    }
    default:
      return CARD;
  }
}

/** Two focuses alike: the frame is told again only when the focus moves. */
export function sameFocus(a: InboxFocus, b: InboxFocus): boolean {
  return JSON.stringify(a) === JSON.stringify(b);
}

/** When a Snooze from `now` ends (inbox-reading.md "Acting in place"): 9:00 tomorrow, the reader's time. */
export function snoozeUntil(now: number): number {
  const d = new Date(now);
  d.setDate(d.getDate() + 1);
  d.setHours(9, 0, 0, 0);
  return d.getTime();
}

// Where an Inbox row leads (one-explorer-contracts.md "Inbox"): the place it opens in its app, the target the host's
// verbs find it by, and the verbs the reading pane offers for it. The one rule for a row's place: the dashboards' rows
// (space-dash/, home/MyCardsWidget) take theirs from it too. Re-exported from InboxReader.
import { cardNumber, type InboxAction, type InboxThread } from '@liveworkspace/index-client';
import type { InboxTarget, InboxVerb, ItemPlace } from '../../types';
import type { InboxEntry } from './sections';

// A row with its kind, all its place is worked out from: an entry, or an Inbox row a dashboard lists.
type KindAndRow<E> = E extends InboxEntry ? Pick<E, 'kind' | 'row'> : never;

/** An action's kind: a card assigned to someone, or an element's action. */
export const actionKind = (r: Pick<InboxAction, 'card'>) => (r.card ? 'Card' : 'Action');

/** A thread's kind: one of a card's, or an element's. */
export const threadKind = (r: Pick<InboxThread, 'card'>) => (r.card ? 'CardThread' : 'Thread');

/** A card as a line of text names it: "WI-12 Fix login", its title alone with no number. */
export const cardName = (card: NonNullable<InboxThread['card']>): string =>
  [cardNumber(card), card.title].filter(Boolean).join(' ');

/** Where a row opens in its app: an action's popover, a thread's comments, a card on the board that shows it (or by
 *  itself), a form's responses on their board (else the form). */
export function entryPlace(e: KindAndRow<InboxEntry>): ItemPlace {
  switch (e.kind) {
    case 'Card':
    case 'CardThread': {
      const card = e.row.card!;
      // A card's own thread row names the card by `card.id` and the thread by its element (one-explorer-contracts.md
      // "What an item pushes"); a row from before threads named the card by its element.
      const thread = e.kind === 'CardThread' && card.id ? e.row.elementId : null;
      return {
        tabId: card.board?.tabId ?? null,
        elementId: card.board?.elementId ?? null,
        cardId: card.id ?? e.row.elementId,
        ...(thread ? { threadId: thread } : {}),
      };
    }
    case 'CardNotice': {
      const card = e.row.card;
      return {
        tabId: card.board?.tabId ?? null,
        elementId: card.board?.elementId ?? null,
        cardId: card.id,
      };
    }
    case 'Action':
      return { tabId: e.row.tabId, elementId: e.row.elementId, open: 'action' };
    case 'Thread':
      return { tabId: e.row.tabId, elementId: e.row.elementId, open: 'comments' };
    case 'FormResponses':
      return { tabId: e.row.boardTabId ?? e.row.tabId };
    case 'AccessRequest':
      // The item itself, where its Share dialog is.
      return {};
    case 'Course':
    case 'SignOff':
      // The item itself; the pane adds the course's own query (`withQuery`).
      return {};
    case 'CallInvite':
    case 'AutomationNotice':
      // The item itself, whose "3 in Call" pill joins the call.
      return {};
    case 'Update':
      // The page; a deleted one is in the Trash, so the item itself.
      return e.row.kinds.includes('deleted') ? {} : { tabId: e.row.tabId };
    case 'Suggestion':
      // The page, with the suggestion's popover open.
      return { tabId: e.row.tabId, suggestionId: e.row.suggestionId };
  }
}

/** The row as the host's verbs find it; null for a form, an update and a card's status move, which have none, and an
 *  access request, whose verbs are the index's own (./AccessRequestPane). */
export function entryTarget(e: InboxEntry): InboxTarget | null {
  if (
    e.kind === 'CardNotice' ||
    e.kind === 'FormResponses' ||
    e.kind === 'AccessRequest' ||
    e.kind === 'Update' ||
    e.kind === 'CallInvite' ||
    e.kind === 'AutomationNotice' ||
    e.kind === 'Course' ||
    e.kind === 'SignOff'
  )
    return null;
  if (e.kind === 'Suggestion') {
    const r = e.row;
    return {
      kind: 'Suggestion',
      app: r.app,
      itemId: r.itemId,
      tabId: r.tabId,
      elementId: r.suggestionId,
      actionId: null,
      local: false,
    };
  }
  const r = e.row;
  return {
    kind: e.kind,
    app: r.app,
    itemId: r.itemId,
    tabId: r.tabId,
    elementId: r.elementId,
    actionId: e.kind === 'Action' || e.kind === 'Card' ? e.row.actionId : null,
    local: r.local === true,
    ...(e.kind === 'CardThread' && r.card?.id ? { cardId: r.card.id } : {}),
  };
}

/** The verbs the pane offers for a row on this page: the host's say, kept to the ones that make sense for the
 *  row's kind (a thread replies and resolves, an action or a card is marked done, a suggested edit is accepted or
 *  dismissed). */
export function offeredVerbs(
  e: InboxEntry,
  offers: ((t: InboxTarget) => readonly InboxVerb[]) | undefined,
): InboxVerb[] {
  const target = entryTarget(e);
  if (!target || !offers) return [];
  const said = offers(target);
  const fits: readonly InboxVerb[] =
    e.kind === 'Thread' || e.kind === 'CardThread'
      ? ['reply', 'resolve']
      : e.kind === 'Suggestion'
        ? ['accept', 'dismiss']
        : ['done'];
  return fits.filter((v) => said.includes(v));
}

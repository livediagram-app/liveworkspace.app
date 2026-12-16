// An Inbox row's place as the editors' deep link reads it (liveplanner's lib/collab-deep-link.ts): `#t=<tab>&el=<element>`,
// `&open=action|comments` for the popover to open there, and `&item=<card>` for a card to open (alone, `#item=<card>`,
// for a card no board shows), with `&thread=<thread>` for one of its comment threads, and `&suggestion=<id>` beside the
// tab for a suggested edit's popover (liveknowledge). Hosts append it to an item's address in their `itemHref`.

import type { ItemPlace } from './types';

export function placeHash(at?: ItemPlace): string {
  const hash = new URLSearchParams();
  if (at?.tabId) hash.set('t', at.tabId);
  if (at?.tabId && at.elementId) hash.set('el', at.elementId);
  if (at?.tabId && at.elementId && at.open) hash.set('open', at.open);
  if (at?.tabId && at.suggestionId) hash.set('suggestion', at.suggestionId);
  if (at?.cardId) hash.set('item', at.cardId);
  if (at?.cardId && at.threadId) hash.set('thread', at.threadId);
  const text = hash.toString();
  return text ? `#${text}` : '';
}

/** An item's address with a query of its own added before any hash: a course's row opens the knowledgebase at the
 *  course (`?view=courses&course=<id>`, liveknowledge's courses.md "Where it shows"), whatever the host's `itemHref`
 *  put there (a share link's `?s=`). */
export function withQuery(href: string, params: Readonly<Record<string, string>>): string {
  const query = new URLSearchParams(params).toString();
  if (!query) return href;
  const hashAt = href.indexOf('#');
  const base = hashAt < 0 ? href : href.slice(0, hashAt);
  const hash = hashAt < 0 ? '' : href.slice(hashAt);
  return `${base}${base.includes('?') ? '&' : '?'}${query}${hash}`;
}

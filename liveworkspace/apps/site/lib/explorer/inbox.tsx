'use client';

// The Inbox's extras (@liveworkspace/explorer `InboxHost`): a Plan card's type glyph, from the Plan glyph set
// liveplanner's own Inbox draws, and the help article on actions, on the app's site. The rows of an app's items kept
// only in this browser live in the app's own storage, which liveworkspace.app can't read: they stay in the editor's
// Inbox.

import type { InboxActions, InboxHost, InboxItemView } from '@liveworkspace/explorer';
import { createInboxActions } from '@liveworkspace/explorer/inbox-actions';
import { isAppName, siteOfApp } from '@liveworkspace/sites';
import { appOrigin } from './page-app';
import { cardItemView } from '@liveworkspace/workbench/components/inbox-card/card-item-view';
import { requestCardTicket } from '@liveworkspace/workbench/components/inbox-card/card-ticket';
import { workspaceToken } from './token';
import { lazyPanel } from '@liveworkspace/ui/lazy-panel';

// A Plan card type's glyph (card-glyph.tsx), from its own chunk: the glyph set is 13 KB the Explorer's first load never
// needs, since only an Inbox row draws one and the Inbox is itself a chunk. A 16px blank holds the place while it lands.
const CardGlyph = lazyPanel('card-glyph', () => import('./card-glyph').then((m) => m.CardGlyph), {
  fallback: () => <span aria-hidden className="inline-block size-4 shrink-0" />,
});

export const inboxHost: InboxHost = {
  cardGlyph: (type) => <CardGlyph type={type} />,
  actionsHelpHref: `${siteOfApp('liveplanner').url}/help/plan/cards/`,
};

/** A Plan card's row drawn whole in the reading pane (inbox-reading.md "How the card gets here"): liveplanner's card
 *  page framed with a card ticket, asked with this page's token, of accounts on this origin. */
export const cardInboxView: InboxItemView = cardItemView({
  origin: () => appOrigin('liveplanner'),
  hostName: 'liveworkspace',
  request: (planId, cardId) =>
    requestCardTicket({
      url: '/api/account/workbench/embed-tickets',
      bearer: workspaceToken,
      planId,
      cardId,
    }),
});

/** The Inbox for this reader: `base`, with an account's Plan card rows drawn whole (`cardInboxView`); a guest, who
 *  has no account to ask a card ticket with, keeps the picture. */
export function inboxHostFor(base: InboxHost, viewerId: string | null): InboxHost {
  const account = Boolean(viewerId && !viewerId.startsWith('guest_'));
  return account ? { ...base, itemView: cardInboxView } : base;
}

/** The reading pane's verbs (@liveworkspace/explorer/inbox-actions): Reply and Resolve on a thread, through the
 *  app's own comment routes, every app's, as the workspace token's audience is every app's api. Mark Done on a
 *  livediagram action goes through its action route; nothing here reaches Offline's items. */
export function inboxActions(doFetch: typeof fetch = fetch): InboxActions {
  return createInboxActions({
    api: (app) => {
      if (!isAppName(app)) return null;
      return async (path, init) => {
        const token = await workspaceToken();
        const headers = new Headers();
        if (token) headers.set('Authorization', `Bearer ${token}`);
        if (init.body !== undefined) headers.set('Content-Type', 'application/json');
        return doFetch(`${appOrigin(app)}/api${path}`, {
          method: init.method,
          headers,
          body: init.body === undefined ? undefined : JSON.stringify(init.body),
          credentials: 'omit',
          signal: init.signal,
        });
      };
    },
  });
}

// An app editor's `InboxHost.itemView` (liveworkspace/docs/specs/004-index/inbox-reading.md "How the card gets here"):
// in its Explorer panel, a Plan card's row is liveplanner's card page framed, with a card ticket asked at the app's
// own address (`/api/workbench/embed-tickets`, which its router forwards to accounts) with the person's bearer, as its
// live embeds ask. None for a guest (no account to ask with) and none inside a workspace frame (`/embed/…`, itself a
// frame of liveworkspace.app's workbench), where the pane keeps its picture.

import { workbench } from '../../bindings';
import { LIVE_EMBED_TICKET_PATH } from '../live-embed/live-embed-ticket';
import { liveEmbedOrigin } from '../live-embed/live-embed-target';
import { requestCardTicket } from './card-ticket';
import { cardItemView } from './card-item-view';

type ItemView = ReturnType<typeof cardItemView>;

let made: ItemView | null = null;

/** The card view for `ownerId` on this page, or undefined where it gives none. */
export function appCardItemView(
  ownerId: string | null,
  hostName: string,
  path: string = typeof window === 'undefined' ? '' : window.location.pathname,
): ItemView | undefined {
  if (!ownerId || ownerId.startsWith('guest_')) return undefined;
  if (path.startsWith('/embed/')) return undefined;
  return (made ??= cardItemView({
    origin: () => liveEmbedOrigin('liveplanner', window.location.host),
    hostName,
    request: (planId, cardId) =>
      requestCardTicket({
        url: LIVE_EMBED_TICKET_PATH,
        bearer: () => workbench.api.currentBearer(),
        planId,
        cardId,
      }),
  }));
}

'use client';

// A host's `InboxHost.itemView` for Plan card rows (liveworkspace/docs/specs/004-index/inbox-reading.md "How the card
// gets here"): the card page framed (./InboxCardFrame), loaded only when a card's row is shown, so the Inbox's first
// paint carries none of it. Every other row (another app's, an Offline plan's, a row with no card id) answers null and
// keeps the pane as it was. Typed structurally, so this package never imports the Explorer.

import { lazy, Suspense, type ReactNode } from 'react';
import type { RequestCardTicket } from './card-ticket';
import type { CardFocus, CardFrameEvents } from './useInboxCardFrame';

const InboxCardFrame = lazy(() => import('./InboxCardFrame'));

/** The row as the Explorer hands it (its `InboxTarget`). */
export type CardRowTarget = {
  app: string;
  itemId: string;
  cardId?: string | null;
  local: boolean;
};

/** Whether a row is a Plan card this page can frame. */
export const isFramedCard = (t: CardRowTarget): t is CardRowTarget & { cardId: string } =>
  t.app === 'liveplanner' && !t.local && typeof t.cardId === 'string' && t.cardId.length > 0;

export function cardItemView({
  origin,
  hostName,
  request,
}: {
  /** liveplanner's origin, read when a row is drawn (the page's own host decides the environment). */
  origin: () => string;
  hostName: string;
  request: RequestCardTicket;
}): (target: CardRowTarget, focus: CardFocus, on: CardFrameEvents) => ReactNode | null {
  return (target, focus, on) =>
    isFramedCard(target) ? (
      <Suspense fallback={null}>
        <InboxCardFrame
          planId={target.itemId}
          cardId={target.cardId}
          focus={focus}
          on={on}
          origin={origin()}
          hostName={hostName}
          request={request}
        />
      </Suspense>
    ) : null;
}

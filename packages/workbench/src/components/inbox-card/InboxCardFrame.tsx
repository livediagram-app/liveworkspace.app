'use client';

// The Inbox's card in place, framed (liveworkspace/docs/specs/004-index/inbox-reading.md "How the card gets here"):
// liveplanner's card page in a frame that fills the reading pane under the Inbox's strip, one per plan (a new plan,
// a new frame; a new card of the same plan, a message). Hosts load it lazily (`React.lazy`), so the Inbox's first
// paint never carries it. Sandboxed as live embeds are; it holds no state of its own beyond the frame.

import { useRef } from 'react';
import type { RequestCardTicket } from './card-ticket';
import { useInboxCardFrame, type CardFocus, type CardFrameEvents } from './useInboxCardFrame';

const FRAME_SANDBOX =
  'allow-scripts allow-same-origin allow-forms allow-popups allow-popups-to-escape-sandbox';

export type InboxCardFrameProps = {
  planId: string;
  cardId: string;
  focus: CardFocus;
  on: CardFrameEvents;
  /** liveplanner's origin on this page's environment. */
  origin: string;
  /** This page's name, as the card page shows its workbench's. */
  hostName: string;
  request: RequestCardTicket;
};

export function InboxCardFrame(props: InboxCardFrameProps) {
  // One frame per plan: a new plan starts again, ticket and all.
  return <PlanFrame key={props.planId} {...props} />;
}

function PlanFrame({ planId, cardId, focus, on, origin, hostName, request }: InboxCardFrameProps) {
  const frameRef = useRef<HTMLIFrameElement>(null);
  const frame = useInboxCardFrame({
    planId,
    cardId,
    focus,
    on,
    origin,
    hostName,
    request,
    frameRef,
  });
  return (
    <div data-inbox-card-frame={frame.state} className="relative flex min-h-0 flex-1">
      {frame.state === 'live' ? (
        <iframe
          ref={frameRef}
          src={frame.src}
          title="The card, in liveplanner"
          sandbox={FRAME_SANDBOX}
          referrerPolicy="no-referrer"
          className="absolute inset-0 h-full w-full border-0 bg-white dark:bg-slate-900"
        />
      ) : null}
    </div>
  );
}

export default InboxCardFrame;

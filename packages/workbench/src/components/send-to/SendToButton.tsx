'use client';

// Send To on a read-only session's selection toolbar (liveworkspace/docs/specs/004-index/send-to.md "Where it is"): a
// Participant or a Viewer has no element menu, so this one button is their way to every destination, the single
// element's toolbar and the multi-selection's alike. Shown while the editor's host offers Send To; the selection is
// read only when pressed.
import { HoverCard } from '@liveworkspace/ui';
import { canSendToHere, openSendTo, type SendToAsk } from './send-to-entry';
import { useSendReady } from '../send-to-plan/send-ready';
import { SendToGlyph } from './send-to-icons';

export function SendToButton({
  ask,
  className,
  size = 14,
}: {
  // The selection as Send To reads it, on press.
  ask: () => SendToAsk;
  // The toolbar's own button classes.
  className: string;
  size?: number;
}) {
  if (!useSendReady(canSendToHere)) return null;
  return (
    <HoverCard
      title="Send To"
      description="Take these to a plan, a knowledge base, a slide deck or an infographic."
    >
      <button
        type="button"
        onClick={() => openSendTo(ask())}
        aria-label="Send selected elements to another app"
        data-send-to=""
        className={className}
      >
        <SendToGlyph size={size} />
      </button>
    </HoverCard>
  );
}

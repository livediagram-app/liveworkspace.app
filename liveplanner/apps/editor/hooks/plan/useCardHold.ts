'use client';

// What this person holds of a card, said to the room (docs/specs/012-collaboration/README.md "The card lock"): the
// card they drag, the card they have open (to edit when they may change cards and nobody else held it first, else to
// read), and after they close a card they edited, that card while its change is still on the way, up to the
// workbench's cap. Whether the open card is theirs to edit is returned too, so its panel opens to read otherwise.
import { useEffect, useState } from 'react';
import { useLatest } from '@liveworkspace/workbench/hooks/ui/useLatest';
import { keepsWriteHold, ownHold, type CardHoldState } from '@/lib/card-lock';

/** How often a card we closed is asked whether its change has landed. */
const WRITE_HOLD_POLL_MS = 250;

export function useCardHold(opts: {
  openItemId: string | null;
  draggingId: string | null;
  canEditCards: boolean;
  // The cards locked to us now (usePlanPresence `locks`).
  locks: ReadonlyMap<string, unknown> | undefined;
  // Whether a write to this card is on its way to the api (usePlanItems `isWriting`).
  isWriting: (itemId: string) => boolean;
  publish: ((itemId: string | null, state: CardHoldState) => void) | undefined;
}) {
  const { openItemId, draggingId, canEditCards, locks, publish } = opts;
  const isWriting = useLatest(opts.isWriting);
  // The card open now, and whether it was free to edit when it opened: whoever held it first keeps it.
  const [opened, setOpened] = useState<{ id: string | null; free: boolean }>({
    id: null,
    free: false,
  });
  if (opened.id !== openItemId) {
    setOpened({ id: openItemId, free: !!openItemId && !locks?.has(openItemId) });
  }
  // Ours to edit: we may change cards, and it was free when we opened it or has been let go since.
  const editing = !!openItemId && canEditCards && (opened.free || !locks?.has(openItemId));

  // The card we last edited, kept after we close it while its change is on the way.
  const [writingId, setWritingId] = useState<string | null>(null);
  const [lastEdited, setLastEdited] = useState<string | null>(null);
  const editedNow = editing ? openItemId : null;
  if (lastEdited !== editedNow) {
    setLastEdited(editedNow);
    // Closed (or left for another card) after editing it: held while its change lands. A new edit ends any hold.
    setWritingId(editedNow ? null : lastEdited);
  }
  useEffect(() => {
    if (!writingId) return;
    const since = Date.now();
    const timer = setInterval(() => {
      if (!keepsWriteHold(since, Date.now(), isWriting.current(writingId))) setWritingId(null);
    }, WRITE_HOLD_POLL_MS);
    return () => clearInterval(timer);
  }, [writingId, isWriting]);

  const hold = ownHold({ draggingId, openId: openItemId, editing, writingId });
  const heldId = hold?.itemId ?? null;
  const heldState = hold?.state ?? 'view';
  useEffect(() => {
    publish?.(heldId, heldState);
  }, [heldId, heldState, publish]);

  return {
    // The open card is ours to change (its panel opens to read otherwise).
    editing,
    // Let go of everything at once: an Editor freed the card we held (the room's `card-released`).
    dropWriteHold: () => setWritingId(null),
  };
}

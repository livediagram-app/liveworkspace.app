'use client';

import { useLayoutEffect, useRef, type MutableRefObject } from 'react';
import { isTrashed, type Item } from '@liveplanner/items';

// Why a card opened by its address can't be shown, in words (docs/specs/026-plan/plan-board.md "Its address").
function arrivedCardMessage(why: {
  failed: boolean;
  trashed: boolean;
  tabScoped: boolean;
}): string {
  if (why.failed) return 'Couldn’t load this card. Reload the page to try again.';
  if (why.trashed) return 'This card was deleted. It’s in the plan’s Trash.';
  // A link sharing one tab reads only that tab's cards: a card missing from it may well exist.
  if (why.tabScoped) return 'You can’t open this card from this link';
  return 'This card was deleted';
}

// A card opened by its address (an Inbox or Comments Here row, a copied link, Forward) that can't be shown says so and
// closes, rather than leaving only the plan. `arrivingRef` names the card as it opens; it is followed until the cards
// are read afresh, since the warm open's kept copy may still hold one deleted since. A card opened from the plan, or
// deleted once shown, is not this hook's.
//
// Before the paint, so a card in the Trash never flashes open; and composed before useCardAddress, which clears
// `arrivingRef` once it has written the card's address.
export function useArrivedCard({
  openItemId,
  arrivingRef,
  items,
  loaded,
  failed,
  tabScoped,
  closeItem,
  say,
}: {
  openItemId: string | null;
  arrivingRef: MutableRefObject<string | null>;
  items: ReadonlyMap<string, Item>;
  // The cards shown are the ones a load read (PlanItems `isRead`), not the warm open's.
  loaded: boolean;
  failed: boolean;
  // The share link opens one tab of the plan.
  tabScoped: boolean;
  closeItem: () => void;
  say: (message: string) => void;
}): void {
  const following = useRef<string | null>(null);
  useLayoutEffect(() => {
    if (openItemId && arrivingRef.current === openItemId) following.current = openItemId;
    if (following.current === null) return;
    if (following.current !== openItemId) {
      following.current = null;
      return;
    }
    if (!loaded && !failed) return;
    following.current = null;
    const item = items.get(openItemId);
    const trashed = item !== undefined && isTrashed(item);
    if (item && !trashed) return;
    arrivingRef.current = null;
    closeItem();
    say(arrivedCardMessage({ failed: !loaded, trashed, tabScoped }));
  }, [openItemId, arrivingRef, items, loaded, failed, tabScoped, closeItem, say]);
}

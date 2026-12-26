// The cards an earlier send made whose answer never reached the index (liveworkspace send-to-plan.md "Sending again"):
// it timed out, or the connection went, after the card was written. The person was told the send failed and sends the
// words again, so that card is the one they are given rather than a second. The index names the cards of this source
// it has on record (`known`); a live card sent from the same place that it does not name is one it never heard of. A
// call without `known` (Send Again, which asks for a second card) takes none.
import {
  isArchived,
  isTrashed,
  readSentFrom,
  SENT_FROM_FIELD,
  type Item,
} from '@liveplanner/items';

type Place = { itemId: string; link: string; text: string };
const placeKey = (p: Place) => JSON.stringify([p.itemId, p.link, p.text]);

/** Takes, at most once each, the unrecorded live card sent from a place that `fits`, or undefined. */
export function unrecordedCards(
  items: readonly Item[],
  known: readonly string[] | undefined,
): (place: Place, fits: (card: Item) => boolean) => Item | undefined {
  if (!known) return () => undefined;
  const named = new Set(known);
  const byPlace = new Map<string, Item[]>();
  for (const item of items) {
    const raw = item.fields[SENT_FROM_FIELD];
    if (raw === undefined || named.has(item.id) || isTrashed(item) || isArchived(item)) continue;
    const from = readSentFrom(raw);
    if (!from) continue;
    const key = placeKey(from);
    byPlace.set(key, [...(byPlace.get(key) ?? []), item]);
  }
  return (place, fits) => {
    const there = byPlace.get(placeKey(place));
    const at = there?.findIndex(fits) ?? -1;
    return at < 0 ? undefined : there!.splice(at, 1)[0];
  };
}

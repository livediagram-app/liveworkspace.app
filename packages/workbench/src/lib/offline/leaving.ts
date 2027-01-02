// The page's going, as an Offline store hears of it. A server component reaches each product's offline-store.ts, so it
// may not load lib/page-leave.ts itself: the editor tells it (hooks/persistence/useUnloadFlushCore.ts).
const keeps = new Set<() => void>();
let ask: () => boolean = () => false;
let askGoing: () => boolean = () => false;

/** What a store keeps of its writes on their way, run as the page goes. */
export function onLeaving(keep: () => void): void {
  keeps.add(keep);
}

/** Whether the page is going or hidden: a write made now may be the last thing it does. */
export const isLeaving = (): boolean => ask();

/** Whether the page itself is going, not only hidden: nothing here will hear an answer. */
export const isGoing = (): boolean => askGoing();

/** Told once by the editor: how to ask whether the page is going or hidden, and whether it is going for good. Answers
 *  what to run as it goes. */
export function tellOfLeaving(
  leaving: () => boolean,
  going: () => boolean = () => false,
): () => void {
  ask = leaving;
  askGoing = going;
  return () => keeps.forEach((keep) => keep());
}

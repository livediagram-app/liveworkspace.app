// What is held or half written and not in the item yet: a look shown under the pointer, a dialog nobody has pressed
// Save in. An item about to shut under somebody (livediagram/docs/specs/027-repositories/github-diagrams.md "Unsaved
// when it locks") asks each to put what it holds into the item, while the item still takes it.
const settles = new Set<() => string | void>();

/** Registers how something lets go of what it holds; returns the unregister. It must do nothing when it holds nothing,
 *  and answers with the words it could not put into the item (a form missing something), for a person to copy. */
export function registerSettle(settle: () => string | void): () => void {
  settles.add(settle);
  return () => void settles.delete(settle);
}

/** Every one registered now. */
export const heldSettles = (): (() => string | void)[] => [...settles];

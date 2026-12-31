// Who added an element (docs/specs/013-workspace/share-roles.md "What a Participant changes"): the adder key the
// server stamps as `addedBy` when a Participant adds a sticky or text element. Apart from the participant rule so
// validation can bound it without importing the rule.

// The length of an adder key (blueprint SR4): 128 bits of hex.
export const ADDER_KEY_LENGTH = 32;

/**
 * `next` with what a Participant's change added stamped as its own, as the room would stamp it: an add that reaches
 * the room unstamped comes back to its sender as someone else's op, and undo keeps what someone else added. `adderKey`
 * null (an Editor, or no key yet) stamps nothing. The same array when nothing needs a stamp. Linear in the elements.
 */
export function stampNewAdder<E extends { readonly id: string }>(
  prev: readonly E[],
  next: E[],
  adderKey: string | null,
): E[] {
  if (!adderKey || prev === next) return next;
  const known = new Set(prev.map((el) => el.id));
  let changed = false;
  const out = next.map((el) => {
    if (known.has(el.id) || (el as { addedBy?: unknown }).addedBy === adderKey) return el;
    changed = true;
    return { ...el, addedBy: adderKey };
  });
  return changed ? out : next;
}

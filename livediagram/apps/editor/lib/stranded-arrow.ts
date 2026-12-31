import type { Element, Endpoint, Tab } from '@livediagram/document';

// Whether going from `before` to `after` takes away an element an arrow that stays is attached to
// (docs/specs/013-workspace/share-roles.md "Undo"). A Participant may not change someone else's arrow, so it cannot
// free that end: its undo is held back, as its Delete of the same element is. Linear in the elements of the tabs that
// changed.

const targetOf = (end: Endpoint): string | null =>
  end.kind === 'pinned' ? end.elementId : end.kind === 'on-arrow' ? end.arrowId : null;

function strands(before: readonly Element[], after: readonly Element[]): boolean {
  const kept = new Set(after.map((el) => el.id));
  const gone = new Set(before.filter((el) => !kept.has(el.id)).map((el) => el.id));
  if (gone.size === 0) return false;
  const attachedToGone = (end: Endpoint) => {
    const id = targetOf(end);
    return id !== null && gone.has(id);
  };
  return before.some(
    (el) =>
      el.type === 'arrow' && kept.has(el.id) && (attachedToGone(el.from) || attachedToGone(el.to)),
  );
}

export function strandsAttachedArrow(before: readonly Tab[], after: readonly Tab[]): boolean {
  const next = new Map(after.map((tab) => [tab.id, tab] as const));
  return before.some((tab) => {
    const to = next.get(tab.id);
    return to !== undefined && to !== tab && strands(tab.elements, to.elements);
  });
}

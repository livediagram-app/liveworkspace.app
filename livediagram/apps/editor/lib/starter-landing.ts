// The structure starter that just landed (docs/specs/010-palette/palette-top-level-categories.md "A structure shows
// itself grown, and drops what its card shows", Work Tracker 1978). The placement that commits a starter marks it
// here; the view (useEditorViewport) takes the mark when the starter's first node arrives selected and brings the WHOLE
// starter into view, panning, and zooming out only when it cannot fit. Without it a 400px org chart dropped on a
// 390px phone clipped its outer reports until the person panned or pressed Fit.
//
// One mark for the page, keyed by the first node's id, so any other new element never reads it.

let landed: { root: string; ids: ReadonlySet<string> } | null = null;

/** Marks `starter` (first node first) as landing; passes it through, so a placement can wrap its build. */
export function markStarterLanded<T extends { id: string }>(starter: T[] | null): T[] | null {
  const [root] = starter ?? [];
  if (root) landed = { root: root.id, ids: new Set(starter!.map((el) => el.id)) };
  return starter;
}

/** The ids of the starter whose first node is `rootId`, once: the mark goes with the take. Null for any other id. */
export function takeLandedStarter(rootId: string): ReadonlySet<string> | null {
  if (landed?.root !== rootId) return null;
  const { ids } = landed;
  landed = null;
  return ids;
}

/** The first node of the starter still waiting to be brought into view, if any; the mark stays. The view reads it to
 *  know which of a new multi-selection is the starter's (a landed starter is selected whole, Work Tracker 1984). */
export function landedStarterRoot(): string | null {
  return landed?.root ?? null;
}

/** The selection a landed starter takes (docs/specs/010-palette/palette-top-level-categories.md "A structure shows
 *  itself grown, and drops what its card shows", Work Tracker 1984): every node and connector in one multi-selection,
 *  so it moves, styles and deletes as one; a single element is selected as itself. Nothing opens for typing. */
export function starterSelection(starter: readonly { id: string }[]): {
  selectedId: string | null;
  multiSelectedIds: Set<string>;
} {
  if (starter.length === 1) return { selectedId: starter[0]!.id, multiSelectedIds: new Set() };
  return { selectedId: null, multiSelectedIds: new Set(starter.map((el) => el.id)) };
}

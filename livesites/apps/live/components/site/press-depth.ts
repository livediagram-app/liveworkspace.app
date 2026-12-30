// What a press on the frame selects (docs/specs/004-interface-design/site-editor.md "A press goes one level in at a
// time"): one level in at a time, as in Framer. The levels are the ones Escape steps back out through (site-keys.ts):
// the section, then an item (a plan before its feature), then the part pressed. Pure, so the press and the hover that
// shows what it would select read it alike.
import type { Site } from '@livesites/design/site';
import { escapeTarget, selectedItem } from './items/selected-item';

export type PressSelection = { sectionId: string; nodeId?: string };

/** The node ids from the section in to `nodeId`, outermost first: each the one Escape steps to from the next. The
 *  section itself is not in it, so a press on the section's own space is the empty path. */
export function pressPath(site: Site | null, sectionId: string, nodeId: string | null): string[] {
  const path: string[] = [];
  let at: string | null = nodeId;
  // An item is at most a plan's feature inside a plan: a few steps, bounded in case a model ever loops.
  while (at && path.length < 8) {
    path.unshift(at);
    const next = escapeTarget(selectedItem(site, { sectionId, nodeId: at }));
    at = next && next !== at ? next : null;
  }
  return path;
}

/** What a press at (`sectionId`, `nodeId`, the deepest node under the pointer) selects, given what is selected. A
 *  double press (`detail` 2 or more) goes straight to the deepest, so words type in one gesture. */
export function pressTarget(
  site: Site | null,
  selected: PressSelection | null,
  sectionId: string,
  nodeId: string | null,
  detail = 1,
): PressSelection {
  const pointed = pressPath(site, sectionId, nodeId);
  const deepest = (depth: number): PressSelection => {
    const id = pointed[Math.min(depth, pointed.length) - 1];
    return id ? { sectionId, nodeId: id } : { sectionId };
  };
  if (detail >= 2) return deepest(pointed.length);
  // A section that is not selected: the section first.
  if (!selected || selected.sectionId !== sectionId) return { sectionId };
  const held = pressPath(site, sectionId, selected.nodeId ?? null);
  const inside = held.every((id, i) => pointed[i] === id);
  // Inside what is selected: one level in (or it again, at the deepest). Elsewhere in the section: the same depth.
  return deepest(inside ? held.length + 1 : held.length);
}

/** The node a press would select, for the hover outline: null when it would select the section. */
export function pressNode(
  site: Site | null,
  selected: PressSelection | null,
  sectionId: string,
  nodeId: string | null,
): string | null {
  return pressTarget(site, selected, sectionId, nodeId).nodeId ?? null;
}

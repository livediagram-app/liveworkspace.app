// Selection duplication (docs/specs/008-canvas/canvas-and-palette.md + docs/specs/008-canvas/arrow-to-arrow.md arrow-to-arrow): copy a set
// of elements with fresh ids, and arrows re-pinned to the copies. Split from
// factories.ts so that file stays purely the per-element creation
// factories; re-exported from ./index so the public surface is
// unchanged.

import { clearOfOriginal } from '@liveworkspace/element-model/arrow-copy';
import {
  isBoxed,
  type ArrowElement,
  type BoxedElement,
  type Element,
  type ElementId,
} from './index';
import {
  remapElementLinks,
  remapElementRefs as sharedRemapElementRefs,
  remapTabLinks,
} from '@liveworkspace/model-core/id-remap';
import { withoutHeldMembers, type DesignComponent } from './components';
import { containersFirst } from '@liveworkspace/element-model/containment';

// What a COPY regenerates rather than inherits. EVERY copy path must spread this: the set duplication below, and
// the editor's hand-rolled single / multi duplicate paths.
//
// A copy is also nobody's addition (docs/specs/013-workspace/share-roles.md): `addedBy` never rides along, so an
// Editor's copy of a Participant's sticky is not that Participant's to delete. A Participant's own copy is stamped
// afresh by the room.
// What belongs to the original rather than to the shape, so no copy carries it: a comment thread is a conversation
// about that element, and an assigned action is work handed to a person under its own id (docs/specs/012-collaboration/assigned-actions.md
// "A copy doesn't carry the action"): a duplicate under the same id is a second action nobody assigned, which the
// timeline never sees added. A Sheet's cell threads go the same way.
// A component edit session's marks (docs/specs/009-elements/components.md "Editing the main: the edit session") are
// the original's too: a copy still naming the member it came from derived a main with two elements under one id
// (and was deleted by the next session's Done), and a copy of an instance mid-session stayed hidden for good. A copy
// made during the session joins it as a new member (stampSessionMembers); one made after is a plain element.
// The clipboard strips the same list on the way out (stripIdentity in apps/live).
export const ORIGINAL_ONLY_FIELDS = [
  'commentThread',
  'action',
  'actions',
  'componentMember',
  'componentEditBy',
] as const;

export function freshCopyFields(el: Element): {
  rotation?: number;
  addedBy?: undefined;
  commentThread?: undefined;
  action?: undefined;
  actions?: undefined;
  componentMember?: undefined;
  componentEditBy?: undefined;
} {
  const fresh: { addedBy?: undefined } & {
    [K in (typeof ORIGINAL_ONLY_FIELDS)[number]]?: undefined;
  } = {};
  if ('addedBy' in el) fresh.addedBy = undefined;
  for (const field of ORIGINAL_ONLY_FIELDS) if (field in el) fresh[field] = undefined;
  return fresh;
}

// Duplicate every element whose id is in `ids`:
// - Boxed elements get fresh ids and a position offset of (dx, dy).
// - Arrows whose both endpoints are pinned to ids inside the set get fresh
//   ids with endpoints remapped to the duplicates.
//
// Returns the new elements plus a map of old → new ids so callers can wire
// extra arrows (e.g. a connector from the original to the duplicate).
//
// `existing` is what an uncopied end may stay pinned to: the ids already on the
// tab the copies land on. It defaults to every id in `elements`, which is that
// tab for a duplicate; a paste passes the tab's own ids, because the clipboard
// elements it merges in are not on the tab (an arrow hung off a copied arrow
// that was dropped kept naming it, and was drawn at the canvas origin).
//
// `tabId` is the tab the copies land on, for a paste, which may not be the one they were copied on: a link between
// two copied elements then names it with the copy's id (left naming the source tab, it opened an element that tab
// never had).
export function duplicateElements(
  elements: Element[],
  selected: ReadonlySet<ElementId>,
  dx: number,
  dy: number,
  existing?: ReadonlySet<ElementId>,
  tabId?: string,
): { newElements: Element[]; idMap: Map<ElementId, ElementId> } {
  const ids = withoutHeldMembers(elements, selected);
  const idMap = new Map<ElementId, ElementId>();
  const newBoxed: BoxedElement[] = [];

  for (const el of elements) {
    if (!ids.has(el.id) || !isBoxed(el)) continue;
    const newId = crypto.randomUUID();
    idMap.set(el.id, newId);
    const copy = { ...el, id: newId, x: el.x + dx, y: el.y + dy, ...freshCopyFields(el) };
    newBoxed.push(copy);
  }

  // Containers first among the copies, so each copy is held by its own copied container and not by the original
  // it lands over (livediagram/docs/specs/009-elements/container-shapes.md "Copies hold their own").
  const ordered = containersFirst(newBoxed);
  if (ordered !== newBoxed) newBoxed.splice(0, newBoxed.length, ...ordered);

  const existingIds = existing ?? new Set(elements.map((e) => e.id));

  // Decide which arrows copy, and mint their new ids into idMap BEFORE
  // building any copy: an on-arrow endpoint (docs/specs/008-canvas/arrow-to-arrow.md) can only follow
  // its target's duplicate if that duplicate's id is already known when
  // the endpoint is remapped. (Minting inline at push time left idMap
  // arrow-less, so every copied arrow-on-arrow connection stayed pinned
  // to the ORIGINAL arrow — or, cross-tab, to a dangling id.)
  // An arrow copies when it's explicitly in the duplicated set, OR when
  // both endpoints pin to elements that were duplicated — so a connector
  // between two copied elements rides along even if the marquee didn't
  // catch the arrow itself.
  let arrowsToCopy: ArrowElement[] = [];
  for (const el of elements) {
    if (el.type !== 'arrow') continue;
    const bothEndsDuplicated =
      el.from.kind === 'pinned' &&
      el.to.kind === 'pinned' &&
      idMap.has(el.from.elementId) &&
      idMap.has(el.to.elementId);
    if (!ids.has(el.id) && !bothEndsDuplicated) continue;
    idMap.set(el.id, crypto.randomUUID());
    arrowsToCopy.push(el);
  }

  // Settle droppability to a FIXPOINT before building any copy: an arrow
  // whose endpoint can't resolve (its pin target neither copies nor
  // exists) is dropped, and dropping it can strand another copied
  // arrow's on-arrow endpoint (docs/specs/008-canvas/arrow-to-arrow.md) that had already resolved to its
  // duplicate — which would commit an endpoint pointing at an arrow that
  // never gets created (rendered at the canvas origin, then persisted).
  // Repeat until no arrow drops, so every surviving remap is final.
  const endpointResolvable = (end: ArrowElement['from']): boolean => {
    if (end.kind === 'free') return true;
    if (end.kind === 'on-arrow') return idMap.has(end.arrowId) || existingIds.has(end.arrowId);
    return idMap.has(end.elementId) || existingIds.has(end.elementId);
  };
  for (;;) {
    const surviving = arrowsToCopy.filter(
      (el) => endpointResolvable(el.from) && endpointResolvable(el.to),
    );
    if (surviving.length === arrowsToCopy.length) break;
    for (const el of arrowsToCopy) {
      if (!surviving.includes(el)) idMap.delete(el.id);
    }
    arrowsToCopy = surviving;
  }

  // Re-point one endpoint of a duplicated arrow: a FREE end translates by
  // (dx, dy) so a free-floating arrow copies in place like any boxed
  // element; a PINNED end follows its duplicate when the target was
  // copied, otherwise keeps the original pin (still a real element, so no
  // orphan). A pin to an element that's gone entirely (e.g. a cross-tab
  // paste where the target wasn't carried over) returns null and the
  // whole arrow is skipped rather than left dangling.
  const remapEndpoint = (end: ArrowElement['from']): ArrowElement['from'] | null => {
    if (end.kind === 'free') return { kind: 'free', x: end.x + dx, y: end.y + dy };
    // Connected to another arrow's line (docs/specs/008-canvas/arrow-to-arrow.md): follow the duplicate when
    // the target arrow was copied too, else keep the original, else drop.
    if (end.kind === 'on-arrow') {
      const dupArrow = idMap.get(end.arrowId);
      if (dupArrow) return { kind: 'on-arrow', arrowId: dupArrow, t: end.t };
      return existingIds.has(end.arrowId) ? end : null;
    }
    const dup = idMap.get(end.elementId);
    if (dup) return { kind: 'pinned', elementId: dup, anchor: end.anchor };
    return existingIds.has(end.elementId) ? end : null;
  };

  const newArrows: ArrowElement[] = [];
  for (const el of arrowsToCopy) {
    const from = remapEndpoint(el.from);
    const to = remapEndpoint(el.to);
    // A dropped arrow must leave idMap too — callers use the map to
    // select / wire the duplicates, and a phantom id would dangle.
    if (!from || !to) {
      idMap.delete(el.id);
      continue;
    }
    // Spread the source so styling (stroke, ends, dash, arrowhead, curve,
    // label) survives the copy; only the id + endpoints are replaced.
    // Neither end moved and both ride other arrows: slid clear, unless the copy is to lie in place (no offset).
    const ends = dx || dy ? clearOfOriginal({ from, to }, el) : { from, to };
    newArrows.push({ ...el, ...freshCopyFields(el), id: idMap.get(el.id)!, ...ends });
  }

  // Element-to-element references on the BOXED copies, rewired last because
  // they need the finished idMap.
  //
  // A reference to something OUTSIDE the copied set is left alone. Only
  // references whose target was itself copied follow the copy.
  const rewired = newBoxed.map((el) => {
    let next = { ...el };
    if (next.type === 'shape') {
      const shape = { ...next };
      // An attached badge or step (docs/specs/009-elements/badge.md) follows its host's copy; copied alone it lands
      // detached.
      if (shape.attachedTo !== undefined) {
        const host = idMap.get(shape.attachedTo);
        if (host !== undefined) shape.attachedTo = host;
        else {
          delete shape.attachedTo;
          delete shape.attachAt;
        }
      }
      next = shape;
    }
    // An element link pointing AT a copied element follows the copy too, the element's own and each of a table's
    // cells'.
    return remapElementLinks(next, idMap, tabId);
  });

  // An arrow's own link follows a copy the same way, now that every copy has its id.
  const linkedArrows = newArrows.map((el) => remapElementLinks(el, idMap, tabId));
  return { newElements: [...rewired, ...linkedArrows], idMap };
}

// The element-id fields this product's elements hold besides an arrow's ends: an attached chip's host (missed, a
// duplicated or imported tab's badges named hosts on the SOURCE tab and came loose from their copies).
const ELEMENT_REF_FIELDS = ['attachedTo'] as const;

// Re-point element-to-element references after a caller renamed some element ids (old to new in `idMap`), by the
// shared walk (`@liveworkspace/model-core/id-remap`). duplicateElements has its own richer pass (offsets, dropping
// unresolvable arrows) and stays separate.
export const remapElementRefs = <E extends Element>(
  elements: E[],
  idMap: Map<ElementId, ElementId>,
): E[] => sharedRemapElementRefs(elements, idMap, ELEMENT_REF_FIELDS);

// Re-point tab and element links (and Tab Windows) after a whole file is copied with fresh tab ids.
export { remapTabLinks };

/** The library's mains in a copy of a whole design, the tab and element links on their elements re-pointed as the
 *  tabs' are: Detach and an edit session give each back to its element, so left alone they opened the ORIGINAL's
 *  tabs. */
export function remapComponentTabLinks(
  components: readonly DesignComponent[],
  tabIdMap: ReadonlyMap<string, string>,
): DesignComponent[] {
  return components.map((main) => ({
    ...main,
    elements: remapTabLinks(main.elements, tabIdMap),
  }));
}

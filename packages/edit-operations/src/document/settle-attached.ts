// Badges, step numbers and pointer notes held on an element, settled after the operations as the editor settles them on
// commit (docs/specs/009-elements/badge.md "Agents"): one follows its host's move, goes with a removed host, and lets
// go when an operation moves it away. Left to the next read, a removed host's badge stayed behind as a loose one, and
// a badge moved away went back.

import { settleChips, type BoxedElement, type ElementId } from '@liveworkspace/document-model';
import {
  currentElements,
  moveElement,
  removeElement,
  replaceElement,
  writeFields,
  type EditState,
} from './state';

const hostOf = (el: object): ElementId | undefined => (el as { attachedTo?: ElementId }).attachedTo;

export function settleAttached(state: EditState): void {
  const now = currentElements(state);
  const settled = settleChips([...state.before.values()], [...now], { attachLoose: false });
  const kept = new Map(settled.map((el) => [el.id, el]));
  // The operation behind what went with its host, for the arrow ends it lets go.
  let removedBy = 0;
  for (const was of now) {
    const el = kept.get(was.id);
    if (el === was || was.type === 'arrow') continue;
    // A mark neither named, carried nor held by anything an operation touched is left as the tab had it.
    const host = hostOf(was);
    const own = state.touched.get(was.id);
    const by = own ?? (host === undefined ? undefined : state.touched.get(host));
    if (!by) continue;
    if (!el) {
      removedBy = by.operation;
      removeElement(state, was.id, removedBy, { pinnedTo: host });
      continue;
    }
    if (own) {
      replaceElement(state, el);
      continue;
    }
    const { x, y } = el as BoxedElement;
    moveElement(state, el, by.operation, 'carried', { shift: [x - was.x, y - was.y] });
  }
  for (const was of now) {
    const el = kept.get(was.id);
    if (el === was || el?.type !== 'arrow' || was.type !== 'arrow') continue;
    const ends = (['from', 'to'] as const).filter((end) => el[end] !== was[end]);
    writeFields(state, el, removedBy, ends);
  }
}

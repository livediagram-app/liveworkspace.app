// A Plan tab holds no Sankey diagram (docs/specs/009-elements/sankey.md): `sankey` is no shape kind of liveplanner's,
// and nothing in Plan makes, edits or draws one. A stored element of that kind (from storage, a peer, a paste or a
// file) is dropped where stored elements enter (./stored-elements), so the tab still loads, and an arrow end pinned
// to it is freed where it was drawn rather than left naming an element that is gone.
import { freeDanglingEnds } from '@liveworkspace/element-model/arrow-free-ends';
import type { Element } from './index';

const RETIRED_SANKEY = 'sankey';

const isRetiredSankey = (el: Element): boolean =>
  el.type === 'shape' && (el.shape as string) === RETIRED_SANKEY;

/** `elements` without any Sankey, arrow ends pinned to one freed. The same array when none is there. */
export function dropRetiredSankeys(elements: Element[]): Element[] {
  if (!elements.some(isRetiredSankey)) return elements;
  return freeDanglingEnds(
    elements.filter((el) => !isRetiredSankey(el)),
    elements,
  );
}

// Which drawings an edit gave need of more room (each product's docs/specs/007-editor/article-pages.md "Zones"). A
// drawing grows to keep its elements inside, but only for what someone did to it: typing beside one, pasting words or
// opening the page in a narrow window never changes its size. Read from the page as it is stored, never as a narrow
// window draws it, so a phone and a desktop answer the same. Pure.
import type { ArticleFlow, ArticleZoneBlock } from '@liveworkspace/article/article-flow';
import type { Element } from '@liveworkspace/document-model';
import { drawnExtent } from '@liveworkspace/element-model/drawn-extent';

type Box = { x: number; y: number; width: number; height: number };
/** A tab before or after an edit, as stored. */
export type RoomSide = {
  elements: readonly Element[];
  docs: Readonly<Record<string, ArticleFlow>>;
  /** Where a zone stands on the canvas, the pages laid out once for all of them (only asked when elements changed). */
  boxes: () => (flow: string, zone: ArticleZoneBlock) => Box | null;
};

const drawingsOf = (doc: ArticleFlow | undefined): ArticleZoneBlock[] =>
  (doc?.blocks ?? []).filter(
    (b): b is ArticleZoneBlock => b.type === 'zone' && b.zone === 'drawing',
  );

// Under this (canvas px) a drawing needs no more room than before: rounding, not a change.
const ROOM_TOLERANCE = 0.5;

/** The drawings, by zone id, that `now` holds and `was` did not, or whose elements reach further right or down in them
 *  than they did. */
export function drawingsNeedingRoom(
  was: RoomSide,
  now: RoomSide,
  zoneMemberIds: (elements: readonly Element[], box: Box) => ReadonlySet<string>,
): Set<string> {
  const out = new Set<string>();
  const kept: { flow: string; before: ArticleZoneBlock; after: ArticleZoneBlock }[] = [];
  for (const [flow, doc] of Object.entries(now.docs)) {
    const before = was.docs[flow];
    if (before === doc) {
      if (was.elements !== now.elements)
        for (const z of drawingsOf(doc)) kept.push({ flow, before: z, after: z });
      continue;
    }
    const byId = new Map(drawingsOf(before).map((z) => [z.id, z]));
    for (const after of drawingsOf(doc)) {
      const z = byId.get(after.id);
      if (!z) out.add(after.id);
      else kept.push({ flow, before: z, after });
    }
  }
  // Typing changes no element: nothing to measure.
  if (kept.length === 0 || was.elements === now.elements) return out;
  const boxWas = was.boxes();
  const boxNow = now.boxes();
  const reach = (side: RoomSide, box: Box | null) => {
    if (!box) return { right: 0, down: 0 };
    const ids = zoneMemberIds(side.elements, box);
    const drawn = drawnExtent(
      side.elements.filter((el) => ids.has(el.id)),
      side.elements,
    );
    if (!drawn) return { right: 0, down: 0 };
    return { right: drawn.x + drawn.width - box.x, down: drawn.y + drawn.height - box.y };
  };
  for (const { flow, before, after } of kept) {
    const a = reach(was, boxWas(flow, before));
    const b = reach(now, boxNow(flow, after));
    if (b.right > a.right + ROOM_TOLERANCE || b.down > a.down + ROOM_TOLERANCE) out.add(after.id);
  }
  return out;
}

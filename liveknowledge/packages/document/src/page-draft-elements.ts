// What a page's draft did to the elements on the page, taken back as the draft is thrown away
// (docs/specs/030-knowledgebase/editing.md "Cancel"). A picture or a drawing's shapes are the tab's own elements, not
// part of the drafted writing, so dropping the writing alone left the ones added while editing loose on the saved page,
// and left the rest where the draft's writing had pushed them. The elements added are the ones the draft's record names
// (`TabDraft.made`): nothing that was on the page before is ever removed. Pure.
import type { ArticleFlow, ArticleZoneBlock } from '@liveworkspace/article/article-flow';
import { endpointPosition } from '@liveworkspace/element-model/geometry';
import { withElementsMoved, zoneCanvasRect, zoneMemberIds } from './article-zones';
import { isBoxed, type Element } from './index';
import { layOutPages, pagesOf } from './page';
import type { Tab } from './tab-type';

const zonesOf = (flow: ArticleFlow | undefined): ArticleZoneBlock[] =>
  (flow?.blocks ?? []).filter((b): b is ArticleZoneBlock => b.type === 'zone');

/** The elements without those named in `made`. An arrow that stays and ended on one keeps its place, that end free. */
export function withMadeRemoved(elements: Element[], made: readonly string[]): Element[] {
  const gone = new Set(made);
  if (!elements.some((el) => gone.has(el.id))) return elements;
  return elements.flatMap((el): Element[] => {
    if (gone.has(el.id)) return [];
    if (el.type !== 'arrow') return [el];
    const end = (ep: typeof el.from): typeof el.from =>
      ep.kind !== 'free' && gone.has(ep.kind === 'pinned' ? ep.elementId : ep.arrowId)
        ? { kind: 'free', ...endpointPosition(ep, elements) }
        : ep;
    const [from, to] = [end(el.from), end(el.to)];
    return [from === el.from && to === el.to ? el : { ...el, from, to }];
  });
}

// Under this (canvas px) a zone stands where, and is as big as, it was: rounding, not a change.
const SAME_PX = 1;

/** The elements of every zone the draft and the saved writing both hold, from where the draft's writing had it to where
 *  the saved writing has it; an object the draft resized back to its saved size. */
export function withZonesAsSaved(
  tab: Tab,
  draft: ArticleFlow,
  saved: ArticleFlow | undefined,
): Element[] {
  const now = new Map(zonesOf(draft).map((z) => [z.id, z]));
  const laid = layOutPages(pagesOf(tab));
  let elements: Element[] = tab.elements;
  for (const zone of zonesOf(saved)) {
    const drafted = now.get(zone.id);
    const from = drafted && zoneCanvasRect(laid, drafted);
    const to = zoneCanvasRect(laid, zone);
    if (!from || !to) continue;
    const moved = Math.abs(from.x - to.x) >= SAME_PX || Math.abs(from.y - to.y) >= SAME_PX;
    const sized =
      zone.zone === 'object' &&
      (Math.abs(from.width - to.width) > SAME_PX || Math.abs(from.height - to.height) > SAME_PX);
    if (!moved && !sized) continue;
    // Read where everything stood in the draft, so a zone moved into another's old place takes none of its elements.
    const ids = zoneMemberIds(tab.elements, from);
    elements = withElementsMoved(elements, ids, to.x - from.x, to.y - from.y);
    if (sized)
      elements = elements.map((el) =>
        ids.has(el.id) && isBoxed(el) ? { ...el, width: to.width, height: to.height } : el,
      );
  }
  return elements;
}

// What a drawing or an object of the writing takes with it on the clipboard, and what a paste puts on the tab
// (@liveworkspace/article/article-zone-clipboard, the writing's side of it). Its elements are the tab's own, inside the
// zone where it stands, so a copy takes them from there and a paste puts copies, under new ids, inside the new zone, in
// the one edit that puts its block in the writing. Pure; no ProseMirror, so the editor can load it with the page.
import type {
  ArticleBlock,
  ArticleFlow,
  ArticleZoneBlock,
} from '@liveworkspace/article/article-flow';
import type { PastedZone, ZoneCopy } from '@liveworkspace/article/article-zone-clipboard';
import {
  duplicateElements,
  isLayerLocked,
  isLayerVisible,
  type Element,
  type Tab,
} from '@liveworkspace/document-model';
import { endpointPosition } from '@liveworkspace/element-model/geometry';
import { offShutLayers } from '../shut-layers';

type Box = { x: number; y: number; width: number; height: number };
type Place = { id: string; index: number; x: number; y: number };

/** The product's own reading of zones on its pages (its document package). */
export type ZoneModel = {
  articlesOf: (tab: Tab) => Readonly<Record<string, ArticleFlow>>;
  /** Where a zone of an article stands on the canvas; null before it was laid out. */
  zoneBox: (tab: Tab, flow: string, zone: ArticleZoneBlock) => Box | null;
  zoneMemberIds: (elements: readonly Element[], box: Box) => Set<string>;
  withArticleFlow: (tab: Tab, flow: string, doc: ArticleFlow) => Tab;
  /** The article at least `count` pages long, as far as the tab may grow; and how many it has. */
  withPages: (tab: Tab, flow: string, count: number) => { tab: Tab; count: number };
  withZonesSettled: (tab: Tab, flow: string, places: readonly Place[]) => Tab;
  withZoneContentsRemoved: (tab: Tab, flow: string, gone: readonly ArticleZoneBlock[]) => Tab;
  withElementsIntoZone: (
    elements: readonly Element[],
    ids: ReadonlySet<string>,
    plan: {
      zone: ArticleZoneBlock['zone'];
      width: number;
      height: number;
      bounds: Box;
      scale: number;
    },
    box: Box,
  ) => Element[];
};

const zonesOf = (doc: ArticleFlow | undefined): ArticleZoneBlock[] =>
  (doc?.blocks ?? []).filter((b): b is ArticleZoneBlock => b.type === 'zone');

/** A zone's part of a copy: how it sits, and its elements. An arrow's end on something outside the zone comes free where
 *  it was, so the copy stands on its own wherever it is pasted. Null when the tab has no such zone. */
export function zoneContents(
  tab: Tab,
  flow: string,
  id: string,
  model: ZoneModel,
): { copy: ZoneCopy; elements: Element[] } | null {
  const zone = zonesOf(model.articlesOf(tab)[flow]).find((z) => z.id === id);
  if (!zone) return null;
  const box = model.zoneBox(tab, flow, zone);
  const ids = box ? model.zoneMemberIds(tab.elements, box) : new Set<string>();
  // The marker of a comment belongs to words, not to a drawing.
  const members = tab.elements.filter((el) => ids.has(el.id) && el.type !== 'article-note');
  const own = new Set(members.map((el) => el.id));
  const elements = members.map((el): Element => {
    if (el.type !== 'arrow') return el;
    const end = (ep: typeof el.from): typeof el.from =>
      ep.kind === 'free' || own.has(ep.kind === 'pinned' ? ep.elementId : ep.arrowId)
        ? ep
        : { kind: 'free', ...endpointPosition(ep, tab.elements) };
    return { ...el, from: end(el.from), to: end(el.to) };
  });
  return {
    copy: {
      zone: zone.zone,
      wrap: zone.wrap ?? 'inline',
      align: zone.align ?? 'center',
      roomAbove: zone.roomAbove === true,
      box: box ?? { x: 0, y: 0, width: zone.width, height: zone.height },
    },
    elements,
  };
}

const openLayers = (tab: Tab) =>
  (tab.layers ?? []).filter((l) => isLayerVisible(l) && !isLayerLocked(l));

/** Whether the tab has layers and every one is hidden or locked: a paste would land where nobody could reach it. */
export const everyLayerShut = (tab: Tab): boolean =>
  (tab.layers ?? []).length > 0 && openLayers(tab).length === 0;

/** Pasted zones with their elements copied under new ids, everything among them that names another following it. Only
 *  what stood in the zone's own box comes: the rest of what a clipboard may hold is no part of it. */
export function withFreshElements(
  zones: readonly PastedZone<Element>[],
  tabId: string,
  model: Pick<ZoneModel, 'zoneMemberIds'>,
): PastedZone<Element>[] {
  return zones.map((z) => ({
    ...z,
    elements: duplicateElements(
      z.elements,
      model.zoneMemberIds(z.elements, z.copy.box),
      0,
      0,
      // Nothing outside the drawing is ever held on to.
      new Set(),
      tabId,
    ).newElements,
  }));
}

const overlaps = (a: Box, b: Box) =>
  a.x < b.x + b.width && b.x < a.x + a.width && a.y < b.y + b.height && b.y < a.y + a.height;
const CLEAR_GAP = 16;

/**
 * The tab with an article's writing as it stands after a paste (`blocks`), and each pasted zone's elements in it: the
 * article grown to the pages the writing reaches, every zone and its elements moved to where the writing now has them
 * (`places`), then the copies put in. `gone` are the zones the paste replaced, whose elements go first, so they are never
 * taken for the new one's. `keepOff` are boxes the new zones must not stand on (a page drawn narrower than it is stored:
 * what stands where in the two differs, and an element is its zone's by its place).
 */
export function withPastedZones(
  tab: Tab,
  flow: string,
  written: {
    blocks: readonly ArticleBlock[];
    places: readonly Place[];
    gone: readonly ArticleZoneBlock[];
  },
  zones: readonly PastedZone<Element>[],
  model: ZoneModel,
  keepOff: readonly Box[] = [],
): Tab {
  const was = model.articlesOf(tab)[flow];
  if (!was) return tab;
  const emptied = written.gone.length
    ? model.withZoneContentsRemoved(tab, flow, written.gone)
    : tab;
  const grown = model.withPages(
    emptied,
    flow,
    1 + Math.max(0, ...written.places.map((p) => p.index)),
  );
  let next = model.withArticleFlow(grown.tab, flow, {
    ...(was.style ? { style: was.style } : {}),
    blocks: [...written.blocks],
  });
  // Past the most pages a tab may have, the writing waits unseen: a zone there stands on the last page until there is
  // room, rather than nowhere, which would lose what is in it.
  const places = written.places.map((p) => ({ ...p, index: Math.min(p.index, grown.count - 1) }));
  next = model.withZonesSettled(next, flow, places);
  const taken = [...keepOff];
  const added: Element[] = [];
  for (const { id, copy, scale, elements } of zones) {
    let zone = zonesOf(model.articlesOf(next)[flow]).find((z) => z.id === id);
    let box = zone ? model.zoneBox(next, flow, zone) : null;
    if (!zone || !zone.at || !box) continue;
    let down = 0;
    for (;;) {
      const at = { ...box, y: box.y + down };
      const on = taken.find((b) => overlaps(b, at));
      if (!on) break;
      down = on.y + on.height + CLEAR_GAP - box.y;
    }
    if (down > 0) {
      const moved: ArticleZoneBlock = { ...zone, at: { ...zone.at, y: zone.at.y + down } };
      const doc = model.articlesOf(next)[flow]!;
      next = model.withArticleFlow(next, flow, {
        ...doc,
        blocks: doc.blocks.map((b) => (b.id === id ? moved : b)),
      });
      zone = moved;
      box = { ...box, y: box.y + down };
    }
    if (keepOff.length > 0) taken.push(box);
    const ids = new Set(elements.map((el) => el.id));
    const { width, height } = zone;
    added.push(
      ...model.withElementsIntoZone(
        elements,
        ids,
        { zone: copy.zone, width, height, bounds: copy.box, scale },
        box,
      ),
    );
  }
  // A copy keeps its layer while that is open here; else the topmost open one, never one nobody can see.
  const layers = next.layers ?? [];
  const home = openLayers(next).at(-1)?.id;
  const known = new Set(layers.map((l) => l.id));
  const placed = offShutLayers(added, next.layers).map((el) =>
    home === undefined || (el.layerId !== undefined && known.has(el.layerId))
      ? el
      : { ...el, layerId: home },
  );
  return { ...next, elements: [...next.elements, ...placed] };
}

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
  /** The zone some elements make on their own: which kind, how big in a text area this size, their box, their scale. */
  zonePlanFor: (
    added: readonly Element[],
    all: readonly Element[],
    textWidth: number,
    textHeight: number,
  ) => {
    zone: ArticleZoneBlock['zone'];
    width: number;
    height: number;
    bounds: Box;
    scale: number;
    align?: ArticleZoneBlock['align'];
  };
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

/**
 * Elements copied from a canvas as a zone's part of a paste: the zone they make on their own (zonePlanFor), every one of
 * them inside its box however far apart they stood, the box as big as it has to be for the paste to scale it down to the
 * text area. An arrow's end on something not copied comes free where that stands on the tab, and an arrow with an end
 * nowhere to be found is left out, as the canvas's own paste leaves it. Null when nothing is left.
 */
export function canvasContents(
  tab: Tab,
  copied: readonly Element[],
  text: { width: number; height: number },
  model: Pick<ZoneModel, 'zonePlanFor'>,
): { copy: ZoneCopy; elements: Element[] } | null {
  let els = copied.filter((el) => el.type !== 'article-note');
  const here = new Set(tab.elements.map((el) => el.id));
  // An arrow left out can strand another that ends on it.
  for (;;) {
    const own = new Set(els.map((el) => el.id));
    const found = (ep: ArrowEnd) =>
      ep.kind === 'free' || own.has(targetOf(ep)) || here.has(targetOf(ep));
    const next = els.filter((el) => el.type !== 'arrow' || (found(el.from) && found(el.to)));
    if (next.length === els.length) break;
    els = next;
  }
  if (els.length === 0) return null;
  const own = new Set(els.map((el) => el.id));
  const elements = els.map((el): Element => {
    if (el.type !== 'arrow') return el;
    const end = (ep: ArrowEnd): ArrowEnd =>
      ep.kind === 'free' || own.has(targetOf(ep))
        ? ep
        : { kind: 'free', ...endpointPosition(ep, tab.elements) };
    return { ...el, from: end(el.from), to: end(el.to) };
  });
  const { zone, bounds, scale, align, ...plan } = model.zonePlanFor(
    elements,
    elements,
    text.width,
    text.height,
  );
  // An object is its zone; a drawing stands in the middle of a zone of the planned size.
  const width = zone === 'object' ? bounds.width : Math.min(plan.width, text.width) / scale;
  const height = zone === 'object' ? bounds.height : plan.height / scale;
  return {
    copy: {
      zone,
      wrap: 'inline',
      align: align ?? 'center',
      roomAbove: false,
      box: {
        x: bounds.x + (bounds.width - width) / 2,
        y: bounds.y + (bounds.height - height) / 2,
        width,
        height,
      },
    },
    elements,
  };
}

type ArrowEnd = Extract<Element, { type: 'arrow' }>['from'];
const targetOf = (ep: Exclude<ArrowEnd, { kind: 'free' }>): string =>
  ep.kind === 'pinned' ? ep.elementId : ep.arrowId;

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
  // Moved off those, a new zone must not come down on one the writing has just moved there.
  if (keepOff.length > 0) {
    const fresh = new Set(zones.map((z) => z.id));
    for (const z of zonesOf(model.articlesOf(next)[flow])) {
      const box = fresh.has(z.id) ? null : model.zoneBox(next, flow, z);
      if (box) taken.push(box);
    }
  }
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

/** A zone the writing has just put in for some elements, and where it and every other zone of the writing lie now. */
type LandedZone = Place & { blocks: readonly ArticleBlock[]; zones: readonly Place[] };

/**
 * The tab with elements already on it taken into the zone the writing has just put in for them. What the new zone pushed
 * down moves first, each drawing with its own, and only then do the elements go in: an element is its zone's by its
 * place, so put in first they stood where a drawing below had just been, and went on down with it. `drawn` is the tab as
 * this window shows it, `stored` the same page as stored (the two differ in a window too narrow for it). The same tab
 * when the zone has no place in it.
 */
export function withElementsTakenIn(
  drawn: Tab,
  stored: Tab,
  flow: string,
  landed: LandedZone,
  ids: ReadonlySet<string>,
  plan: { zone: ArticleZoneBlock['zone']; bounds: Box; scale: number },
  model: ZoneModel,
): Tab {
  const elements = drawn.elements.filter((el) => ids.has(el.id));
  const boxesIn = (tab: Tab) =>
    zonesOf(model.articlesOf(tab)[flow]).flatMap((z) => model.zoneBox(tab, flow, z) ?? []);
  const next = withPastedZones(
    { ...drawn, elements: drawn.elements.filter((el) => !ids.has(el.id)) },
    flow,
    {
      blocks: landed.blocks,
      places: [...landed.zones.filter((z) => z.id !== landed.id), landed],
      gone: [],
    },
    [
      {
        id: landed.id,
        copy: {
          zone: plan.zone,
          wrap: 'inline',
          align: 'center',
          roomAbove: false,
          box: plan.bounds,
        },
        scale: plan.scale,
        elements,
      },
    ],
    model,
    stored === drawn ? [] : [...boxesIn(stored), ...boxesIn(drawn)],
  );
  const there = new Set(next.elements.map((el) => el.id));
  return elements.every((el) => there.has(el.id)) ? next : drawn;
}

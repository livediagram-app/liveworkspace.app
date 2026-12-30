// The shared layers, and what the editor and the layers panel ask of them.
import {
  type Layer,
  isLayerLocked,
  isLayerVisible,
  resolveLayerId,
  tabLayers,
  visibleLayerElements,
} from '@liveworkspace/design-model/layers';
import { boardPart } from '@liveworkspace/element-model/geometry';
import type { Element, ElementId, Tab } from './index';

export * from '@liveworkspace/design-model/layers';

// What snapping lines up with (docs/specs/006-design/layers.md "Visibility"): the tab's elements minus hidden layers, in array
// order, so an arrow end never pins to, and a guide never lines up with, something no one can see. A LOCKED layer stays
// in (a sequence diagram's messages hang off its locked lifelines). Ids still resolve against the whole tab, so an arrow
// on a shown layer pinned to a box on a hidden one is a target where it is drawn. One list per element list and layers.
const snapTargetsCache = new WeakMap<
  Element[],
  { layers: Layer[] | undefined; targets: Element[] }
>();

export function layerSnapTargets(elements: Element[], layers: Layer[] | undefined): Element[] {
  const known = snapTargetsCache.get(elements);
  if (known && known.layers === layers) return known.targets;
  const targets = boardPart(elements, visibleLayerElements(elements, layers));
  snapTargetsCache.set(elements, { layers, targets });
  return targets;
}

// Element ids sitting on a hidden layer — the set the canvas drops from
// hit-testing, marquee, select-all, and keyboard traversal (docs/specs/004-interface-design/canvas-accessibility.md).
export function hiddenLayerElementIds(
  elements: Element[],
  layers: Layer[] | undefined,
): Set<ElementId> {
  return elementIdsWhere(elements, layers, (l) => !isLayerVisible(l));
}

// Element ids sitting on a locked layer — combined with per-element
// `locked` at every existing lock gate (drag, edit, delete, marquee).
export function lockedLayerElementIds(
  elements: Element[],
  layers: Layer[] | undefined,
): Set<ElementId> {
  return elementIdsWhere(elements, layers, isLayerLocked);
}

function elementIdsWhere(
  elements: Element[],
  layers: Layer[] | undefined,
  predicate: (l: Layer) => boolean,
): Set<ElementId> {
  const ls = tabLayers(layers);
  const matching = new Set(ls.filter(predicate).map((l) => l.id));
  if (matching.size === 0) return new Set();
  return new Set(
    elements.filter((el) => matching.has(resolveLayerId(el.layerId, ls))).map((el) => el.id),
  );
}

// Element count per layer id (resolved membership), for the panel's
// per-row badges + the delete confirm copy.
export function layerElementCounts(tab: Pick<Tab, 'elements' | 'layers'>): Map<string, number> {
  const ls = tabLayers(tab.layers);
  const counts = new Map(ls.map((l) => [l.id, 0]));
  for (const el of tab.elements) {
    const id = resolveLayerId(el.layerId, ls);
    counts.set(id, counts.get(id)! + 1);
  }
  return counts;
}

// The active layer for a tab given the user's remembered choice: the
// remembered layer when it still exists, else the TOP layer (docs/specs/006-design/layers.md's
// default). Session-scoped UI state — never persisted.
export function resolveActiveLayerId(
  layers: Layer[] | undefined,
  requested: string | null | undefined,
): string {
  const ls = tabLayers(layers);
  // An explicit choice is honoured even when hidden or locked: hiding the
  // layer you are ON is a deliberate act, and the editor toasts why creation
  // is paused rather than moving you somewhere you didn't ask to be.
  if (requested != null && ls.some((l) => l.id === requested)) return requested;
  // The FALLBACK is different — nobody chose it, so it must land somewhere
  // you can actually work. Taking the top layer blindly stranded any canvas
  // whose top layer was hidden or locked: every create path silently
  // no-opped, and no toast could explain it because the user had done
  // nothing for a toast to describe.
  const usable = ls.filter((l) => isLayerVisible(l) && !isLayerLocked(l));
  return (usable[usable.length - 1] ?? ls[ls.length - 1]!).id;
}

// replaces names matching this.
export function isDefaultLayerName(name: string): boolean {
  return /^Layer \d+$/.test(name);
}

// Stamp the active layer onto elements that appeared in a commit without
// a valid layer (docs/specs/006-design/layers.md: "every new element lands on the active layer").
// Called at the editor's single commit choke point so no individual
// creation path (draw, paste, AI, template, import) carries layer
// logic. A tab that has never materialised `layers` is left untouched —
// everything there is implicitly on the one default layer. Elements that
// already carry a KNOWN layerId (duplicates, cross-tab paste from a tab
// sharing layer ids) keep it.
export function stampNewElementLayers(
  prev: Element[],
  next: Element[],
  layers: Layer[] | undefined,
  activeLayerId: string,
): Element[] {
  if (!layers || layers.length === 0) return next;
  if (!layers.some((l) => l.id === activeLayerId)) return next;
  const known = new Set(layers.map((l) => l.id));
  const prevIds = new Set(prev.map((el) => el.id));
  let changed = false;
  const out = next.map((el) => {
    if (prevIds.has(el.id)) return el;
    if (el.layerId !== undefined && known.has(el.layerId)) return el;
    changed = true;
    return { ...el, layerId: activeLayerId };
  });
  return changed ? out : next;
}

// TYPE-only import, written as `import type` so it is erased: `./index`
// re-exports this module, and a value-shaped import here is what made that
// cycle observable at runtime.
import type { Element } from './element-union';
import { holdsAsContainer } from '@liveworkspace/element-model/containment';

// Photoshop-style layers (docs/specs/006-design/layers.md). A tab optionally carries an ordered
// `layers` array (BOTTOM -> TOP: index 0 paints lowest) and each element
// points into it via `layerId`. Everything here is pure: helpers take a
// tab (or an element list + the raw layers array) and return a new value,
// so the editor's commit/history/sync machinery applies unchanged.

export type Layer = {
  id: string;
  name: string;
  // Hidden layers don't render, hit-test, or export (docs/specs/006-design/layers.md). Absent =
  // visible, so untouched layers stay byte-light in the stored JSON.
  visible?: boolean;
  // Elements on a locked layer behave like `element.locked` (selectable
  // to inspect, but not movable / editable / deletable) and are skipped
  // by marquee + select-all. Absent = unlocked.
  locked?: boolean;
  // Whole-layer opacity (0..1), multiplied over each member element's own
  // opacity at render time by every renderer (canvas, exports, panel
  // previews). Absent = 1.
  opacity?: number;
};

// The lazily-materialised base layer. A FIXED sentinel id (not a random
// uuid) so two clients that materialise the array concurrently converge
// on the same base layer, and so elements with a missing `layerId`
// (everything authored before docs/specs/006-design/layers.md) resolve to it wherever it moves
// in the stack.
export const DEFAULT_LAYER_ID = 'layer:default';
export const DEFAULT_LAYER_NAME = 'Layer 1';

// Normalised view of a tab's layers: the stored array when it has been
// materialised, else the single implicit default layer. Always non-empty.
export function tabLayers(layers: Layer[] | undefined): Layer[] {
  return layers && layers.length > 0
    ? layers
    : [{ id: DEFAULT_LAYER_ID, name: DEFAULT_LAYER_NAME }];
}

export function isLayerVisible(layer: Layer): boolean {
  return layer.visible !== false;
}

export function isLayerLocked(layer: Layer): boolean {
  return layer.locked === true;
}

export function layerOpacityOf(layer: Layer): number {
  return layer.opacity ?? 1;
}

// Which layer an element belongs to, against a NORMALISED (non-empty)
// layers array: its own `layerId` when that layer exists, else the
// default layer, else the bottom of the stack (a foreign / stale id can
// appear via concurrent edits — never let it strand an element).
export function resolveLayerId(layerId: string | undefined, layers: Layer[]): string {
  if (layerId !== undefined && layers.some((l) => l.id === layerId)) return layerId;
  return (layers.find((l) => l.id === DEFAULT_LAYER_ID) ?? layers[0]!).id;
}

// The paint tier of an element within its band, back to front:
// - frames are backdrops that paint below their band-mates
//   (docs/specs/008-canvas/canvas-and-palette.md), the larger first;
// - attached badges and step numbers sit in front of everything else.
// Array order decides within a tier.
function paintTier(el: Element): number {
  // Frames and stacks are backdrops, however they were added, and the larger paints first.
  // A container shape (livediagram/docs/specs/009-elements/container-shapes.md) paints behind what it holds, as a frame does.
  if (el.type === 'shape' && (el.shape === 'frame' || el.shape === 'stack' || holdsAsContainer(el)))
    return 0;
  // An attached badge or step number (docs/specs/009-elements/badge.md) sits above everything in its band, so a
  // later element never covers the mark on its host.
  if (
    el.type === 'shape' &&
    el.attachedTo &&
    (el.shape === 'badge' || el.shape === 'step' || el.shape === 'pointer-note')
  )
    return 2;
  return 1;
}

// A stable sort by tier. Returns the SAME array when it is already in tier
// order, which is every band without frames or badges out of place.
function paintOrderIn(elements: Element[]): Element[] {
  const tiers = elements.map(paintTier);
  // Among the backdrops the larger paints first, so a boundary nested in another is never hidden behind it.
  const area = (el: Element) => ('width' in el && 'height' in el ? el.width * el.height : 0);
  const backdropsInOrder = elements.every(
    (el, i) =>
      i === 0 || tiers[i] !== 0 || tiers[i - 1] !== 0 || area(elements[i - 1]!) >= area(el),
  );
  if (backdropsInOrder && tiers.every((t, i) => i === 0 || tiers[i - 1]! <= t)) return elements;
  return elements
    .map((el, i) => ({ el, i, tier: tiers[i]!, area: tiers[i] === 0 ? area(el) : 0 }))
    .sort((a, b) => a.tier - b.tier || b.area - a.area || a.i - b.i)
    .map((x) => x.el);
}

// The same paint order, kept grouped per layer — for renderers that wrap
// each band (e.g. in a <g opacity> for per-layer opacity). Bands are
// bottom -> top, each band's elements in paint order (see paintTier).
// Hidden layers' bands are dropped unless `includeHidden`.
export function layerBands<E extends Element>(
  elements: E[],
  layers: Layer[] | undefined,
  opts?: { includeHidden?: boolean },
): { layer: Layer; elements: E[] }[];
export function layerBands(
  elements: Element[],
  layers: Layer[] | undefined,
  opts?: { includeHidden?: boolean },
): { layer: Layer; elements: Element[] }[] {
  const ls = tabLayers(layers);
  if (ls.length === 1) {
    if (!opts?.includeHidden && !isLayerVisible(ls[0]!)) return [];
    return [{ layer: ls[0]!, elements: paintOrderIn(elements) }];
  }
  const bands = bandsOf(elements, ls);
  const out: { layer: Layer; elements: Element[] }[] = [];
  ls.forEach((layer, i) => {
    if (!opts?.includeHidden && !isLayerVisible(layer)) return;
    out.push({ layer, elements: paintOrderIn(bands[i]!) });
  });
  return out;
}

// Elements per band, indexed like the normalised layers array.
function bandsOf(elements: Element[], layers: Layer[]): Element[][] {
  const indexOf = new Map(layers.map((l, i) => [l.id, i]));
  const fallback = indexOf.get(resolveLayerId(undefined, layers))!;
  const bands: Element[][] = layers.map(() => []);
  for (const el of elements) {
    const i = el.layerId !== undefined ? (indexOf.get(el.layerId) ?? fallback) : fallback;
    bands[i]!.push(el);
  }
  return bands;
}

// The tab's elements minus hidden layers, in ARRAY order (not band
// order) — for bounds, exports, and any "what exists" filter
// where paint order doesn't matter. Returns the input array unchanged
// when nothing is hidden.
export function visibleLayerElements<E extends Element>(
  elements: E[],
  layers: Layer[] | undefined,
): E[];
export function visibleLayerElements(elements: Element[], layers: Layer[] | undefined): Element[] {
  const ls = tabLayers(layers);
  if (ls.every(isLayerVisible)) return elements;
  const hidden = hiddenLayerIds(ls);
  return elements.filter((el) => !hidden.has(resolveLayerId(el.layerId, ls)));
}

// Ids of hidden / locked layers within a NORMALISED layers array.
function hiddenLayerIds(layers: Layer[]): Set<string> {
  return new Set(layers.filter((l) => !isLayerVisible(l)).map((l) => l.id));
}

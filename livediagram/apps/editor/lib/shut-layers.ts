// Copies and shut layers (docs/specs/006-document/layers.md): a copy keeps its layer only while that layer is open. One whose layer
// is hidden or locked would be added where nobody could see or touch it. A selection never holds such an element, but
// a badge, a connector or an arrow riding along with one can sit on such a layer.

import {
  isLayerLocked,
  isLayerVisible,
  resolveLayerId,
  type Element,
  type Tab,
} from '@livediagram/document';

// Elements naming the layer they are on, once the tab has layers of its own. One drawn before the tab had any names
// none, and is on the base layer; its copy, left naming none, was put on the active layer by the commit, away from what
// it was copied from (docs/specs/006-document/layers.md "Active layer + element membership"). Linear in the elements.
export function onOwnLayers<T extends Element>(elements: T[], layers: Tab['layers']): T[] {
  if (!layers || layers.length === 0) return elements;
  return elements.map((el) => {
    const layerId = resolveLayerId(el.layerId, layers);
    return el.layerId === layerId ? el : { ...el, layerId };
  });
}

// `home` says where a copy off a shut layer goes:
// - 'active' (a paste, refused while the active layer is shut): left without a layer, for the commit to put on the
//   active one.
// - 'with-copies' (a Duplicate: Cmd+D, the menu, quick add, Shift-drag): the layer the rest of the copy is on, so it
//   stays with what it was copied with whichever layer is active. With no copy on an open layer, as 'active'. Its
//   copies come from this tab, so each first names the layer it is on (onOwnLayers).
// Linear in the copies.
export function offShutLayers(
  made: Element[],
  layers: Tab['layers'],
  home: 'active' | 'with-copies' = 'active',
): Element[] {
  const copies = home === 'with-copies' ? onOwnLayers(made, layers) : made;
  const shut = new Set(
    (layers ?? []).filter((l) => !isLayerVisible(l) || isLayerLocked(l)).map((l) => l.id),
  );
  if (shut.size === 0) return copies;
  const open = (el: Element) => el.layerId === undefined || !shut.has(el.layerId);
  const target = home === 'with-copies' ? copies.find((el) => open(el))?.layerId : undefined;
  return copies.map((el) => {
    if (open(el)) return el;
    if (target !== undefined) return { ...el, layerId: target };
    const { layerId: _shut, ...rest } = el;
    return rest;
  });
}

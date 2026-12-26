// The layer stack as a tree (docs/specs/031-photo/blueprints/photo-engine.md "The model"): stack
// order is array order, bottom first, and a group's children sit contiguously directly below the
// group's own entry, so one bottom-to-top pass with a group stack composites the tree.
import { PHOTO_MAX_GROUP_DEPTH } from './limits';
import type { PhotoLayer } from './types';

type Node = { layer: PhotoLayer; children: Node[] };

/** The layers in the stack's invariant order: each layer under its group (a `parent` naming no
 *  group or making a cycle is cleared; one nesting past five deep is the fifth group instead, so the layer keeps its
 *  place in the stack), siblings in their relative order, a group's place among its siblings its own entry's. Same
 *  array back when nothing moved. */
export function normaliseStack(layers: readonly PhotoLayer[]): PhotoLayer[] {
  const byId = new Map(layers.map((l) => [l.id, l]));
  const parentOf = (l: PhotoLayer): string | undefined => {
    if (!l.parent) return undefined;
    const p = byId.get(l.parent);
    return p && p.layerKind === 'group' ? p.id : undefined;
  };
  // Cycles cleared and too-deep nesting brought up to the deepest group allowed: walk up from each layer.
  const settled = new Map<string, string | undefined>();
  for (const l of layers) {
    const chain: string[] = [];
    let at = parentOf(l);
    while (at && at !== l.id && !chain.includes(at)) {
      chain.push(at);
      at = parentOf(byId.get(at)!);
    }
    // The walk ends at no parent, unless it came round again.
    const parent = at ? undefined : chain[Math.max(0, chain.length - PHOTO_MAX_GROUP_DEPTH)];
    settled.set(l.id, parent);
  }
  const effectiveParent = (l: PhotoLayer) => settled.get(l.id);
  const nodes = new Map<string, Node>(layers.map((l) => [l.id, { layer: l, children: [] }]));
  const roots: Node[] = [];
  for (const l of layers) {
    const p = effectiveParent(l);
    const node = nodes.get(l.id)!;
    if (p) nodes.get(p)!.children.push(node);
    else roots.push(node);
  }
  const out: PhotoLayer[] = [];
  const emit = (node: Node) => {
    for (const child of node.children) emit(child);
    const l = node.layer;
    const parent = effectiveParent(l);
    if (l.parent === parent) out.push(l);
    else {
      const { parent: _drop, ...rest } = l;
      void _drop;
      out.push(parent ? { ...rest, parent } : rest);
    }
  };
  for (const r of roots) emit(r);
  return out.length === layers.length && out.every((l, i) => l === layers[i])
    ? (layers as PhotoLayer[])
    : out;
}

/** The ids of a group's layers, all the way down, bottom first. */
export function descendantIds(layers: readonly PhotoLayer[], groupId: string): string[] {
  const inside = new Set([groupId]);
  const out: string[] = [];
  // Children sit below their group, so walking down from the group finds them all; a parent is
  // always above its children, so walking top-down collects nested ones too.
  for (let i = layers.length - 1; i >= 0; i--) {
    const l = layers[i]!;
    if (l.parent && inside.has(l.parent)) {
      inside.add(l.id);
      out.push(l.id);
    }
  }
  return out.reverse();
}

/** The layer's group, its group's group, and so on, nearest first. */
export function ancestorIds(layers: readonly PhotoLayer[], id: string): string[] {
  const byId = new Map(layers.map((l) => [l.id, l]));
  const out: string[] = [];
  let at = byId.get(id)?.parent;
  while (at && !out.includes(at)) {
    out.push(at);
    at = byId.get(at)?.parent;
  }
  return out;
}

/** Whether the layer shows: it and every group it is in are visible. */
export function isShown(layers: readonly PhotoLayer[], id: string): boolean {
  const byId = new Map(layers.map((l) => [l.id, l]));
  const layer = byId.get(id);
  if (!layer || layer.visible === false) return false;
  return ancestorIds(layers, id).every((g) => byId.get(g)?.visible !== false);
}

/** The layers of one container (the top level when `parent` is undefined), bottom first. */
export function siblingsOf(
  layers: readonly PhotoLayer[],
  parent: string | undefined,
): PhotoLayer[] {
  return layers.filter((l) => l.parent === parent);
}

/** The layer's depth: 0 at the top level. */
export function depthOf(layers: readonly PhotoLayer[], id: string): number {
  return ancestorIds(layers, id).length;
}

/** The layers top first, as the Layers tab lists them, with each one's depth; a collapsed group's
 *  descendants left out. */
export function listedLayers(
  layers: readonly PhotoLayer[],
): { layer: PhotoLayer; depth: number }[] {
  const out: { layer: PhotoLayer; depth: number }[] = [];
  const collapsed = new Set(
    layers.filter((l) => l.layerKind === 'group' && l.collapsed).map((l) => l.id),
  );
  for (let i = layers.length - 1; i >= 0; i--) {
    const l = layers[i]!;
    const ancestors = ancestorIds(layers, l.id);
    if (ancestors.some((a) => collapsed.has(a))) continue;
    out.push({ layer: l, depth: ancestors.length });
  }
  return out;
}

/** Where a layer's mask pixels sit in the photo: a linked mask (the default) at its pixel layer's
 *  offset (every other kind sits at the origin), an unlinked one at its own offset. Every path that
 *  reads or writes a mask (composite, GPU view, PSD export, reworking the size) places it here. */
export function maskOffsetOf(l: PhotoLayer): { x: number; y: number } {
  if (l.mask?.linked === false) return l.mask.offset ?? { x: 0, y: 0 };
  return l.layerKind === 'pixel' && l.offset ? l.offset : { x: 0, y: 0 };
}

/** Whether the layer, with its group's layers, may sit `depth` groups down: groups nest up to
 *  PHOTO_MAX_GROUP_DEPTH deep. */
export function fitsAtDepth(layers: readonly PhotoLayer[], id: string, depth: number): boolean {
  const kindOf = new Map(layers.map((l) => [l.id, l.layerKind]));
  const by = depth - depthOf(layers, id);
  // A group is itself one of the groups nested; any other layer only sits in them.
  return [id, ...descendantIds(layers, id)].every(
    (d) =>
      depthOf(layers, d) + by <=
      (kindOf.get(d) === 'group' ? PHOTO_MAX_GROUP_DEPTH - 1 : PHOTO_MAX_GROUP_DEPTH),
  );
}

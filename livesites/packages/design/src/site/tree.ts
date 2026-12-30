// A section's tree of nodes (docs/specs/030-site/site-model.md "Sections and nodes"): which tree it draws, and finding,
// counting and replacing nodes in one. Apart from edit.ts and render-html.ts, so parse.ts can read it without them.
import type { Site, SiteNode, SiteSection } from './types';

/** The tree a section draws: its component's when it shows one, else its own. */
export function sectionRoot(site: Pick<Site, 'components'>, section: SiteSection): SiteNode {
  if (section.componentId) {
    const c = site.components?.find((x) => x.id === section.componentId);
    if (c) return c.root;
  }
  return section.root;
}

export function findNode(root: SiteNode, id: string): SiteNode | undefined {
  if (root.id === id) return root;
  for (const c of root.children ?? []) {
    const hit = findNode(c, id);
    if (hit) return hit;
  }
  return undefined;
}

/** The nodes from the root to `id` (inclusive), or [] when it is not in the tree. */
export function nodePath(root: SiteNode, id: string): SiteNode[] {
  if (root.id === id) return [root];
  for (const c of root.children ?? []) {
    const p = nodePath(c, id);
    if (p.length) return [root, ...p];
  }
  return [];
}

/** The tree with `id`'s node replaced by `fn(node)` (null removes it). The same tree when nothing changed. */
export function mapNode(
  root: SiteNode,
  id: string,
  fn: (n: SiteNode) => SiteNode | null,
): SiteNode | null {
  if (root.id === id) return fn(root);
  if (!root.children) return root;
  let changed = false;
  const children: SiteNode[] = [];
  for (const c of root.children) {
    const next = mapNode(c, id, fn);
    if (next !== c) changed = true;
    if (next) children.push(next);
  }
  return changed ? { ...root, children } : root;
}

export function countNodes(node: SiteNode): number {
  return 1 + (node.children ?? []).reduce((s, c) => s + countNodes(c), 0);
}

/** Every node of a tree, depth first. */
export function* walkNodes(node: SiteNode): Generator<SiteNode> {
  yield node;
  for (const c of node.children ?? []) yield* walkNodes(c);
}

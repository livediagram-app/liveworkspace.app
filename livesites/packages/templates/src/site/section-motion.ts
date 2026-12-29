// Swap Layout and Shuffle keep a section's animations where its nodes survive (docs/specs/030-site/animation.md "The
// model"): the section's own goes with it, and each node's goes to the new layout's node of the same slot (its name),
// in order, so a cascading Items grid still cascades and a rising heading still rises. Pure.
import { MOTION_KEYS, type NodeProps, type SiteNode } from '@livesites/design/site';

type Motion = Pick<NodeProps, (typeof MOTION_KEYS)[number]>;

const motionOf = (n: SiteNode): Motion | null => {
  const out: Motion = {};
  for (const k of MOTION_KEYS)
    if (n.props[k] !== undefined) Object.assign(out, { [k]: n.props[k] });
  return Object.keys(out).length ? out : null;
};

/** `to` with `from`'s animations on the nodes that survive: the root's on the root, the rest by slot, in order. */
export function carryMotion(from: SiteNode, to: SiteNode): SiteNode {
  const bySlot = new Map<string, Motion[]>();
  const collect = (n: SiteNode) => {
    for (const c of n.children ?? []) {
      const m = motionOf(c);
      if (m && c.name) bySlot.set(c.name, [...(bySlot.get(c.name) ?? []), m]);
      collect(c);
    }
  };
  collect(from);
  const root = motionOf(from);
  if (!root && !bySlot.size) return to;
  const give = (n: SiteNode, m: Motion | null | undefined): SiteNode =>
    m && !motionOf(n) ? { ...n, props: { ...n.props, ...m } } : n;
  const walk = (n: SiteNode): SiteNode => {
    if (!n.children) return n;
    return {
      ...n,
      children: n.children.map((c) => walk(give(c, c.name ? bySlot.get(c.name)?.shift() : null))),
    };
  };
  return walk(give(to, root));
}

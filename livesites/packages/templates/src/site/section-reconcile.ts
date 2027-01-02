// A section built again from changed words, kept the same section (docs/specs/024-agents/site-for-agents.md
// "fill_section"): each part of the new tree takes the id of the part it is in the old one, matched by its role and
// place, and what a person set on it (its colours, its Phone settings, its animation) goes with it. What they set is
// told from what the layout gave it by building the layout from the section's own words first (`base`): where the
// section differs from that, it was changed by hand. Pure.
import type { NodeProps, SiteNode } from '@livesites/design/site';
import { SLOTS } from './section-kit';

const SLOT_NAMES: ReadonlySet<string> = new Set(
  Object.values(SLOTS).filter((s) => s !== SLOTS.items),
);

/** The props that are words, pictures and links: the fill's own when it changes them, never a person's styling. */
const CONTENT: ReadonlySet<string> = new Set([
  'text',
  'src',
  'alt',
  'link',
  'icon',
  'art',
  'mark',
  'placeholder',
  'fieldKind',
  'media',
  'video',
  'embed',
  'mediaHeight',
  'show',
  'shape',
  'focus',
  'bgSrc',
  'bgArt',
]);

const same = (a: unknown, b: unknown) =>
  a === b || (a !== undefined && b !== undefined && JSON.stringify(a) === JSON.stringify(b));

type Slots = Map<string, SiteNode[]>;
type Index = { own: Slots; items: { node: SiteNode; slots: Slots }[] };

/** A tree's parts by role: the section's own by slot in order, and each item's. */
function indexOf(root: SiteNode): Index {
  const out: Index = { own: new Map(), items: [] };
  const put = (slots: Slots, n: SiteNode) => slots.set(n.name!, [...(slots.get(n.name!) ?? []), n]);
  const walk = (n: SiteNode, slots: Slots, inItem: boolean) => {
    for (const c of n.children ?? []) {
      if (c.name === SLOTS.item && !inItem) {
        const item = { node: c, slots: new Map() as Slots };
        out.items.push(item);
        walk(c, item.slots, true);
        continue;
      }
      if (c.name && SLOT_NAMES.has(c.name)) put(slots, c);
      walk(c, slots, inItem);
    }
  };
  walk(root, out.own, false);
  return out;
}

const isPart = (n: SiteNode) => !!n.name && SLOT_NAMES.has(n.name);

/** Each node of `to` with the node of `from` it is, by `to`'s id. `item` says which of `from`'s items each of `to`'s
 *  is (null: none). A group or a rule is matched only inside matched groups, a group only when it holds a part both
 *  have, so no id lands on a different part. */
function pairs(
  from: SiteNode,
  to: SiteNode,
  item: (i: number) => number | null,
): Map<string, SiteNode> {
  const out = new Map<string, SiteNode>([[to.id, from]]);
  const used = new Set<string>([from.id]);
  const pair = (b: SiteNode, a: SiteNode | undefined) => {
    if (!a || used.has(a.id)) return;
    out.set(b.id, a);
    used.add(a.id);
  };
  const bySlot = (b: Slots, a: Slots) => {
    for (const [slot, nodes] of b) nodes.forEach((n, i) => pair(n, a.get(slot)?.[i]));
  };
  const old = indexOf(from);
  const now = indexOf(to);
  bySlot(now.own, old.own);
  now.items.forEach((b, i) => {
    const at = item(i);
    const a = at === null ? undefined : old.items[at];
    if (!a) return;
    pair(b.node, a.node);
    bySlot(b.slots, a.slots);
  });
  // The matched parts each group holds, by their ids in `from`.
  const holds = (n: SiteNode, idOf: (n: SiteNode) => string | undefined): Set<string> => {
    const ids = new Set<string>();
    const walk = (x: SiteNode) => {
      const id = isPart(x) ? idOf(x) : undefined;
      if (id) ids.add(id);
      for (const c of x.children ?? []) walk(c);
    };
    walk(n);
    return ids;
  };
  const hasParts = (n: SiteNode): boolean =>
    (n.children ?? []).some((c) => isPart(c) || hasParts(c));
  const walk = (b: SiteNode) => {
    const a = out.get(b.id);
    for (const c of b.children ?? []) {
      if (a && !isPart(c) && !out.has(c.id)) {
        const parts = c.children ? holds(c, (x) => out.get(x.id)?.id) : null;
        pair(
          c,
          (a.children ?? []).find((x) => {
            if (used.has(x.id) || isPart(x) || x.type !== c.type || x.name !== c.name) return false;
            if (!parts) return !x.children;
            const has = holds(x, (y) => y.id);
            // A group of no parts (a step's number and its line) is the next of its like.
            if (!hasParts(c)) return !!x.children && !has.size;
            return [...parts].some((id) => has.has(id));
          }),
        );
      }
      walk(c);
    }
  };
  walk(to);
  return out;
}

/** One prop bag settled from the three: a person's change stays, the fill's change wins over the layout's. */
function settled(
  old: NodeProps | undefined,
  base: NodeProps | undefined,
  built: NodeProps | undefined,
): NodeProps {
  const a = (old ?? {}) as Record<string, unknown>;
  const o = (base ?? {}) as Record<string, unknown>;
  const b = (built ?? {}) as Record<string, unknown>;
  const out: Record<string, unknown> = { ...b };
  for (const k of new Set([...Object.keys(a), ...Object.keys(o)])) {
    if (same(a[k], o[k])) continue;
    if (CONTENT.has(k) && !same(b[k], o[k])) continue;
    if (a[k] === undefined) delete out[k];
    else out[k] = a[k];
  }
  return out;
}

/** A node after its words or picture changed: the picture an old cut-out was made from, and a width's own words or
 *  picture, belonged to what was there before. */
export function afterFill(old: SiteNode, now: SiteNode): SiteNode {
  const was = old.props as Record<string, unknown>;
  const is = now.props as Record<string, unknown>;
  const changed = [...CONTENT].filter((k) => !same(was[k], is[k]));
  if (!changed.length) return now;
  const props = { ...now.props };
  if (changed.includes('src') && same(was.originalSrc, is.originalSrc)) delete props.originalSrc;
  if (props.shareSrc !== props.src) delete props.shareSrc;
  if (changed.includes('bgSrc') && same(was.bgOriginalSrc, is.bgOriginalSrc))
    delete props.bgOriginalSrc;
  if (!now.overrides) return { ...now, props };
  const overrides: NonNullable<SiteNode['overrides']> = {};
  for (const bp of ['tablet', 'phone'] as const) {
    const own = { ...now.overrides[bp] } as Record<string, unknown>;
    for (const k of changed) delete own[k];
    if (Object.keys(own).length) overrides[bp] = own;
  }
  const { overrides: _, ...rest } = now;
  return { ...rest, props, ...(Object.keys(overrides).length ? { overrides } : {}) };
}

/** `built` as the same section `old` is: its parts' ids, and what a person set on them. `base` is the layout built
 *  from `old`'s own words, and `from` says which of its items each of `built`'s is. */
export function reconcile(
  old: SiteNode,
  base: SiteNode,
  built: SiteNode,
  from: readonly (number | null)[],
): SiteNode {
  const item = (i: number) => from[i] ?? null;
  const oldOf = pairs(old, built, item);
  const baseOf = pairs(base, built, item);
  const kept = new Set([...pairs(old, base, (i) => i).keys()]);
  const make = (b: SiteNode): SiteNode | null => {
    const a = oldOf.get(b.id);
    const o = baseOf.get(b.id);
    // A part a person took away that the layout draws by itself stays away, unless the fill gives it.
    if (!a && o && isPart(b) && !b.children && !kept.has(o.id) && same(b.props, o.props))
      return null;
    const children = b.children?.map(make).filter((n): n is SiteNode => !!n);
    const next: SiteNode = { ...b, ...(children ? { children } : {}) };
    if (!a) return next;
    const overrides: NonNullable<SiteNode['overrides']> = {};
    for (const bp of ['tablet', 'phone'] as const) {
      const own = o
        ? settled(a.overrides?.[bp], o.overrides?.[bp], b.overrides?.[bp])
        : b.overrides?.[bp];
      if (own && Object.keys(own).length) overrides[bp] = own;
    }
    const { overrides: _, ...rest } = next;
    return afterFill(a, {
      ...rest,
      id: a.id,
      props: o ? settled(a.props, o.props, b.props) : b.props,
      ...(Object.keys(overrides).length ? { overrides } : {}),
    });
  };
  return make(built)!;
}

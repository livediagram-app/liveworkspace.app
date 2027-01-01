// What someone else changed in a site, put onto an older copy of it: an undo or redo snapshot (liveworkspace/docs/specs/
// 011-workbench/undo-with-others.md "Sites"). A change to a site carries it whole, and its steps name whole sections, so
// a snapshot that took it held the edits made here before it too, and Undo gave nothing back. Here the change is told
// against the site as everyone had it, and only that is applied: the theme and the settings field by field, pages,
// sections and components by id, and a section's tree node by node. Pure.
import { sameJsonValue } from '@liveworkspace/model-core/same-json-value';
import { slotsOf } from '@liveworkspace/model-core/three-copies';
import type { Site, SiteNode } from './types';

type Leave = (what: string, mine: unknown) => void;
type Bag = Record<string, unknown>;
type Merge = (
  mine: unknown,
  before: unknown,
  after: unknown,
  what: string,
  leave: Leave,
) => unknown;

// Each field on its own: theirs where they changed it, the older copy's otherwise. `deep` merges the fields it names.
function byField<T extends object>(
  mine: T,
  before: T,
  after: T,
  what: string,
  leave: Leave,
  deep: Readonly<Record<string, Merge>> = {},
): T {
  const [m, b, a] = [mine as Bag, before as Bag, after as Bag];
  const out: Bag = {};
  for (const key of new Set([...Object.keys(m), ...Object.keys(a)])) {
    const [x, y, z] = [m[key], b[key], a[key]];
    let value = x;
    if (!sameJsonValue(y, z)) {
      const merge = deep[key];
      if (merge && x && y && z) value = merge(x, y, z, `${what}.${key}`, leave);
      else {
        if (!sameJsonValue(x, y) && !sameJsonValue(x, z)) leave(`${what}.${key}`, x);
        value = z;
      }
    }
    if (value !== undefined) out[key] = value;
  }
  return out as T;
}

const fields: Merge = (m, b, a, what, leave) =>
  byField(m as object, b as object, a as object, what, leave);

type Nodes = Map<string, SiteNode>;
function nodesOf(root: SiteNode, into: Nodes = new Map()): Nodes {
  into.set(root.id, root);
  for (const child of root.children ?? []) nodesOf(child, into);
  return into;
}
// Which nodes there are and where, whatever they hold.
const shapeOf = (n: SiteNode): string => `${n.id}(${(n.children ?? []).map(shapeOf).join(',')})`;

// A node without the nodes in it.
function own(n: SiteNode): SiteNode {
  const { children, ...rest } = n;
  void children;
  return rest;
}

// A section's tree. Its nodes are where the one who added, removed or moved any left them; where both did, or the other
// has since edited one added here, as the other left them.
const tree = (mine: SiteNode, before: SiteNode, after: SiteNode, what: string, leave: Leave) => {
  const [m, b, a] = [nodesOf(mine), nodesOf(before), nodesOf(after)];
  const was = shapeOf(before);
  const edited = [...a].some(([id, n]) => {
    const old = b.get(id);
    return !m.has(id) && old && !sameJsonValue(own(n), own(old));
  });
  const theirs = shapeOf(after) !== was || edited;
  if (theirs && shapeOf(mine) !== was) leave(`${what}:shape`, shapeOf(mine));
  const built = (node: SiteNode): SiteNode => {
    const [x, y, z] = [m.get(node.id), b.get(node.id), a.get(node.id)];
    const deep = { props: fields, overrides: fields };
    const self =
      x && y && z ? byField(own(x), own(y), own(z), `${what}#${node.id}`, leave, deep) : own(node);
    return node.children ? { ...self, children: node.children.map(built) } : self;
  };
  return built(theirs ? after : mine);
};

// Pages, sections or components, by id.
function byId<T extends { id: string }>(
  mine: readonly T[],
  before: readonly T[],
  after: readonly T[],
  what: string,
  leave: Leave,
): T[] {
  const places = (list: readonly T[]) => {
    const at = new Map(before.map((x, i) => [x.id, i] as const));
    return list.map((x) => at.get(x.id) ?? -1);
  };
  const afterAt = places(after);
  const gone = new Set(after.map((x) => x.id));
  const wasBy = new Map(before.map((x) => [x.id, x] as const));
  for (const x of mine) {
    const was = wasBy.get(x.id);
    if (was && !gone.has(x.id) && !sameJsonValue(x, was)) leave(`${what}:${x.id}`, x);
  }
  return slotsOf(
    places(mine),
    afterAt,
    before.length,
    (i) => !sameJsonValue(after[i], before[afterAt[i]!]),
    () =>
      leave(
        `${what}:order`,
        mine.map((x) => x.id),
      ),
  ).map((s) => {
    const [m, b, a] = [mine[s.mine], before[s.before], after[s.after]];
    if (!m) {
      if (b) leave(`${what}:${b.id}`, null);
      return a!;
    }
    if (!b || !a || sameJsonValue(b, a)) return m;
    return byField(m, b, a, `${what}:${m.id}`, leave, { root: tree as Merge });
  });
}

/** `mine`, an older copy of the site, with what changed between `before` and `after`. `leave` is told of each part both
 *  changed, which is theirs now. */
export function siteWithChange(mine: Site, before: Site, after: Site, leave: Leave): Site {
  const pages = byId(mine.pages, before.pages, after.pages, 'pages', leave);
  const at = new Set(pages.map((p) => p.id));
  const sections = byId(mine.sections, before.sections, after.sections, 'sections', leave).filter(
    // As mergeSite: a section whose page is gone goes with it.
    (s) => s.pageId.startsWith('@') || at.has(s.pageId),
  );
  const components = byId(
    mine.components ?? [],
    before.components ?? [],
    after.components ?? [],
    'components',
    leave,
  );
  const { components: _mine, ...rest } = mine;
  void _mine;
  return {
    ...rest,
    settings: byField(mine.settings, before.settings, after.settings, 'settings', leave),
    theme: byField(mine.theme, before.theme, after.theme, 'theme', leave),
    pages: pages.length ? pages : after.pages,
    sections,
    ...(mine.components || components.length ? { components } : {}),
  };
}

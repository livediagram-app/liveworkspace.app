// The list inside an item (docs/specs/030-site/section-library.md "Items", a plan's features): its points, each a row
// (a tick and its words) or its words alone. Read from the item's own tree, so a layout's own row for a point, and a
// person's styling of it, is what a new point copies.
import type { SectionKind, SiteLink, SiteNode } from '@livesites/design/site';
import { SLOTS } from './section-kit';
import type { ItemLimits } from './section-items';

const hasPoint = (n: SiteNode): boolean =>
  n.name === SLOTS.itemPoint || (n.children ?? []).some(hasPoint);

/** An item's points: the node holding one row per point, and each row in order. Null when it has none. */
export function pointRows(item: SiteNode): { holder: SiteNode; rows: SiteNode[] } | null {
  const paths: SiteNode[][] = [];
  const walk = (n: SiteNode, path: SiteNode[]) => {
    const here = [...path, n];
    if (n.name === SLOTS.itemPoint) paths.push(here);
    for (const c of n.children ?? []) walk(c, here);
  };
  walk(item, []);
  if (!paths.length) return null;
  // The points' common parent, or with one point the parent of its row (a tick and its words) when it has one.
  let holder: SiteNode;
  if (paths.length > 1) {
    let d = 0;
    while (paths.every((p) => p[d] && p[d] === paths[0]![d])) d++;
    holder = paths[0]![d - 1]!;
  } else {
    const p = paths[0]!;
    const parent = p[p.length - 2] ?? p[0]!;
    holder = (parent.children?.length ?? 0) > 1 && p.length >= 3 ? p[p.length - 3]! : parent;
  }
  const rows = (holder.children ?? []).filter(hasPoint);
  return rows.length ? { holder, rows } : null;
}

/** What a kind's points are, one and many, lower case ("feature", "features"). */
const POINT_NOUNS: Partial<Record<SectionKind, [string, string]>> = {
  pricing: ['feature', 'features'],
  footer: ['link', 'links'],
};

export const pointNoun = (kind: SectionKind): [string, string] =>
  POINT_NOUNS[kind] ?? ['point', 'points'];

/** An item's fewest and most points: room for a short list, never a gigantic one. */
export const POINT_LIMITS: ItemLimits = { min: 1, max: 12 };

/** The words a new point starts with. */
export const NEW_POINT = 'Another thing it includes';
/** The words a footer column's new link starts with. */
export const NEW_LINK = 'New Link';

/** The words a kind's new point starts with. */
export const newPointWords = (kind: SectionKind) => (kind === 'footer' ? NEW_LINK : NEW_POINT);

/** A point's row set to `words`: its Item Point's text. With `link` given, a link point goes there (null: nowhere). */
export function setPointWords(row: SiteNode, words: string, link?: SiteLink | null): SiteNode {
  if (row.name === SLOTS.itemPoint) {
    const props = { ...row.props, text: words };
    if (link === null) delete props.link;
    else if (link) props.link = link;
    return { ...row, props };
  }
  return row.children
    ? { ...row, children: row.children.map((c) => setPointWords(c, words, link)) }
    : row;
}

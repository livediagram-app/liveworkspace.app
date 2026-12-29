// A footer column made before its lines were links (docs/specs/030-site/site-model.md "Limits"; section-library.md
// "A footer column's lines are links"): its lines were one Item Text. Read as an Item Lines stack of one unlinked Item
// Point link per line, in the Item Text's style, colour and alignment, so nothing is lost and the page reads as
// before. The new ids are made from the Item Text's, so every reader of the same stored site gets the same tree.
// The slot names are the Section Library's (`@livesites/templates` section-kit.ts `SLOTS`).
import { SITE_LIMITS, type NodeProps, type SiteNode } from './types';

const ITEM = 'Item';
const ITEM_TEXT = 'Item Text';
const ITEM_POINT = 'Item Point';
/** The stack holding a footer column's lines. */
export const ITEM_LINES = 'Item Lines';
const KEPT = 'Kept From Another Layout';
const ID_MAX = 64;

const count = (n: SiteNode): number => 1 + (n.children ?? []).reduce((s, c) => s + count(c), 0);
const ids = (n: SiteNode, out: Set<string>): Set<string> => {
  out.add(n.id);
  for (const c of n.children ?? []) ids(c, out);
  return out;
};

/** The Item Text's lines as an Item Lines stack, or null when it has no line. */
function linesOf(text: SiteNode, taken: Set<string>): SiteNode | null {
  const lines = (text.props.text ?? '')
    .split('\n')
    .map((l) => l.trim())
    .filter(Boolean);
  if (!lines.length) return null;
  const p = text.props;
  const align = p.textAlign === 'center' ? 'center' : p.textAlign === 'end' ? 'end' : undefined;
  // `<id>l0`, `<id>l1` ...; one already used takes the next free `<id>l0-1`, the same on every read.
  const idFor = (i: number) => {
    const base = `${text.id.slice(0, ID_MAX - 8)}l${i}`;
    let id = base;
    for (let k = 1; taken.has(id); k++) id = `${base}-${k}`;
    taken.add(id);
    return id;
  };
  const lineProps: NodeProps = {
    textStyle: p.textStyle ?? 'small',
    variant: 'ghost',
    ...(p.textAlign ? { textAlign: p.textAlign } : {}),
  };
  const stackProps: NodeProps = {
    direction: 'column',
    gap: 'xs',
    ...(p.color ? { color: p.color } : {}),
    ...(align ? { align } : {}),
    ...(p.hidden ? { hidden: true } : {}),
  };
  return {
    id: text.id,
    type: 'stack',
    name: ITEM_LINES,
    props: stackProps,
    ...(text.overrides ? { overrides: text.overrides } : {}),
    children: lines.map((words, i) => ({
      id: idFor(i),
      type: 'link' as const,
      name: ITEM_POINT,
      props: { text: words, ...lineProps },
    })),
  };
}

/** A footer section's tree with every column's Item Text read as its lines. The same tree when there is none, or when
 *  the lines would take it past the node limit. */
export function footerLines(root: SiteNode): SiteNode {
  let taken: Set<string> | null = null;
  let room = SITE_LIMITS.nodes - count(root);
  const walk = (n: SiteNode, inItem: boolean): SiteNode => {
    if (!n.children || n.name === KEPT) return n;
    const item = inItem || n.name === ITEM;
    let changed = false;
    const children = n.children.map((c) => {
      if (item && c.type === 'text' && c.name === ITEM_TEXT) {
        taken ??= ids(root, new Set());
        const lines = linesOf(c, taken);
        const more = lines ? (lines.children?.length ?? 0) : 0;
        if (!lines || more > room) return c;
        room -= more;
        changed = true;
        return lines;
      }
      const next = walk(c, item);
      if (next !== c) changed = true;
      return next;
    });
    return changed ? { ...n, children } : n;
  };
  return walk(root, false);
}

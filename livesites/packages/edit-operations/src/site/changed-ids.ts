// The node ids a fill_section changed (docs/specs/024-agents/site-for-agents.md "fill_section"): every part still there
// keeps its id, so what is said is the parts that are new, by the ids they can now be named by, and those gone.
import type { SiteNode } from '@livesites/design/site';
import { KEPT_GROUP, SLOTS } from '@livesites/templates/site';

const NAMES: Readonly<Record<string, string>> = {
  [SLOTS.eyebrow]: 'eyebrow',
  [SLOTS.heading]: 'heading',
  [SLOTS.body]: 'body',
  [SLOTS.note]: 'note',
  [SLOTS.brand]: 'brand',
  [SLOTS.image]: 'image',
  [SLOTS.button]: 'button',
  [SLOTS.field]: 'field',
  [SLOTS.item]: 'item',
};

/** Each of a section's own parts and items by id, as a line names it ("item 3"), what is kept hidden apart. */
function partsOf(root: SiteNode): Map<string, string> {
  const out = new Map<string, string>();
  let items = 0;
  const walk = (n: SiteNode) => {
    for (const c of n.children ?? []) {
      if (c.name === KEPT_GROUP) continue;
      const name = c.name ? NAMES[c.name] : undefined;
      if (name) out.set(c.id, name === 'item' ? `item ${++items}` : name);
      if (name !== 'item') walk(c);
    }
  };
  walk(root);
  return out;
}

export function changedIds(before: SiteNode, after: SiteNode): string {
  const was = partsOf(before);
  const now = partsOf(after);
  const list = (of: Map<string, string>, not: Map<string, string>) =>
    [...of].flatMap(([id, name]) => (not.has(id) ? [] : [`${name} ${id}`])).join(', ');
  const added = list(now, was);
  const gone = list(was, now);
  return `${added ? `; new: ${added}` : ''}${gone ? `; gone: ${gone}` : ''}`;
}

// Every paragraph and button a section has, laid out where its layout puts the first (docs/specs/030-site/
// section-library.md "Items", Paragraphs and Buttons). A variant draws one Body and a row of buttons; wrapped round
// its build, this sets the section's other paragraphs straight after its Body (each a copy of it) and its buttons
// past the ones it drew after its last (each a copy of that), so Swap Layout and Shuffle keep them all in place.
// What a layout has no room for stays in the content, and section-keep.ts keeps it hidden.
import {
  cloneTree,
  mapNode,
  nodePath,
  type SectionKind,
  type SiteNode,
} from '@livesites/design/site';
import { SLOTS } from './section-kit';
import type { SectionContent } from './section-content';
import { withLook } from './section-look';
import { KEPT_GROUP } from './section-keep';
import type { SectionVariant } from './section-variant';

/** The most paragraphs a section lays out (a footer's fewer: its words are a line under the brand). */
export const MOST_PARAGRAPHS = 6;
const MOST_PARAGRAPHS_BY_KIND: Partial<Record<SectionKind, number>> = { footer: 2 };
/** The most buttons a layout that sets a row of two lays out. One that draws one holds one. */
export const MOST_BUTTONS = 3;

export function mostParagraphs(kind: SectionKind): number {
  return MOST_PARAGRAPHS_BY_KIND[kind] ?? MOST_PARAGRAPHS;
}

/** A section's own nodes in `slot`, in page order: not an item's or a field's, nor what Swap Layout keeps hidden. */
export function ownSlotNodes(root: SiteNode, slot: string): SiteNode[] {
  const out: SiteNode[] = [];
  const walk = (n: SiteNode) => {
    for (const c of n.children ?? []) {
      if (c.name === KEPT_GROUP || c.name === SLOTS.item || c.name === SLOTS.field) continue;
      if (c.name === slot) out.push(c);
      else walk(c);
    }
  };
  walk(root);
  return out;
}

/** `root` with `fn` run on the siblings of the node `id` (a copy of its parent's children, and its place among them).
 *  The same tree when no node inside it has that id. */
export function editSiblings(
  root: SiteNode,
  id: string,
  fn: (siblings: SiteNode[], at: number) => void,
): SiteNode {
  const parent = nodePath(root, id).at(-2);
  if (!parent) return root;
  const children = [...parent.children!];
  fn(
    children,
    children.findIndex((c) => c.id === id),
  );
  return mapNode(root, parent.id, (p) => ({ ...p, children })) ?? root;
}

/** A built section with the content's other paragraphs and buttons laid out after the first and the last drawn. */
export function layOutMore(kind: SectionKind, root: SiteNode, content: SectionContent): SiteNode {
  let out = root;
  const more = (content.moreBody ?? []).filter(Boolean).slice(0, mostParagraphs(kind) - 1);
  const body = more.length ? ownSlotNodes(out, SLOTS.body)[0] : undefined;
  if (body) {
    const made = more.map((text) => ({ ...cloneTree(body), props: { ...body.props, text } }));
    out = editSiblings(out, body.id, (all, at) => all.splice(at + 1, 0, ...made));
  }
  const wanted = (content.buttons ?? []).filter((b) => b.text).slice(0, MOST_BUTTONS);
  const drawn = ownSlotNodes(out, SLOTS.button);
  // Only a layout that sets a row of two has room for a third: one that draws one holds one.
  if (drawn.length >= 2 && wanted.length > drawn.length) {
    const last = drawn[drawn.length - 1]!;
    const made = wanted.slice(drawn.length).map((b) => {
      const { link: _gone, ...props } = last.props;
      return {
        ...cloneTree(last),
        props: { ...props, text: b.text, ...(b.link ? { link: b.link } : {}) },
      };
    });
    out = editSiblings(out, last.id, (all, at) => all.splice(at + 1, 0, ...made));
  }
  return out;
}

/** A variant whose build lays out every paragraph and button, and wears the section's own look. */
export function withMore(v: SectionVariant): SectionVariant {
  const build = v.build;
  return { ...v, build: (c) => withLook(v.kind, layOutMore(v.kind, build(c), c), c.look) };
}

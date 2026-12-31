// A section's look that is its own and not its layout's (docs/specs/030-site/section-library.md "Swap Layout"): kept on
// the section's root whichever layout draws it, so a swap, a shuffle, a rebuild and an agent's fill all carry it.
import type { NodeProps, SectionKind, SiteNode } from '@livesites/design/site';

/** Each kind's own, by the root's props. */
const LOOK_KEYS: Partial<Record<SectionKind, readonly (keyof NodeProps)[]>> = {
  header: ['sticky'],
  features: ['details', 'pictures'],
  work: ['pictures'],
  gallery: ['pictures'],
  hero: ['pictures'],
};

export type SectionLook = Pick<NodeProps, 'sticky' | 'details' | 'pictures'>;

const EVERY = [...new Set(Object.values(LOOK_KEYS).flat())];

const pick = (from: NodeProps, keys: readonly (keyof NodeProps)[]): SectionLook =>
  Object.fromEntries(keys.flatMap((k) => (from[k] === undefined ? [] : [[k, from[k]]])));

/** What a new section of a kind starts with: a project's picture is shown whole. */
export const NEW_LOOK: Partial<Record<SectionKind, SectionLook>> = {
  work: { pictures: { show: 'whole' } },
};

/** The look a section's root holds, or undefined for none. */
export function lookOf(root: SiteNode): SectionLook | undefined {
  const look = pick(root.props, EVERY);
  return Object.keys(look).length ? look : undefined;
}

/** A freshly built layout wearing the look its content carries. */
export function withLook(
  kind: SectionKind,
  root: SiteNode,
  look: SectionLook | undefined,
): SiteNode {
  const own = look && pick(look, LOOK_KEYS[kind] ?? []);
  return own && Object.keys(own).length ? { ...root, props: { ...root.props, ...own } } : root;
}

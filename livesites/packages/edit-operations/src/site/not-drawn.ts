// What a change was given that a layout has no place for (docs/specs/024-agents/site-for-agents.md "What a layout can't
// draw is said"): read from the layout itself, built with that content, so a new layout or part needs no list here.
import { drawsItemLinks, isLinkableItem, nodePath } from '@livesites/design/site';
import type { SectionKind, SiteNode } from '@livesites/design/site';
import {
  extractContent,
  leftoverContent,
  type SectionContent,
  type SectionLook,
  type SectionVariant,
} from '@livesites/templates/site';

const ITEM_PARTS = [
  'title',
  'subtitle',
  'text',
  'meta',
  'image',
  'icon',
  'points',
  'button',
  'link',
] as const;

/** What `variant` leaves out of `given`, as the end of a change's line; empty when it draws all of it. */
export function notDrawn(variant: SectionVariant | undefined, given: SectionContent): string {
  if (!variant) return '';
  const shown = extractContent(variant.build(given));
  const { items: more, ...left } = leftoverContent(given, shown);
  // Its own look, where its kind has none such (a Text section's details).
  const looks = Object.keys(given.look ?? {}).filter(
    (k) => shown.look?.[k as keyof SectionLook] === undefined,
  );
  const parts: string[] = [...Object.keys(left), ...looks];
  const drawn = shown.items ?? [];
  const missing = ITEM_PARTS.filter((part) =>
    given.items?.some((item, i) => {
      const seen = drawn[i];
      // An item past the layout's room is counted below, not picked over part by part.
      if (!seen) return false;
      // An item may hold a link its kind never draws, and a footer column draws its text as its lines.
      if (part === 'link') return !!item.link && !drawsItemLinks(variant.kind);
      if (part === 'text' && seen.points) return false;
      const v = item[part];
      return !!v && !(Array.isArray(v) && !v.length) && seen[part] === undefined;
    }),
  );
  if (missing.length) parts.push(`items' ${missing.join(', ')}`);
  if (more?.length) parts.push(`${more.length} of its items`);
  if (!parts.length) return '';
  const instead =
    missing.includes('button') && drawsItemLinks(variant.kind)
      ? ' (give a project link instead)'
      : '';
  return `; ${variant.id} does not draw: ${parts.join('; ')}${instead}`;
}

/** Said when a link is set on a node that draws none: only a button, a link and a Work section's project do. */
export function linkNotDrawn(kind: SectionKind, root: SiteNode, node: SiteNode): string {
  if (node.type === 'button' || node.type === 'link' || isLinkableItem(kind, node)) return '';
  const item = nodePath(root, node.id).findLast((n) => isLinkableItem(kind, n));
  return `; a ${node.type} here draws no link${item ? `: set it on the project (node ${item.id})` : ''}`;
}

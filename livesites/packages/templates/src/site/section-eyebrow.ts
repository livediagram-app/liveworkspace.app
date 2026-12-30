// A section's eyebrow, the small line over its heading, is optional (docs/specs/030-site/section-library.md
// "Content", Eyebrow): a section has one only where it says something the heading does not (a date, a time and place,
// a category, a step). One without can be given one back: Add Eyebrow sets a new Eyebrow just before the section's
// heading, drawn as the section's own layout draws its eyebrow (its colour on an accent band, its alignment when
// centred), so it reads as if the layout had always had it.
import {
  isConnectedKind,
  sectionRoot,
  siteNodeId,
  updateSectionTree,
  type Site,
  type SiteNode,
} from '@livesites/design/site';
import { SLOTS, node } from './section-kit';
import { extractContent } from './section-content';
import { sectionVariant } from './section-library';
import { ownSlotNodes } from './section-more';

/** The words a new eyebrow starts with, selected to be written over. */
export const NEW_EYEBROW = 'Eyebrow';

/** The section's heading an eyebrow would sit over, when it has a heading and no eyebrow; else null. */
export function eyebrowPlace(root: SiteNode): SiteNode | null {
  if (ownSlotNodes(root, SLOTS.eyebrow).length) return null;
  return ownSlotNodes(root, SLOTS.heading)[0] ?? null;
}

/** Whether Add Eyebrow can give the section one: not connected, with a heading and no eyebrow yet. */
export function canAddEyebrow(site: Site, sectionId: string): boolean {
  const section = site.sections.find((s) => s.id === sectionId);
  if (!section || isConnectedKind(section.kind)) return false;
  return !!eyebrowPlace(sectionRoot(site, section));
}

/** The eyebrow the section's own layout would draw, else the library's plain one (accent words). */
function eyebrowLike(variantId: string | undefined, root: SiteNode): SiteNode {
  const variant = variantId ? sectionVariant(variantId) : undefined;
  const built = variant?.build({ ...extractContent(root), eyebrow: NEW_EYEBROW });
  const drawn = built ? ownSlotNodes(built, SLOTS.eyebrow)[0] : undefined;
  if (drawn) return { ...drawn, props: { ...drawn.props, text: NEW_EYEBROW } };
  return node('text', SLOTS.eyebrow, {
    text: NEW_EYEBROW,
    textStyle: 'eyebrow',
    color: { token: 'accent' },
  });
}

/** A new eyebrow set just before the section's heading; `id` names it, so a caller can select it. Unchanged (and a
 *  null id) where the section cannot take one. */
export function addSectionEyebrow(
  site: Site,
  sectionId: string,
  opts: { id?: string } = {},
): { site: Site; id: string | null } {
  const section = site.sections.find((s) => s.id === sectionId);
  if (!section || !canAddEyebrow(site, sectionId)) return { site, id: null };
  const root = sectionRoot(site, section);
  const heading = eyebrowPlace(root)!;
  const id = opts.id ?? siteNodeId();
  const made: SiteNode = { ...eyebrowLike(section.variant, root), id };
  const next = updateSectionTree(site, sectionId, (tree) => {
    const put = (n: SiteNode): SiteNode => {
      const at = n.children?.findIndex((c) => c.id === heading.id) ?? -1;
      if (at >= 0) {
        const children = [...n.children!];
        children.splice(at, 0, made);
        return { ...n, children };
      }
      if (!n.children) return n;
      const children = n.children.map(put);
      return children.some((c, i) => c !== n.children![i]) ? { ...n, children } : n;
    };
    return put(tree);
  });
  return { site: next, id };
}

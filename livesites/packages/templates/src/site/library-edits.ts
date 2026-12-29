// The Section Library's edits to a site (docs/specs/030-site/section-library.md): Swap Layout on a section (a
// component's on every page that shows it), and the words a new header or footer keeps. Pure; the editor's section
// toolbar and Section Library panel and agents' change_site share them (docs/specs/024-agents/site-for-agents.md).
import {
  SITE_FOOTER,
  SITE_HEADER,
  replaceSection,
  sectionRoot,
  updateSectionTree,
  type SectionKind,
  type Site,
} from '@livesites/design/site';
import { extractContent, type SectionContent } from './section-content';
import { swapLayout } from './section-library';

/** The section laid out as its kind's next variant, or `variantId`, its words and pictures kept. A section showing a
 *  component swaps the component's tree, so every page that shows it changes. The same site when it cannot swap. */
export function swapSectionLayout(site: Site, sectionId: string, variantId?: string): Site {
  const section = site.sections.find((x) => x.id === sectionId);
  if (!section) return site;
  if (section.componentId) {
    // A component's sections share one tree: the layout changes on every page that shows it.
    let variant = section.variant;
    const next = updateSectionTree(site, sectionId, (root) => {
      const out = swapLayout({ ...section, root }, variantId);
      variant = out?.variant;
      return out?.root ?? root;
    });
    if (next === site) return site;
    return {
      ...next,
      sections: next.sections.map((x) =>
        x.componentId === section.componentId ? { ...x, variant } : x,
      ),
    };
  }
  const out = swapLayout(section, variantId);
  return out ? replaceSection(site, sectionId, out) : site;
}

/** A new header or footer keeps the words of the site's own: its content, read from its tree. A site with none
 *  gives its name and no buttons, so a new header never links to a page the site doesn't have. */
export function chromeContent(site: Site, kind: SectionKind): SectionContent | undefined {
  if (kind !== 'header' && kind !== 'footer') return undefined;
  const slot = kind === 'header' ? SITE_HEADER : SITE_FOOTER;
  const own = site.sections.find((s) => s.pageId === slot);
  return own ? extractContent(sectionRoot(site, own)) : { brand: site.settings.name, buttons: [] };
}

// One Display heading a page (docs/specs/030-site/theme-studio.md "One big heading a page"): a section new to a page
// that has its Display heading already takes Heading 1 for its own. A person or an agent may still set any heading to
// Display by hand; nothing on a page is changed but the section arriving.
import { hiddenEverywhere } from './render-css';
import { sectionRoot } from './tree';
import { isChromeSlot, type Site, type SiteNode, type SiteSection } from './types';

const isDisplay = (n: SiteNode) => n.type === 'text' && n.props.textStyle === 'display';

const showsDisplay = (n: SiteNode): boolean =>
  !hiddenEverywhere(n) && (isDisplay(n) || (n.children ?? []).some(showsDisplay));

const toHeading1 = (n: SiteNode): SiteNode => {
  const own = isDisplay(n) ? { ...n, props: { ...n.props, textStyle: 'h1' as const } } : n;
  return own.children ? { ...own, children: own.children.map(toHeading1) } : own;
};

/** `section` as it joins its page: its Display headings as Heading 1 where another of the page's sections shows one.
 *  The same section on a page with none, for the header and footer, and for a component's use (its tree is shared). */
export function withOneDisplay(
  site: Pick<Site, 'sections' | 'components'>,
  section: SiteSection,
): SiteSection {
  if (isChromeSlot(section.pageId) || section.componentId || !showsDisplay(section.root))
    return section;
  const taken = site.sections.some(
    (s) => s.pageId === section.pageId && s.id !== section.id && showsDisplay(sectionRoot(site, s)),
  );
  return taken ? { ...section, root: toHeading1(section.root) } : section;
}

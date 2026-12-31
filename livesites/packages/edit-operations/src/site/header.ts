// A `set_header` change (docs/specs/024-agents/site-for-agents.md "set_header"): the Design panel's When Scrolling.
import {
  SITE_HEADER,
  sectionRoot,
  setNodeProps,
  stuckHeight,
  type Site,
} from '@livesites/design/site';
import type { SiteChange } from '@livesites/api-schema';
import { SiteRefused } from './refused';

export function headerAfter(
  site: Site,
  c: Extract<SiteChange, { op: 'set_header' }>,
): { site: Site; line: string } {
  if (typeof c.sticky !== 'boolean')
    throw new SiteRefused(
      'invalid_change',
      'set_header takes sticky: true (it stays in view as visitors scroll) or false (it scrolls away).',
    );
  const header = site.sections.find((s) => s.pageId === SITE_HEADER);
  if (!header)
    throw new SiteRefused(
      'section_unknown',
      'This site has no header: add one with add_section of a header variant.',
    );
  const root = sectionRoot(site, header);
  const next = setNodeProps(site, header.id, root.id, 'desktop', {
    sticky: c.sticky || undefined,
  });
  const height = stuckHeight(root, 'desktop');
  return {
    site: next,
    line: `~ header: ${c.sticky ? `stays in view on every page, ${height} px tall once scrolled` : 'scrolls away with the page'}`,
  };
}

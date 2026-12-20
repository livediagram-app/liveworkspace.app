// Naming a site's parts in a change (docs/specs/024-agents/site-for-agents.md "change_site" Naming): a page by id,
// route, place or title, a section by id or `header`/`footer`, a node by id; `@new` the latest one this call added.
// An unknown one is a refusal that names what is there.
import {
  SITE_FOOTER,
  SITE_HEADER,
  findNode,
  sectionRoot,
  type Site,
  type SiteNode,
  type SitePage,
  type SiteSection,
} from '@livesite/design/site';
import type { SitePageRef } from '@livesite/api-schema';
import { SiteRefused } from './refused';

/** What `@new` names: the page and the section this call added last. */
export type Added = { page: string | null; section: string | null };

export const NEW_REF = '@new';

const pageList = (site: Site) =>
  site.pages
    .slice(0, 12)
    .map((p, i) => `${i + 1} ${p.route} "${p.title}" (${p.id})`)
    .join(', ') + (site.pages.length > 12 ? `, and ${site.pages.length - 12} more` : '');

export function pageOf(site: Site, ref: SitePageRef | undefined, added: Added): SitePage {
  if (ref === undefined || ref === '')
    throw new SiteRefused('invalid_change', 'Name the page: its id, route, place or title.');
  const text = String(ref).trim();
  const id = text === NEW_REF ? added.page : null;
  if (text === NEW_REF && !id)
    throw new SiteRefused('page_unknown', 'No page was added before this change.');
  const hit =
    site.pages.find((p) => p.id === (id ?? text)) ??
    site.pages.find((p) => p.route === text) ??
    (/^\d+$/.test(text) ? site.pages[Number(text) - 1] : undefined) ??
    site.pages.find((p) => p.title.trim().toLowerCase() === text.toLowerCase());
  if (!hit)
    throw new SiteRefused(
      'page_unknown',
      `No page "${text}" on this site. Pages: ${pageList(site)}.`,
    );
  return hit;
}

const sectionLine = (site: Site, s: SiteSection) => {
  const where =
    s.pageId === SITE_HEADER
      ? 'header'
      : s.pageId === SITE_FOOTER
        ? 'footer'
        : (site.pages.find((p) => p.id === s.pageId)?.route ?? '?');
  return `${s.id} ${s.variant ?? s.kind} on ${where}`;
};

export function sectionOf(site: Site, ref: string | undefined, added: Added): SiteSection {
  if (!ref) throw new SiteRefused('invalid_change', 'Name the section: its id, header or footer.');
  const text = ref.trim();
  const id = text === NEW_REF ? added.section : text;
  if (text === NEW_REF && !id)
    throw new SiteRefused('section_unknown', 'No section was added before this change.');
  const lower = text.toLowerCase();
  const hit =
    site.sections.find((s) => s.id === id) ??
    (lower === 'header' ? site.sections.find((s) => s.pageId === SITE_HEADER) : undefined) ??
    (lower === 'footer' ? site.sections.find((s) => s.pageId === SITE_FOOTER) : undefined);
  if (!hit) {
    const some = site.sections.slice(0, 16).map((s) => sectionLine(site, s));
    throw new SiteRefused(
      'section_unknown',
      `No section "${text}" on this site. Sections: ${some.join(', ')}${
        site.sections.length > 16
          ? `, and ${site.sections.length - 16} more (read the site view)`
          : ''
      }.`,
    );
  }
  return hit;
}

/** The node `id` in the tree a section's edits land on (its component's when it shows one). */
export function nodeOf(site: Site, section: SiteSection, id: string | undefined): SiteNode {
  const root = sectionRoot(site, section);
  const hit = id ? findNode(root, id.trim()) : undefined;
  if (!hit)
    throw new SiteRefused(
      'node_unknown',
      `No node "${id ?? ''}" in section ${section.id}. Read it with the site view's ref "${section.id}" for its node ids.`,
    );
  return hit;
}

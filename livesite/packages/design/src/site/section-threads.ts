// Comments on a section (docs/specs/030-site/section-comments.md): a section's thread lives on a thread host, an
// `annotation` element on the site tab whose id is the section's (`section-thread-<sectionId>`), whose `siteAnchor`
// names the section and its page, and whose `commentThread` is the thread every element thread is. Never drawn,
// never undone, never published. Pure; type imports only, so the comments model can use it without a module cycle.
import type { Element } from '../element-union';
import type { CommentThread } from '../comments';
import { SITE_FOOTER, SITE_HEADER, type Site, type SiteSection } from './types';

/** What a thread host points at: the section, and the page it was on when the thread was started. */
export type SectionAnchor = { pageId: string; sectionId: string };

export const SECTION_THREAD_PREFIX = 'section-thread-';
/** A host's fixed size, an annotation's marker: it is never drawn, but every element has a box. */
const HOST_SIZE = 44;

/** The id of the host of `sectionId`'s thread: found from the section alone, before the host exists. */
export function sectionThreadId(sectionId: string): string {
  return `${SECTION_THREAD_PREFIX}${sectionId}`;
}

/** The section a host id names, or null for any other id. */
export function sectionOfThreadId(id: string): string | null {
  if (!id.startsWith(SECTION_THREAD_PREFIX)) return null;
  const sectionId = id.slice(SECTION_THREAD_PREFIX.length);
  return sectionId.length > 0 ? sectionId : null;
}

function anchorOf(el: unknown): SectionAnchor | null {
  const a = (el as { siteAnchor?: unknown }).siteAnchor;
  if (typeof a !== 'object' || a === null) return null;
  const { pageId, sectionId } = a as Record<string, unknown>;
  if (typeof pageId !== 'string' || typeof sectionId !== 'string') return null;
  return { pageId, sectionId };
}

export type SectionThreadHost = Element & {
  type: 'annotation';
  siteAnchor: SectionAnchor;
  label?: string;
  commentThread?: CommentThread;
};

/** Whether `el` is a section thread host: an annotation with its section's id and anchor. */
export function isSectionThreadHost(el: Element | null | undefined): el is SectionThreadHost {
  if (!el || el.type !== 'annotation') return false;
  const anchor = anchorOf(el);
  return anchor !== null && el.id === sectionThreadId(anchor.sectionId);
}

/** A host's anchor (the section and its page). */
export function sectionAnchorOf(el: SectionThreadHost): SectionAnchor {
  return anchorOf(el)!;
}

/** Whether a section is the site's header or footer, drawn on every page. */
export function isChromeSection(section: Pick<SiteSection, 'pageId'>): boolean {
  return section.pageId === SITE_HEADER || section.pageId === SITE_FOOTER;
}

/** How a list with no canvas names a section's thread: "Hero on Home"; the header and footer by themselves. */
export function sectionThreadLabel(
  site: Site,
  section: Pick<SiteSection, 'pageId'>,
  kindLabel: string,
): string {
  if (isChromeSection(section)) return kindLabel;
  const page = site.pages.find((p) => p.id === section.pageId);
  return page ? `${kindLabel} on ${page.title || 'Untitled Page'}` : kindLabel;
}

/**
 * A new, empty host for the section `sectionId` of `site`, or null when the site has no such section. `pageId` is
 * where it is started: a section's own page, or for the header or footer the page it was opened on.
 */
export function newSectionThreadHost(
  site: Site,
  sectionId: string,
  kindLabel: (kind: SiteSection['kind']) => string,
  pageId?: string,
): SectionThreadHost | null {
  const section = site.sections.find((s) => s.id === sectionId);
  if (!section) return null;
  const onPage = isChromeSection(section)
    ? (pageId ?? site.pages[0]?.id ?? section.pageId)
    : section.pageId;
  return {
    id: sectionThreadId(sectionId),
    type: 'annotation',
    x: 0,
    y: 0,
    width: HOST_SIZE,
    height: HOST_SIZE,
    siteAnchor: { pageId: onPage, sectionId },
    label: sectionThreadLabel(site, section, kindLabel(section.kind)),
  } as SectionThreadHost;
}

/** The tab's section thread hosts by section id. */
export function sectionThreadHosts(
  elements: readonly Element[],
): ReadonlyMap<string, SectionThreadHost> {
  const out = new Map<string, SectionThreadHost>();
  for (const el of elements) {
    if (isSectionThreadHost(el)) out.set(sectionAnchorOf(el).sectionId, el);
  }
  return out;
}

/** Whether a host's section is gone from the site: its thread is detached (section-comments.md "A section that is
 *  deleted"). */
export function isDetachedThread(site: Site, host: SectionThreadHost): boolean {
  const { sectionId } = sectionAnchorOf(host);
  return !site.sections.some((s) => s.id === sectionId);
}

// A notice (docs/specs/040-publishing/timed-changes.md "What a rule may change"): a bar across the top of every page
// that a rule puts up, with words and one optional link, in the site's own dark and light colours. It is the page's
// first content, so a screen reader says it first, and it pushes the page down. One drawing, for the published page,
// the editor's canvas and Preview. Pure.
import { escapeHtml, safeHref } from './render-html';
import { isCollectionRoute, isRouteShape } from './routes';
import type { Site, SiteLink } from './types';

export type SiteNotice = { words: string; link?: { words: string; to: SiteLink } };

/** The most letters a notice holds, and its link's words. */
export const NOTICE_WORDS_MAX = 200;
export const NOTICE_LINK_WORDS_MAX = 40;

export const NOTICE_CLASS = 'ls-topbar';

/** Its rules. The colours are the page's own two, turned round, so they follow its dark mode and always contrast. */
export const NOTICE_CSS = [
  `.${NOTICE_CLASS}{position:relative;z-index:1;box-sizing:border-box;width:100%;padding:12px 24px;background:var(--ls-text,#111);color:var(--ls-background,#fff);font-size:16px;line-height:1.5;text-align:center;overflow-wrap:anywhere}`,
  `.${NOTICE_CLASS} p{margin:0;text-wrap:pretty}`,
  `.${NOTICE_CLASS} a{display:inline-block;padding:2px 0;color:inherit;font-weight:600;text-decoration:underline;text-underline-offset:3px}`,
  `.${NOTICE_CLASS} a:focus-visible{outline:2px solid currentColor;outline-offset:3px;border-radius:2px}`,
].join('\n');

/** Where a link of a rule's goes, as the renderer writes a part's own; null for one that goes nowhere. */
export function linkHref(site: Pick<Site, 'pages' | 'sections'>, link: SiteLink): string | null {
  switch (link.kind) {
    case 'page': {
      const page = site.pages.find((p) => p.id === link.pageId);
      return page && !isCollectionRoute(page.route) && isRouteShape(page.route) ? page.route : null;
    }
    case 'url':
      return safeHref(link.url);
    case 'email':
      return /^[^\s@<>"]+@[^\s@<>"]+$/.test(link.email) ? `mailto:${link.email}` : null;
    case 'section':
      return site.sections.some((s) => s.id === link.sectionId) ? `#s-${link.sectionId}` : null;
  }
}

/** The bar. `linkFor` is the editor's and Preview's own address of a link; a link that goes nowhere is left out. */
export function noticeBarHtml(
  site: Pick<Site, 'pages' | 'sections'>,
  notice: SiteNotice,
  linkFor: (link: SiteLink) => string | null = (link) => linkHref(site, link),
): string {
  const href = notice.link ? linkFor(notice.link.to) : null;
  const link = href
    ? ` <a href="${escapeHtml(href)}">${escapeHtml(notice.link!.words.slice(0, NOTICE_LINK_WORDS_MAX))}</a>`
    : '';
  return `<aside class="${NOTICE_CLASS}" aria-label="Notice"><p>${escapeHtml(notice.words.slice(0, NOTICE_WORDS_MAX))}${link}</p></aside>`;
}

/** A drawn page (its one root element) with the bar as the first thing in it. */
export function withNotice(pageHtml: string, bar: string): string {
  const root = /^\s*<div class="ls-site[^>]*>/.exec(pageHtml);
  return root ? root[0] + bar + pageHtml.slice(root[0].length) : bar + pageHtml;
}

// The editor's Preview (docs/specs/004-interface-design/site-editor.md "Preview"): one page of the unpublished draft as
// a whole document, drawn as the build draws a page (the site model's one renderer, the build's base rules, its
// landmarks and document), for a frame in the editor. Its page links go where `pageHref` says, so they stay inside the
// preview, and its forms are switched off: they have nowhere to send. Pure.

import {
  isCollectionRoute,
  noticeBarHtml,
  NOTICE_CSS,
  withNotice,
  renderSitePage,
  safeHref,
  type ConnectedState,
  type Site,
  type SiteLink,
  type SiteNotice,
  type SitePage,
} from '@livesites/design/site';
import { BASE_CSS } from './base-css';
import { rolesOf } from './draw';
import { scanTags, writeTag } from './html';
import { builtWithMarkDataCss } from './built-with';
import { pageHtml, withLandmarks } from './page-shell';
import { publishablePages } from './site-of';

export type PreviewOptions = {
  /** The preview's own address of a page route: `/menu` to `/site/<id>/preview/menu`. */
  pageHref: (route: string) => string;
  /** What each connected section draws, as the editor reads it. */
  connected?: Readonly<Record<string, ConnectedState>>;
  /** End the page with "Built with livesites", as the published page will (default on: a Free owner's
   *  always does). */
  builtWith?: boolean;
  /** The notice that is up on the day shown (timed-changes.md "What people see"). */
  notice?: SiteNotice | null;
  /** The parts a timed change covers that day, outlined: node ids, and the notice. */
  marks?: { nodes: readonly string[]; notice?: boolean };
};

export type PreviewPage = {
  /** The whole document, for an iframe's `srcdoc`. */
  html: string;
  /** The browser tab's words, as the published page's. */
  title: string;
  /** Whether the page holds a form (which the preview never sends). */
  hasForms: boolean;
};

/** The attribute a switched-off form carries. */
export const PREVIEW_FORM_ATTR = 'data-ls-preview-off';

/** The page a route names in the preview: the first page on it, as the build keeps; null for none, or a collection
 *  route (its pages are drawn only from connected content, at publish). */
export function previewPageOf(site: Site, route: string): SitePage | null {
  return publishablePages(site).pages.find((p) => p.route === route) ?? null;
}

/** A page link's address in the preview; every other link as the published page writes it. */
export function previewLinkFor(
  site: Pick<Site, 'pages'>,
  pageHref: PreviewOptions['pageHref'],
): (link: SiteLink) => string | null {
  const pages = new Map(site.pages.map((p) => [p.id, p] as const));
  return (link) => {
    switch (link.kind) {
      case 'page': {
        const page = pages.get(link.pageId);
        return page && !isCollectionRoute(page.route) ? pageHref(page.route) : null;
      }
      case 'url':
        return safeHref(link.url);
      case 'email':
        return /^[^\s@<>"]+@[^\s@<>"]+$/.test(link.email) ? `mailto:${link.email}` : null;
      case 'section':
        return `#s-${link.sectionId}`;
    }
  };
}

/** Every `<form>` with no address to send to and marked as switched off: in the preview a form sends nothing. */
export function withFormsOff(html: string): string {
  let out = '';
  let at = 0;
  for (const t of scanTags(html)) {
    if (t.closing || t.name !== 'form') continue;
    const kept = [...t.attrs].filter(([k]) => k !== 'action' && k !== 'method');
    out += html.slice(at, t.start) + writeTag('form', [...kept, [PREVIEW_FORM_ATTR, '']]);
    at = t.end;
  }
  return out + html.slice(at);
}

/** One page of the draft as a visitor would see it, its links kept inside the preview and its forms off. */
export function previewPage(site: Site, pageId: string, options: PreviewOptions): PreviewPage {
  const linkFor = previewLinkFor(site, options.pageHref);
  const rendered = renderSitePage(site, pageId, {
    linkFor,
    ...(options.connected ? { connected: options.connected } : {}),
  });
  const { notice } = options;
  const body = withLandmarks(
    withFormsOff(
      notice ? withNotice(rendered.html, noticeBarHtml(site, notice, linkFor)) : rendered.html,
    ),
    rolesOf(site, pageId),
    rendered.title,
    options.builtWith ?? true,
  );
  const head = [
    '<meta charset="utf-8">',
    '<meta name="viewport" content="width=device-width,initial-scale=1">',
    `<title>${escapeText(rendered.title)}</title>`,
    rendered.fontsHref ? `<link rel="stylesheet" href="${escapeText(rendered.fontsHref)}">` : '',
    `<style>${BASE_CSS}\n${builtWithMarkDataCss()}\n${rendered.css}${notice ? `\n${NOTICE_CSS}` : ''}${marksCss(options.marks)}</style>`,
  ]
    .filter(Boolean)
    .join('\n');
  return {
    html: pageHtml(site.settings.language || 'en-GB', head, body),
    title: rendered.title,
    hasForms: /<form\b/.test(body),
  };
}

// Each timed change outlined in two tones, so the line shows on any colour.
function marksCss(marks: PreviewOptions['marks']): string {
  const on = [
    ...(marks?.nodes ?? []).map((id) => `[data-node="${id.replace(/[^\w-]/g, '\\$&')}"]`),
    ...(marks?.notice ? ['.ls-topbar'] : []),
  ];
  return on.length
    ? `\n${on.join(',')}{outline:2px dashed #0891b2!important;outline-offset:-2px;box-shadow:0 0 0 2px #fff!important}`
    : '';
}

const ESC: Record<string, string> = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' };
const escapeText = (s: string) => s.replace(/[&<>"]/g, (c) => ESC[c]!);

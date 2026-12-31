// GET /api/sites/:id/tabs/:tabId/render.svg (docs/specs/015-api/api.md): one tab drawn by the shared renderer,
// read-gated like the tab itself; `?page=` draws one page alone. A tab that holds a site is drawn as its page
// (docs/specs/030-site/site-picture.md), at a breakpoint, or one section of it. The CLI's `pull --svg` and `tab render`,
// the MCP's picture and its interactive view read it, so every front door draws alike.

import { PREVIEW_PICTURE_LIMITS, VIEW_PICTURE_LIMITS } from '@liveworkspace/api-kit/preview-budget';
import { BREAKPOINTS, HOME_ROUTE, type Breakpoint, type Site } from '@livesites/design/site';
import {
  namedSitePage,
  namedSiteSection,
  PictureTooBig,
  type SitePicture,
} from '@livesites/design/site-picture';
import { SITE_PICTURE_HEADER, type SitePictureFacts } from '@livesites/api-schema';
import { readerFor } from '../connected/reader-env';
import { getSiteMeta, getTab } from '../db';
import { json, notFound, svgImage } from '../responses';
import { drawSitePicture, type PictureReads } from '../site-picture';
import { renderTabSvg } from '../thumbnail';
import { deniedOnTab, gateRead, missingSite, type SiteRouteContext } from './context';

// A drawing changes with every edit; it is never cached.
const NO_STORE = 'no-store';

export async function handleTabRender(ctx: SiteRouteContext): Promise<Response | null> {
  const { segments, request } = ctx;
  if (segments.length !== 6 || segments[3] !== 'tabs' || segments[5] !== 'render.svg') return null;
  if (request.method !== 'GET') return null;
  const siteId = segments[2]!;
  const tabId = segments[4]!;
  const doc = await getSiteMeta(ctx.env, siteId);
  if (!doc) return missingSite(ctx, siteId);
  if (!(await gateRead(ctx, siteId, doc.ownerId, doc.teamId, tabId))) return deniedOnTab(ctx, doc);
  const site = await siteOn(ctx, siteId, tabId);
  if (site) return renderSite(ctx, siteId, site);
  // `?page=` draws one page of a Pages tab alone; a page the tab does not hold is a 404, as a missing tab is.
  const page = ctx.url.searchParams.get('page') ?? undefined;
  const svg = await renderTabSvg(ctx.env, siteId, tabId, page);
  if (svg === null) return notFound();
  console.info('[render] tab', {
    siteId,
    tabId,
    page: page !== undefined,
    bytes: svg.length,
    agent: ctx.token !== null,
  });
  return svgImage(svg, NO_STORE);
}

/** The site a tab holds, or null for a tab of drawn elements, or one that can't be read (renderTabSvg says so). */
async function siteOn(ctx: SiteRouteContext, siteId: string, tabId: string): Promise<Site | null> {
  const tab = await getTab(ctx.env, siteId, tabId).catch(() => null);
  return tab?.site && Array.isArray(tab.site.pages) ? tab.site : null;
}

// The Explorer's budget (thumbnail.ts): what a reader that names no other gets, as an SVG for a browser.
const SVG_PICTURE_BYTES = 3 * 1024 * 1024;
const readsFor = (reader: string | null): PictureReads =>
  reader === 'png'
    ? { limits: PREVIEW_PICTURE_LIMITS, png: true, web: true }
    : reader === 'view'
      ? { limits: VIEW_PICTURE_LIMITS, web: true }
      : { limits: { totalBudgetBytes: SVG_PICTURE_BYTES }, web: true };
/** The most pictures the answer's header says were not drawn, so it stays a header. */
const NOT_DRAWN_TOLD = 12;

const refuse = (status: number, error: string, message: string) =>
  json({ error, message }, { status, headers: { 'Cache-Control': NO_STORE } });

/** One page of a site, or one section of it, as SVG: what was cut or not drawn in the answer's header. */
async function renderSite(ctx: SiteRouteContext, siteId: string, site: Site): Promise<Response> {
  const query = ctx.url.searchParams;
  const asked = query.get('page');
  const page = asked
    ? namedSitePage(site, asked)
    : (site.pages.find((p) => p.route === HOME_ROUTE) ?? site.pages[0]);
  const named = query.get('section');
  const section = named ? namedSiteSection(site, named) : undefined;
  if (!page || (named && !section)) return notFound();
  const breakpoint = (query.get('breakpoint') ?? 'desktop') as Breakpoint;
  if (!BREAKPOINTS.includes(breakpoint))
    return refuse(400, 'invalid', `breakpoint is one of ${BREAKPOINTS.join(', ')}.`);
  const started = Date.now();
  let drawn: SitePicture | null;
  try {
    drawn = await drawSitePicture(
      ctx.env,
      siteId,
      site,
      { pageId: page.id, breakpoint, ...(section ? { sectionId: section.id } : {}) },
      {
        ...readsFor(query.get('for')),
        // As the editor's canvas reads it: with the person's own token, never an API token's.
        reader: readerFor(ctx.env, ctx.token || ctx.workbench ? null : ctx.bearer),
      },
    );
  } catch (err) {
    console.warn('[render] site picture failed', { siteId, breakpoint, error: String(err) });
    return refuse(
      422,
      'picture_failed',
      err instanceof PictureTooBig ? err.message : 'This page could not be drawn as a picture.',
    );
  }
  if (!drawn) return notFound();
  const { svg, ...facts } = drawn;
  // The page's ground alone would be a blank picture.
  if (facts.shown.length + facts.below.length === 0)
    return refuse(422, 'picture_failed', 'There is nothing on this page yet: it has no sections.');
  console.info('[render] site', {
    siteId,
    breakpoint,
    section: !!section,
    bytes: svg.length,
    height: facts.pageHeight,
    notDrawn: facts.notDrawn.length,
    ms: Date.now() - started,
    agent: ctx.token !== null,
  });
  const told: SitePictureFacts = {
    ...facts,
    notDrawn: facts.notDrawn.slice(0, NOT_DRAWN_TOLD),
    notDrawnCount: facts.notDrawn.length,
    letters: facts.letters.slice(0, NOT_DRAWN_TOLD),
  };
  const answer = svgImage(svg, NO_STORE);
  answer.headers.set(SITE_PICTURE_HEADER, encodeURIComponent(JSON.stringify(told)));
  return answer;
}

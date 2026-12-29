// livesites-host (docs/specs/040-publishing/hosting.md, blueprint host.md): serves every published site at every
// address it has. Host to site to build to file, with the host's own pages when there is nothing to serve. No business
// logic: publishing, addresses and moderation are the api's, and it tells the host through KV.

import type { SiteRecord } from '@livesites/api-schema/publish';
import { localHostsOn, type Env } from './env';
import { securityHeaders } from './headers';
import { devSiteCookie, isFreeAddress, siteHostOf } from './hostname';
import { lookupHost, lookupSite } from './lookup';
import { serveFont, serveMedia } from './media';
import { HOST_CSS, noSitePage, reportPage, unavailablePage, unpublishedPage } from './pages';
import { resolvePath } from './paths';
import { submitForm } from './forms';
import { submitContact } from './contact';
import { forwardReport } from './report';
import { answer, serveBuildFile } from './serve';

type Ctx = { waitUntil(p: Promise<unknown>): void };

function hostPage(
  html: string,
  status: number,
  security: Headers,
  extra: Record<string, string> = {},
): Response {
  const headers = new Headers(security);
  headers.set('Content-Type', 'text/html; charset=utf-8');
  headers.set('Cache-Control', 'no-store');
  for (const [k, v] of Object.entries(extra)) headers.set(k, v);
  return new Response(html, { status, headers });
}

function log(status: number, reason: string, siteId: string | null, host?: string) {
  // One line per answer outside 2xx and 3xx: the site (or the hostname nothing answers), never the visitor or the
  // query.
  console.info(`[host] ${status} ${reason}`, siteId ? { siteId } : host ? { host } : {});
}

/** The page for a site that is not live, by its state. */
function notLive(site: SiteRecord, security: Headers, siteId: string): Response {
  if (site.state === 'unpublished') {
    log(410, 'unpublished', siteId);
    return hostPage(unpublishedPage(), 410, security);
  }
  if (site.state === 'taken-down') {
    log(451, 'taken_down', siteId);
    return hostPage(unavailablePage(), 451, security);
  }
  log(503, 'suspended', siteId);
  return hostPage(unavailablePage(), 503, security, { 'Retry-After': '86400' });
}

export async function handle(request: Request, env: Env, ctx: Ctx): Promise<Response> {
  const url = new URL(request.url);
  const secure = url.protocol === 'https:';
  const host = siteHostOf(request, env);
  const free = host ? isFreeAddress(host, env.SITES_DOMAIN) : false;
  const plain = securityHeaders(null, free, secure);
  const path = resolvePath(url.pathname);
  const isReportPost = request.method === 'POST' && path.kind === 'report';
  const isFormPost = request.method === 'POST' && (path.kind === 'form' || path.kind === 'contact');
  if (request.method !== 'GET' && request.method !== 'HEAD' && !isReportPost && !isFormPost) {
    const headers = new Headers(plain);
    headers.set('Allow', 'GET, HEAD');
    return new Response(null, { status: 405, headers });
  }
  if (path.kind === 'host-css')
    return answer(
      request,
      HOST_CSS,
      {
        path: '_host/host.css',
        etag: '"host-1"',
        size: null,
        contentType: 'text/css; charset=utf-8',
      },
      plain,
    );
  if (!host) return hostPage(noSitePage(), 404, plain);

  const hostRecord = await lookupHost(env.SITES_KV, host);
  if (!hostRecord) {
    log(404, 'no_site', null, host);
    return hostPage(noSitePage(), 404, plain);
  }
  if ('redirect' in hostRecord) {
    // A name moved elsewhere: the new one, path and query kept (publishing.md "The address").
    const to = new URL(url.pathname + url.search, `${url.protocol}//${hostRecord.redirect}`);
    if (localHostsOn(env))
      to.host = `${hostRecord.redirect.split('.')[0]}.localhost${url.port ? `:${url.port}` : ''}`;
    return Response.redirect(to.toString(), 301);
  }
  const siteId = hostRecord.siteId;
  const site = await lookupSite(env.SITES_KV, siteId);
  if (!site) {
    log(404, 'no_site_record', siteId);
    return hostPage(noSitePage(), 404, plain);
  }
  const security = securityHeaders(site, free, secure);

  // The report path is answered on every address, whatever the site's state or build holds there.
  if (path.kind === 'report') {
    if (isReportPost) {
      const outcome = await forwardReport(request, env, host);
      if (outcome === 'bad') return hostPage(reportPage(host, false), 400, security);
      return Response.redirect(new URL('/.well-known/report?sent=1', url).toString(), 303);
    }
    return hostPage(reportPage(host, url.searchParams.get('sent') === '1'), 200, security);
  }
  if (site.state !== 'live' || !site.buildId) return notLive(site, security, siteId);

  // A free address of a site whose primary address is its custom domain redirects there (custom-domains.md "Primary
  // address"), path kept.
  if (free && site.primary !== host && !localHostsOn(env)) {
    return Response.redirect(
      new URL(url.pathname + url.search, `https://${site.primary}`).toString(),
      301,
    );
  }

  switch (path.kind) {
    case 'form':
      if (isFormPost)
        return submitForm(request, env, { siteId, buildId: site.buildId }, path.code, security);
      break;
    case 'contact':
      if (isFormPost)
        return submitContact(
          request,
          env,
          { siteId, buildId: site.buildId },
          path.sectionId,
          security,
        );
      break;
    case 'hidden':
      break;
    case 'bad':
      log(400, 'bad_path', siteId);
      return hostPage(noSitePage(), 400, security);
    case 'redirect':
      return new Response(null, { status: 301, headers: { Location: path.to + url.search } });
    case 'media': {
      const res = await serveMedia(
        request,
        env.SITES_BUCKET,
        env.IMAGES,
        siteId,
        path.sha,
        path.width,
        security,
        (p) => ctx.waitUntil(p),
      );
      if (res) return res;
      break;
    }
    case 'font': {
      const res = await serveFont(request, env.SITES_BUCKET, path.sha, security);
      if (res) return res;
      break;
    }
    case 'file': {
      const res = await serveBuildFile(
        request,
        env.SITES_BUCKET,
        siteId,
        site.buildId,
        path.path,
        security,
        (p) => ctx.waitUntil(p),
      );
      if (res) return res;
      break;
    }
  }
  // The build's own 404 page, else the host's.
  const notFound = await serveBuildFile(
    request,
    env.SITES_BUCKET,
    siteId,
    site.buildId,
    '404.html',
    security,
    (p) => ctx.waitUntil(p),
    404,
  );
  return notFound ?? hostPage(noSitePage(), 404, security);
}

export default {
  fetch(request: Request, env: Env, ctx: ExecutionContext): Promise<Response> {
    const cookie = devSiteCookie(request, env);
    return handle(request, env, ctx)
      .then((res) => {
        if (!cookie) return res;
        const remembered = new Response(res.body, res);
        remembered.headers.append('Set-Cookie', cookie);
        return remembered;
      })
      .catch((err: unknown) => {
        console.error('[host] 500 crashed', { reason: String(err) });
        return new Response('This site is having trouble. Try again in a moment.', {
          status: 500,
          headers: { 'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': 'no-store' },
        });
      });
  },
} satisfies ExportedHandler<Env>;

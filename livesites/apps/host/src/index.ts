// livesites-host (docs/specs/040-publishing/hosting.md, blueprint host.md): serves every published site at every
// address it has. Host to site to build to file, with the host's own pages when there is nothing to serve. No business
// logic: publishing, addresses and moderation are the api's, and it tells the host through KV.

import { lookMarkOf } from '@livesites/api-schema/site-visits';
import {
  freeAddressLabel,
  freeAddressPath,
  nameOfFreeAddressKey,
  type SiteRecord,
} from '@livesites/api-schema/publish';
import { localHostsOn, type Env } from './env';
import { readAcrossSandbox, securityHeaders, withFrames } from './headers';
import { addressOf, atSiteRoot, hostnameOf, type Address } from './hostname';
import { isExampleSite, serveExample } from './examples';
import { lookupHost, lookupSite } from './lookup';
import { serveFont, serveMedia } from './media';
import { noSitePage, reportPage, unavailablePage, unpublishedPage } from './pages';
import { resolvePath } from './paths';
import { submitForm } from './forms';
import { submitContact } from './contact';
import { countPage } from './count';
import { forwardReport } from './report';
import { markLook } from './look';
import { CHECK_PREFIX } from './challenge';
import { appOrigin } from './check';
import { answerCheck } from './check-answer';
import { underPrefix } from './rewrite';
import { hostCss, serveBuildFile } from './serve';
import { serveSiteFile } from './site-file';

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

/** Every request: a free address is answered at its site's root and its answer put back under `/live/<name>`
 *  (rewrite.ts); a custom domain is answered as it is. */
export async function handle(request: Request, env: Env, ctx: Ctx): Promise<Response> {
  const url = new URL(request.url);
  // The person check's page, on the app's host only (hosting.md "The person check"); on a custom domain the path is
  // the site's own.
  const onApp = localHostsOn(env) || hostnameOf(request) === (env.APP_HOST ?? '').toLowerCase();
  if (onApp && url.pathname.startsWith(CHECK_PREFIX))
    return answerCheck(request, env, securityHeaders(true, url.protocol === 'https:'));
  const address = addressOf(request, env);
  if (address?.kind !== 'free') return answerSite(request, env, ctx, address, request);
  // `/live/<name>` alone has no root for the site's relative paths to resolve against.
  if (address.rest === '')
    return new Response(null, {
      status: 301,
      headers: { Location: `${address.prefix}/${url.search}`, 'Cache-Control': 'no-store' },
    });
  const atRoot = atSiteRoot(request, address.prefix);
  const answer = isExampleSite(address.name)
    ? await serveExample(atRoot, address.name, securityHeaders(true, url.protocol === 'https:'))
    : await answerSite(atRoot, env, ctx, address, request);
  const out = await underPrefix(answer, address.prefix, request.method);
  // The page is sandboxed (headers.ts): its own scripts read JSON from an opaque origin.
  if (!readAcrossSandbox(out.headers.get('content-type'))) return out;
  const readable = new Response(out.body, out);
  readable.headers.set('Access-Control-Allow-Origin', '*');
  return readable;
}

/** A request at a site's root, for the address it came to. */
async function answerSite(
  request: Request,
  env: Env,
  ctx: Ctx,
  address: Address | null,
  /** As it reached the host, before a free address's prefix and `Referer` were taken off: what a visit is told from. */
  asSent: Request,
): Promise<Response> {
  const url = new URL(request.url);
  const secure = url.protocol === 'https:';
  const host = address ? (address.kind === 'free' ? address.key : address.host) : null;
  const free = address?.kind === 'free';
  const plain = securityHeaders(free, secure);
  const path = resolvePath(url.pathname);
  const isReportPost = request.method === 'POST' && path.kind === 'report';
  const isFormPost = request.method === 'POST' && (path.kind === 'form' || path.kind === 'contact');
  if (request.method !== 'GET' && request.method !== 'HEAD' && !isReportPost && !isFormPost) {
    const headers = new Headers(plain);
    headers.set('Allow', 'GET, HEAD');
    return new Response(null, { status: 405, headers });
  }
  if (path.kind === 'host-css') return hostCss(request, plain);
  if (!host) return hostPage(noSitePage(), 404, plain);

  const hostRecord = await lookupHost(env.SITES_KV, host);
  if (!hostRecord) {
    log(404, 'no_site', null, host);
    return hostPage(noSitePage(), 404, plain);
  }
  if ('redirect' in hostRecord) {
    // A name moved elsewhere: the new one's free address, path and query kept (publishing.md "The address"). Built
    // whole, so the rewriting never prefixes it twice.
    const moved = nameOfFreeAddressKey(hostRecord.redirect, env.SITES_DOMAIN);
    if (!moved) {
      log(404, 'bad_redirect', null, host);
      return hostPage(noSitePage(), 404, plain);
    }
    const origin = free ? url.origin : `https://${env.APP_HOST ?? 'www.livesites.app'}`;
    const to = `${origin}${freeAddressPath(moved)}${url.pathname}${url.search}`;
    return new Response(null, { status: 301, headers: { Location: to } });
  }
  const siteId = hostRecord.siteId;
  const site = await lookupSite(env.SITES_KV, siteId);
  if (!site) {
    log(404, 'no_site_record', siteId);
    return hostPage(noSitePage(), 404, plain);
  }
  const security = securityHeaders(free, secure, appOrigin(env));
  // A page's own frames, on top of what every answer carries.
  const framed = (frames: string | undefined) =>
    withFrames(security, site, frames, { free, local: localHostsOn(env) });
  // Where the site is as the visitor sees it, for the person check's way back (check.ts).
  const place =
    address?.kind === 'free'
      ? {
          base: `${appOrigin(env)}${address.prefix}`,
          label: freeAddressLabel(`${appOrigin(env)}${address.prefix}`),
        }
      : { base: url.origin, label: host };
  // The report path is answered on every address, whatever the site's state or build holds there. A free address
  // reads as its URL, never its internal key.
  if (path.kind === 'report') {
    const label =
      address?.kind === 'free' ? freeAddressLabel(`${url.origin}${address.prefix}`) : host;
    if (isReportPost) {
      const outcome = await forwardReport(request, env, host);
      if (outcome === 'bad') return hostPage(reportPage(host, false, label), 400, security);
      return new Response(null, {
        status: 303,
        headers: { Location: '/.well-known/report?sent=1', 'Cache-Control': 'no-store' },
      });
    }
    return hostPage(reportPage(host, url.searchParams.get('sent') === '1', label), 200, security);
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
        return submitForm(
          request,
          env,
          { siteId, buildId: site.buildId },
          path.code,
          security,
          place,
        );
      break;
    case 'contact':
      if (isFormPost)
        return submitContact(
          request,
          env,
          { siteId, buildId: site.buildId },
          path.sectionId,
          security,
          place,
        );
      break;
    case 'hidden':
      break;
    case 'bad':
      log(400, 'bad_path', siteId);
      return hostPage(noSitePage(), 400, security);
    case 'redirect':
      return new Response(null, { status: 301, headers: { Location: path.to + url.search } });
    case 'site-file':
      return serveSiteFile(request, env, siteId, path, url.searchParams.get('tab'), security);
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
        framed,
        (p) => ctx.waitUntil(p),
      );
      if (res) {
        // The answer is ready: what is counted of it never changes or holds it (count.ts).
        if (address) countPage(env, ctx, { siteId, request: asSent, address, answer: res });
        const look = res.headers.get('Content-Type')?.startsWith('text/html')
          ? lookMarkOf(url)
          : null;
        return look ? markLook(res, look) : res;
      }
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
    framed,
    (p) => ctx.waitUntil(p),
    404,
  );
  return notFound ?? hostPage(noSitePage(), 404, security);
}

export default {
  fetch(request: Request, env: Env, ctx: ExecutionContext): Promise<Response> {
    return handle(request, env, ctx).catch((err: unknown) => {
      console.error('[host] 500 crashed', { reason: String(err) });
      return new Response('This site is having trouble. Try again in a moment.', {
        status: 500,
        headers: { 'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': 'no-store' },
      });
    });
  },
} satisfies ExportedHandler<Env>;

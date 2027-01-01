// The static build (docs/specs/040-publishing/publishing.md "The static build", blueprint site-build.md): a site in,
// static files out. Pure and deterministic: the same input always builds the same bytes. The site model's one
// renderer draws each page (draw.ts); this wraps it in its document, links the shared sheets and fonts (assets.ts) and
// connected content's files (connected/files.ts), writes the search and social files, and measures each page.

import { checkConnectedFields, checkFields, MAX_PAGE_HTML_BYTES } from './checks/pages';
import { pageSheetFiles, siteLooks, socialCard, stylesheets, type Stylesheets } from './assets';
import { hostContacts, NOTICE_CSS, SITE_LIMITS } from '@livesites/design/site';
import { connectedFiles } from './connected/files';
import { connectedPlan, type DrawTarget } from './connected/plan';
import { drawnProblems, drawPage, rolesOf, type DrawnPage } from './draw';
import { BUILT_WITH_MARK_PATH, builtWithMarkFile } from './built-with';
import { withDesignPictureFiles } from './design-pictures';
import { withoutEditorIds } from './editor-ids';
import { file, TYPES } from './files';
import { byteLength, shortHash } from './hash';
import { headHtml } from './head';
import { manifestOf } from './manifest';
import { checkMedia, mediaStateOf } from './media/media';
import { NOT_FOUND_CSS, NOT_FOUND_HTML } from './not-found';
import { pageHtml, withLandmarks } from './page-shell';
import { sizesFor } from './pictures';
import { checkSitePictures } from './checks/site-pictures';
import { initialFaviconSvg, robotsTxt, sitemapXml, structuredData } from './seo';
import { filePathOf, publishablePages, siteNameOf } from './site-of';
import { estimateVitals, fixesFor } from './speed';
import type { BuildFile, BuildInput, BuildProblem, BuildResult, PageWeight } from './types';

/** The canonical address of a route on its origin: a free address's (`https://www.livesites.app/live/x` gives
 *  `…/live/x/` and `…/live/x/menu`, the paths the host serves) or a custom domain's (`https://www.x.com/`). */
export function canonicalOf(origin: string, route: string): string {
  return route === '/' ? `${origin}/` : `${origin}${route}`;
}

/** A page's weight and its estimated Core Web Vitals, with the fixes worth making. */
function weightOf(
  d: DrawnPage,
  htmlBytes: number,
  cssBytes: number,
  jsBytes: number,
  fontBytes: number,
): PageWeight {
  const vitals = estimateVitals({
    htmlBytes,
    cssBytes,
    fontBytes,
    lcpImageBytes: d.lcpImageBytes,
    jsBytes,
    unsizedAboveFold: 0,
  });
  const weight: PageWeight = {
    route: d.page.route,
    title: d.page.title,
    htmlBytes,
    cssBytes,
    jsBytes,
    fontBytes,
    imageCount: d.pictures.length,
    imageBytesPhone: d.pictures.reduce((sum, p) => sum + p.phoneBytes, 0),
    lcp: d.lcp,
    vitals,
    fixes: [],
  };
  weight.fixes = fixesFor(weight, d.lcpImageBytes);
  return weight;
}

export async function buildSite(given: BuildInput): Promise<BuildResult> {
  const { site } = given;
  // A video file with no copy is among the gone, so its message is drawn in its place (media/media.ts).
  const input = { ...given, media: mediaStateOf(site, given.media, given.assets) };
  const problems: BuildProblem[] = [];
  const { pages, skipped } = publishablePages(site);
  if (pages.length === 0)
    problems.push({
      code: 'no_pages',
      route: null,
      message: 'Add a page before you publish.',
      blocking: true,
    });
  if (pages.length > SITE_LIMITS.pages)
    problems.push({
      code: 'too_many_pages',
      route: null,
      message: `A site publishes at most ${SITE_LIMITS.pages} pages. This one has ${pages.length}.`,
      blocking: true,
    });
  const routeOfPage = new Map(pages.map((p) => [p.id, p.route] as const));
  if (input.free) problems.push(...checkFields(site, routeOfPage));
  problems.push(...checkMedia(site, routeOfPage, input.media, input.origin));
  // Connected content: the posts and docs pages it adds, its files, and what stops or warns.
  const plan = await connectedPlan(
    site,
    input.connected ?? {},
    pages,
    {
      origin: input.origin,
      builtAt: input.builtAt,
      siteName: siteNameOf(site),
    },
    shortHash,
  );
  problems.push(...plan.problems);
  if (input.free) problems.push(...checkConnectedFields(site, plan.connected, routeOfPage));
  const targets: DrawTarget[] = [...pages.map((p) => ({ page: p, pageId: p.id })), ...plan.targets];
  const routes = new Set(targets.map((t) => t.page.route));
  const fileRoutes = new Set(plan.files.map((f) => `/${f.path}`));

  const sizes = sizesFor(site);
  // Each Design background's picture becomes a file the sheets name (design-pictures.ts).
  const pictured = await withDesignPictureFiles(
    targets.map((t) => drawPage(input, t, plan.connected, sizes)),
  );
  const drawn = pictured.drawn;
  const linkable = new Set([...routes, ...fileRoutes]);
  for (const d of drawn) problems.push(...drawnProblems(d, linkable, skipped));

  const sheets = await stylesheets(input, drawn, [
    NOT_FOUND_CSS,
    ...(input.notice ? [NOTICE_CSS] : []),
  ]);
  const looks = siteLooks(input);
  problems.push(...checkSitePictures(site, input.assets.images));
  const challenge = input.challenge ?? null;
  const extras = await connectedFiles(drawn, plan, !!challenge);
  const files: BuildFile[] = [
    sheets.site,
    ...extras.files,
    ...pageSheetFiles(sheets),
    ...pictured.files,
  ];
  const head = pageHead(input, sheets, looks, extras.scriptsOf, plan.feeds);

  const weights: PageWeight[] = [];
  const lang = site.settings.language || 'en-GB';
  for (const d of drawn) {
    const body = withLandmarks(d.body, rolesOf(site, d.pageId), d.page.title, input.badge);
    // The landmarks read the sections' ids; the editor's handles go after (editor-ids.ts).
    const doc = pageHtml(
      lang,
      head(d, [looks.fontPreloadTag, d.preload]),
      withoutEditorIds(body, d.css),
    );
    const page = await file(filePathOf(d.page.route), TYPES.html, doc, 'revalidate');
    files.push(d.frames.length ? { ...page, frames: d.frames } : page);
    const htmlBytes = byteLength(doc);
    if (htmlBytes > MAX_PAGE_HTML_BYTES)
      problems.push({
        code: 'page_too_large',
        route: d.page.route,
        message: `${d.page.route === '/' ? 'The home page' : d.page.route} is too long to load quickly. Move some sections to their own page.`,
        blocking: true,
      });
    const own = sheets.pages.get(d.page.id);
    const cssBytes = byteLength(sheets.site.body) + (own ? byteLength(own.body) : 0);
    // A page carries a script only for what needs one (connected/files.ts); the phone menu is a `<details>` element.
    const jsBytes = extras.scriptsOf(d).reduce((sum, f) => sum + byteLength(f.body), 0);
    weights.push(weightOf(d, htmlBytes, cssBytes, jsBytes, looks.fontBytes));
  }

  // The site's own 404 page: the home page's header and footer around a short message.
  const homePage = pages.find((p) => p.route === '/') ?? pages[0];
  if (homePage) {
    const homeDrawn = drawn.find((d) => d.page.id === homePage.id)!;
    // The home page's header and footer, with no link marked as the page being read.
    const body = withLandmarks(
      homeDrawn.body.replace(/ aria-current="(?:page|true)"/g, ''),
      rolesOf(site, homePage.id),
      'Page Not Found',
      input.badge,
      NOT_FOUND_HTML,
    );
    const doc = pageHtml(
      lang,
      head(homeDrawn, [looks.fontPreloadTag], true),
      withoutEditorIds(body, homeDrawn.css),
    );
    files.push(await file('404.html', TYPES.html, doc, 'revalidate'));
  }

  const indexable = targets.filter((t) => t.page.seo?.noIndex !== true).map((t) => t.page.route);
  files.push(
    await file(
      'sitemap.xml',
      TYPES.xml,
      sitemapXml(input.origin, indexable, input.builtAt),
      'revalidate',
    ),
  );
  files.push(await file('robots.txt', TYPES.txt, robotsTxt(input.origin), 'revalidate'));
  // The livesites mark "Built with livesites" draws (built-with.ts), once for every page.
  if (input.badge)
    files.push(
      await file(BUILT_WITH_MARK_PATH.slice(1), TYPES.svg, builtWithMarkFile(), 'revalidate'),
    );
  // What the host and api need of each Contact form (hosting.md "Contact answers"): never served.
  const contacts = hostContacts(site);
  if (contacts)
    files.push(
      await file(
        '_host/contact.json',
        'application/json; charset=utf-8',
        JSON.stringify({ siteName: siteNameOf(site), contacts }),
        'revalidate',
      ),
    );
  // The person check's site key, for the host's check page on the app's host (hosting.md "The person check").
  if (challenge && drawn.some(extras.sends))
    files.push(
      await file(
        '_host/challenge.json',
        'application/json; charset=utf-8',
        JSON.stringify({ siteKey: challenge.siteKey }),
        'revalidate',
      ),
    );
  if (!looks.favAsset)
    files.push(
      await file(
        'favicon.svg',
        TYPES.svg,
        initialFaviconSvg(
          siteNameOf(site),
          site.theme.palette.accent,
          site.theme.palette['accent-ink'],
        ),
        'revalidate',
      ),
    );

  files.sort((a, b) => (a.path < b.path ? -1 : a.path > b.path ? 1 : 0));
  const manifest = manifestOf(input, {
    routes: targets.map((t) => t.page.route),
    weights,
    drawn,
    files,
    skipped,
    versions: plan.versions,
  });
  return { files, manifest, problems };
}

/** Each page's `<head>`: its words, address, sheets, scripts, feed and structured data; `notFound` for the 404. */
function pageHead(
  input: BuildInput,
  sheets: Stylesheets,
  looks: ReturnType<typeof siteLooks>,
  scriptsOf: (d: DrawnPage) => BuildFile[],
  feeds: ReadonlyMap<string, { href: string; title: string }>,
) {
  const { site } = input;
  const siteName = siteNameOf(site);
  return (d: DrawnPage, preloads: (string | null)[], notFound = false) => {
    const page = d.page;
    const home = page.route === '/';
    // The home page is known by the site's name in search results and tabs ("Harbour & Hearth", not "Home").
    const title = notFound
      ? `Page Not Found · ${siteName}`
      : home && site.settings.name.trim()
        ? siteName
        : d.title;
    const own = sheets.pages.get(page.id);
    return headHtml({
      lang: site.settings.language || 'en-GB',
      title,
      description: notFound ? null : d.description,
      canonical: canonicalOf(input.origin, notFound ? '/404' : page.route),
      noIndex: notFound || page.seo?.noIndex === true,
      siteName,
      image: socialCard(input, [page.seo?.image, site.settings.socialImage]),
      themeColour: site.theme.palette.background,
      favicon: looks.favicon,
      preloads: preloads.filter((p): p is string => !!p),
      stylesheets: [`/${sheets.site.path}`, ...(!notFound && own ? [`/${own.path}`] : [])],
      scripts: notFound ? [] : scriptsOf(d).map((f) => `/${f.path}`),
      feed: notFound ? null : (feeds.get(d.pageId) ?? null),
      structured: structuredData(
        input.origin,
        siteName,
        site.settings.description,
        home && !notFound,
        looks.logo,
      ),
    });
  };
}

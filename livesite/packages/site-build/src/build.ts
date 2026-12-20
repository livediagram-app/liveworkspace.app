// The static build (docs/specs/040-publishing/publishing.md "The static build", blueprint site-build.md): a site in,
// static files out. Pure and deterministic: the same input always builds the same bytes. The site model's one
// renderer draws each page; this wraps it in its document, serves its pictures and fonts from the site's own address,
// merges the styles into one file, writes the search and social files, checks the result and measures it.

import type { Site, SitePage } from '@livesite/design/site';
import { BASE_CSS } from './base-css';
import {
  checkConnectedFields,
  checkFields,
  checkLinksAndHeadings,
  MAX_PAGE_HTML_BYTES,
  pageWords,
  UNSAFE_HREF,
} from './checks/pages';
import { connectedKindsOn, connectedPlan, type DrawTarget } from './connected/plan';
import { DOCS_SEARCH_JS, FORM_JS } from './connected/scripts';
import { hoistInlineStyles, splitSiteCss } from './css';
import { fingerprints } from './fingerprint';
import { fontFaceCss, fontPath, preloadFont } from './fonts';
import { byteLength, fnv1a, shortHash } from './hash';
import { headHtml } from './head';
import { scanTags, writeTag, type Tag } from './html';
import { pageHtml, withLandmarks, type SectionRole } from './page-shell';
import {
  estimatedBytes,
  mediaPath,
  preloadLink,
  rewritePictures,
  sizesFor,
  widthsFor,
  type PictureUse,
} from './pictures';
import { initialFaviconSvg, robotsTxt, sitemapXml, structuredData } from './seo';
import { filePathOf, publishablePages } from './site-of';
import { estimateVitals, fixesFor } from './speed';
import { elementRanges, sectionRanges } from './tree';
import type {
  BuildFile,
  BuildInput,
  BuildManifest,
  BuildProblem,
  BuildResult,
  CacheClass,
  ImageAsset,
  PageWeight,
} from './types';

/** The site model's page limit (`SITE_LIMITS.pages`). */
export const MAX_PAGES = 60;
const SITE_HEADER = '@header';
const SITE_FOOTER = '@footer';

const TYPES = {
  html: 'text/html; charset=utf-8',
  css: 'text/css; charset=utf-8',
  xml: 'application/xml; charset=utf-8',
  txt: 'text/plain; charset=utf-8',
  svg: 'image/svg+xml',
  js: 'text/javascript; charset=utf-8',
} as const;

type DrawnPage = {
  page: SitePage;
  /** The site page drawn: the page itself, or a post's or docs page's page. */
  pageId: string;
  /** The connected kinds it draws, for its scripts. */
  kinds: Set<string>;
  /** The body after pictures, unsafe links and hoisted styles. */
  body: string;
  css: string;
  pictures: PictureUse[];
  preload: string | null;
  /** The renderer's words for the browser tab and the meta description. */
  title: string;
  description: string | null;
  /** The LCP candidate: the hero picture, else the first heading. */
  lcp: PageWeight['lcp'];
  lcpImageBytes: number;
  /** For the checks: pictures the build could not serve, and pictures without words. */
  missing: { src: string; nodeId: string | null }[];
  unlabelled: (string | null)[];
  /** Links that ran code, dropped from the page (their nodes). */
  unsafe: (string | null)[];
};

/** Section ids by role: the site-wide header and footer, and the page's own. */
function rolesOf(site: Site, pageId: string): Map<string, SectionRole> {
  const roles = new Map<string, SectionRole>();
  for (const s of site.sections) {
    if (s.pageId === SITE_HEADER) roles.set(s.id, 'header');
    else if (s.pageId === SITE_FOOTER) roles.set(s.id, 'footer');
    else if (s.pageId === pageId) roles.set(s.id, 'page');
  }
  return roles;
}

/** Drops `href` from links that run code (abuse.md "Checks before a publish"), answering the page without them and
 *  the nodes they were on. */
function withoutUnsafeLinks(
  html: string,
  tags: readonly Tag[],
): { html: string; dropped: (string | null)[] } {
  let out = '';
  let at = 0;
  const dropped: (string | null)[] = [];
  for (const t of tags) {
    if (t.closing || t.name !== 'a') continue;
    const href = t.attrs.get('href');
    if (href === undefined || !UNSAFE_HREF.test(href)) continue;
    out +=
      html.slice(at, t.start) +
      writeTag(
        'a',
        [...t.attrs].filter(([k]) => k !== 'href'),
      );
    at = t.end;
    dropped.push(t.attrs.get('data-node') ?? null);
  }
  return { html: out + html.slice(at), dropped };
}

/** Moves every `style` attribute into rules (blueprint site-build.md "CSS"). */
function hoist(html: string): { html: string; css: string } {
  const tags = scanTags(html).filter((t) => !t.closing && t.attrs.has('style'));
  return hoistInlineStyles(
    html,
    tags.map((t) => ({
      start: t.start,
      end: t.end,
      nodeId: t.attrs.get('data-node') ?? null,
      style: t.attrs.get('style') ?? '',
      raw: html.slice(t.start, t.end),
    })),
    (style) => `ls-i${fnv1a(style).slice(0, 6)}`,
  );
}

function drawPage(
  input: BuildInput,
  target: DrawTarget,
  connected: BuildInput['connected'],
  sizes: Map<string, string>,
): DrawnPage {
  const { site, assets } = input;
  const { page } = target;
  const rendered = input.render(site, target.pageId, {
    ...(connected ? { connected } : {}),
    ...(target.item ? { item: target.item } : {}),
  });
  const roles = rolesOf(site, target.pageId);
  let html = rendered.html;
  // Pictures first, on the renderer's own HTML.
  const ranges = elementRanges(html);
  const sections = sectionRanges(ranges);
  const ordered = [...sections.entries()].sort(([, a], [, b]) => a.tag.start - b.tag.start);
  const headerRange = ordered.find(([id]) => roles.get(id) === 'header')?.[1] ?? null;
  const heroRange = ordered.find(([id]) => roles.get(id) === 'page')?.[1] ?? null;
  const imgTags = ranges.map((r) => r.tag).filter((t) => t.name === 'img');
  const pictures = rewritePictures(html, imgTags, assets, sizes, heroRange, headerRange);
  const safe = withoutUnsafeLinks(pictures.html, scanTags(pictures.html));
  html = safe.html;
  const hoisted = hoist(html);
  html = hoisted.html;
  const after = elementRanges(html);
  // The hero is the one eager picture inside the first page section (header pictures are eager too).
  const hero = pictures.used.find((p) => p.hero);
  const heading =
    after.find((r) => r.tag.name === 'h1') ?? after.find((r) => /^h[2-3]$/.test(r.tag.name));
  const lcp: PageWeight['lcp'] = hero
    ? { kind: 'image', nodeId: hero.nodeId }
    : { kind: 'text', nodeId: heading?.tag.attrs.get('data-node') ?? null };
  return {
    page,
    pageId: target.pageId,
    kinds: connectedKindsOn(site, target),
    body: html,
    css: [rendered.css, hoisted.css].filter(Boolean).join('\n'),
    pictures: pictures.used,
    preload: pictures.preload ? preloadLink(pictures.preload) : null,
    title: rendered.title || page.title,
    description: rendered.description || null,
    lcp,
    lcpImageBytes: hero ? hero.phoneBytes : 0,
    missing: pictures.missing,
    unlabelled: pictures.unlabelled,
    unsafe: safe.dropped,
  };
}

function socialCard(
  input: BuildInput,
  address: string | undefined,
): { url: string; width: number; height: number; alt: string } | null {
  const asset: ImageAsset | undefined = address ? input.assets.images[address] : undefined;
  if (!asset) return null;
  const widths = widthsFor(asset);
  const w = widths.includes(1440) ? 1440 : widths[widths.length - 1]!;
  return {
    url: `${input.origin}${mediaPath(asset.sha, w)}`,
    width: w,
    height: Math.round((asset.height / asset.width) * w),
    alt: input.site.settings.name,
  };
}

/** The canonical address of a route: `https://x.livesite.app/`, `https://x.livesite.app/menu`. */
export function canonicalOf(origin: string, route: string): string {
  return route === '/' ? `${origin}/` : `${origin}${route}`;
}

async function file(
  path: string,
  contentType: string,
  body: string,
  cache: CacheClass,
): Promise<BuildFile> {
  return { path, contentType, body, cache, hash: await shortHash(body) };
}

export async function buildSite(input: BuildInput): Promise<BuildResult> {
  const { site } = input;
  const problems: BuildProblem[] = [];
  const { pages, skipped } = publishablePages(site);
  if (pages.length === 0)
    problems.push({
      code: 'no_pages',
      route: null,
      message: 'Add a page before you publish.',
      blocking: true,
    });
  if (pages.length > MAX_PAGES)
    problems.push({
      code: 'too_many_pages',
      route: null,
      message: `A site publishes at most ${MAX_PAGES} pages. This one has ${pages.length}.`,
      blocking: true,
    });
  const routeOfPage = new Map(pages.map((p) => [p.id, p.route] as const));
  if (input.free) problems.push(...checkFields(site, routeOfPage));
  // Connected content: the posts and docs pages it adds, its files, and what stops or warns.
  const plan = await connectedPlan(
    site,
    input.connected ?? {},
    pages,
    {
      origin: input.origin,
      builtAt: input.builtAt,
      siteName: site.settings.name || 'Untitled Site',
    },
    shortHash,
  );
  problems.push(...plan.problems);
  if (input.free) problems.push(...checkConnectedFields(site, plan.connected, routeOfPage));
  const targets: DrawTarget[] = [...pages.map((p) => ({ page: p, pageId: p.id })), ...plan.targets];
  const routes = new Set(targets.map((t) => t.page.route));
  const fileRoutes = new Set(plan.files.map((f) => `/${f.path}`));

  const sizes = sizesFor(site);
  const drawn = targets.map((t) => drawPage(input, t, plan.connected, sizes));
  for (const d of drawn) {
    const where = pageWords(d.page.route);
    for (const m of d.missing)
      problems.push({
        code: 'picture_missing',
        route: d.page.route,
        ...(m.nodeId ? { nodeId: m.nodeId } : {}),
        message: `A picture on ${where} couldn't be fetched. Choose it again or remove it.`,
        blocking: true,
      });
    for (const nodeId of d.unlabelled)
      problems.push({
        code: 'alt_missing',
        route: d.page.route,
        ...(nodeId ? { nodeId } : {}),
        message: `A picture on ${where} has no description. Add one so screen readers can say what it shows.`,
        blocking: false,
      });
    for (const nodeId of d.unsafe)
      problems.push({
        code: 'link_unsafe',
        route: d.page.route,
        ...(nodeId ? { nodeId } : {}),
        message: `A link on ${where} runs code, so it was left out. Point it at a page or a web address.`,
        blocking: false,
      });
    problems.push(
      ...checkLinksAndHeadings(
        d.page.route,
        scanTags(d.body),
        new Set([...routes, ...fileRoutes]),
        skipped,
      ),
    );
  }

  // The site sheet (the build's base, the faces, the rules every page shares, the 404's), then each page's own.
  const fonts = input.assets.fonts;
  const sheets = splitSiteCss(
    [BASE_CSS, fontFaceCss(fonts)],
    drawn.map((d) => d.css),
    [NOT_FOUND_CSS],
  );
  const css = sheets.site;
  const cssFile = await file(
    `_assets/site.${await shortHash(css)}.css`,
    TYPES.css,
    css,
    'immutable',
  );
  const pageCss = new Map<string, BuildFile>();
  for (const [i, d] of drawn.entries()) {
    const own = sheets.pages[i] ?? '';
    if (!own) continue;
    pageCss.set(
      d.page.id,
      await file(`_assets/page.${await shortHash(own)}.css`, TYPES.css, own, 'immutable'),
    );
  }

  const lang = site.settings.language || 'en-GB';
  const siteName = site.settings.name || 'Untitled Site';
  const palette = site.theme.palette;
  const favAsset = site.settings.favicon ? input.assets.images[site.settings.favicon] : undefined;
  const favicon = favAsset
    ? { href: mediaPath(favAsset.sha), type: favAsset.contentType }
    : { href: '/favicon.svg', type: TYPES.svg };
  const headingFamily = fontFamilyOf(input, 'heading');
  const fontPreload = preloadFont(fonts, headingFamily, site.theme.type.headingWeight);
  const fontPreloadTag = fontPreload
    ? `<link rel="preload" as="font" type="font/woff2" href="${fontPath(fontPreload.sha)}" crossorigin>`
    : null;
  const logo = favAsset ? `${input.origin}${mediaPath(favAsset.sha)}` : null;

  const files: BuildFile[] = [cssFile];
  const searchFile = drawn.some((d) => d.kinds.has('docs'))
    ? await file(
        `_assets/docs-search.${await shortHash(DOCS_SEARCH_JS)}.js`,
        TYPES.js,
        DOCS_SEARCH_JS,
        'immutable',
      )
    : null;
  const formFile = drawn.some((d) => d.kinds.has('form'))
    ? await file(`_assets/form.${await shortHash(FORM_JS)}.js`, TYPES.js, FORM_JS, 'immutable')
    : null;
  for (const f of [searchFile, formFile]) if (f) files.push(f);
  for (const f of plan.files)
    files.push(
      await file(
        f.path,
        f.contentType,
        f.body,
        f.path.startsWith('_assets/') ? 'immutable' : 'revalidate',
      ),
    );
  const scriptsOf = (d: DrawnPage): BuildFile[] =>
    [d.kinds.has('docs') ? searchFile : null, d.kinds.has('form') ? formFile : null].filter(
      (f): f is BuildFile => !!f,
    );
  // Two pages with the same own rules share one file.
  for (const f of new Map([...pageCss.values()].map((f) => [f.path, f])).values()) files.push(f);
  const weights: PageWeight[] = [];
  const headFor = (d: DrawnPage, preloads: (string | null)[], notFound = false) => {
    const page = d.page;
    const home = page.route === '/';
    // The home page is known by the site's name in search results and tabs ("Harbour & Hearth", not "Home").
    const title = notFound
      ? `Page Not Found · ${siteName}`
      : home && site.settings.name.trim()
        ? siteName
        : d.title;
    const description = notFound ? null : d.description;
    const canonical = canonicalOf(input.origin, notFound ? '/404' : page.route);
    return headHtml({
      lang,
      title,
      description,
      canonical,
      noIndex: notFound || page.seo?.noIndex === true,
      siteName,
      image: socialCard(input, page.seo?.image ?? site.settings.socialImage),
      themeColour: palette.background,
      favicon,
      preloads: preloads.filter((p): p is string => !!p),
      stylesheets: [
        `/${cssFile.path}`,
        ...(!notFound && pageCss.has(page.id) ? [`/${pageCss.get(page.id)!.path}`] : []),
      ],
      scripts: notFound ? [] : scriptsOf(d).map((f) => `/${f.path}`),
      feed: notFound ? null : (plan.feeds.get(d.pageId) ?? null),
      structured: structuredData(
        input.origin,
        siteName,
        site.settings.description,
        home && !notFound,
        logo,
      ),
    });
  };

  for (const d of drawn) {
    const { html: body } = withLandmarks(
      d.body,
      rolesOf(site, d.pageId),
      d.page.title,
      input.badge,
    );
    const doc = pageHtml(lang, headFor(d, [fontPreloadTag, d.preload]), body);
    const htmlFile = await file(filePathOf(d.page.route), TYPES.html, doc, 'revalidate');
    files.push(htmlFile);
    const htmlBytes = byteLength(doc);
    if (htmlBytes > MAX_PAGE_HTML_BYTES)
      problems.push({
        code: 'page_too_large',
        route: d.page.route,
        message: `${d.page.route === '/' ? 'The home page' : d.page.route} is too long to load quickly. Move some sections to their own page.`,
        blocking: true,
      });
    const cssBytes =
      byteLength(css) + (pageCss.has(d.page.id) ? byteLength(pageCss.get(d.page.id)!.body) : 0);
    // A page carries a script only for a Docs section's search or a Form section's sending; the phone menu is a
    // `<details>` element.
    const jsBytes = scriptsOf(d).reduce((sum, f) => sum + byteLength(f.body), 0);
    const fontBytes = fontPreload?.bytes ?? 0;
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
    weights.push(weight);
  }

  // The site's own 404 page: the home page's header and footer around a short message.
  const homePage = pages.find((p) => p.route === '/') ?? pages[0];
  if (homePage) {
    const homeDrawn = drawn.find((d) => d.page.id === homePage.id)!;
    // The home page's header and footer, with no link marked as the page being read.
    const { html: body } = withLandmarks(
      homeDrawn.body.replaceAll(' aria-current="page"', ''),
      rolesOf(site, homePage.id),
      'Page Not Found',
      input.badge,
      NOT_FOUND_HTML,
    );
    const doc = pageHtml(lang, headFor(homeDrawn, [fontPreloadTag], true), body);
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
  if (!favAsset)
    files.push(
      await file(
        'favicon.svg',
        TYPES.svg,
        initialFaviconSvg(siteName, palette.accent, palette['accent-ink']),
        'revalidate',
      ),
    );

  files.sort((a, b) => (a.path < b.path ? -1 : a.path > b.path ? 1 : 0));
  const usedShas = new Set<string>();
  for (const d of drawn) for (const p of d.pictures) usedShas.add(p.sha);
  for (const address of [
    site.settings.socialImage,
    site.settings.favicon,
    ...site.pages.map((p) => p.seo?.image),
  ])
    if (address) {
      const asset = input.assets.images[address];
      if (asset) usedShas.add(asset.sha);
    }
  const assetsBySha = new Map(Object.values(input.assets.images).map((a) => [a.sha, a] as const));
  const images = [...usedShas].sort();
  const manifest: BuildManifest = {
    buildVersion: 1,
    routes: targets.map((t) => t.page.route),
    pages: weights,
    fingerprints: fingerprints(site),
    images,
    fonts: fonts.map((f) => f.sha),
    skipped,
    ...(Object.keys(plan.versions).length ? { connected: plan.versions } : {}),
    totalBytes: files.reduce((sum, f) => sum + byteLength(f.body), 0),
    imageBytesOriginal: images.reduce((sum, sha) => sum + (assetsBySha.get(sha)?.bytes ?? 0), 0),
    imageBytesServed: images.reduce((sum, sha) => {
      const a = assetsBySha.get(sha);
      return sum + (a ? estimatedBytes(a, 768) : 0);
    }, 0),
  };
  return { files, manifest, problems };
}

/** The family name of the Theme's heading or body face, as the font files name it. */
function fontFamilyOf(input: BuildInput, which: 'heading' | 'body'): string | null {
  const id = input.site.theme.type[which];
  const files = input.assets.fonts;
  // The api names each file by the family's display name; the theme stores the id (`playfair-display`).
  const wanted = id.replace(/-/g, ' ').toLowerCase();
  return files.find((f) => f.family.toLowerCase() === wanted)?.family ?? null;
}

/** The 404 page's message, in the site's theme (its palette and faces through the renderer's variables). */
const NOT_FOUND_HTML =
  '<section class="ls-404" aria-labelledby="ls-404-title"><h1 id="ls-404-title">Page not found</h1><p>This page isn’t here. It may have moved, or the link may be mistyped.</p><p><a href="/">Go to the home page</a></p></section>';

const NOT_FOUND_CSS =
  '.ls-404{padding:clamp(64px,12vw,160px) 5%;max-width:720px;margin:0 auto;text-align:center}' +
  '.ls-404 h1{margin:0 0 16px;font-size:clamp(36px,6vw,64px);line-height:1.05}' +
  '.ls-404 p{margin:0 0 12px;color:var(--ls-muted,#555)}' +
  '.ls-404 a{color:var(--ls-accent,#0e7490);font-weight:600}';

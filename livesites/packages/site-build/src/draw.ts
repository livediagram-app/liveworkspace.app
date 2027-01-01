// The pages of a build (blueprint site-build.md "Pages"): each page drawn by the site model's one renderer, its
// pictures served from the site's own address, links that run code dropped, its inline styles moved into rules, and
// what its checks find. Pure.

import {
  articlesForPostPage,
  noticeBarHtml,
  withNotice,
  SITE_FOOTER,
  SITE_HEADER,
  type Site,
  type SitePage,
} from '@livesites/design/site';
import { checkLinksAndHeadings, pageWords, UNSAFE_HREF } from './checks/pages';
import { connectedKindsOn, type DrawTarget } from './connected/plan';
import { hoistInlineStyles } from './css';
import { fnv1a } from './hash';
import { scanTags, writeTag, type Tag } from './html';
import type { SectionRole } from './page-shell';
import { preloadLink, rewritePictures, type PictureUse } from './pictures';
import { elementRanges, sectionRanges } from './tree';
import { rewriteVideos } from './videos';
import { pageFrames, rewriteVideoFiles } from './media/media';
import type { BuildInput, BuildProblem, PageWeight } from './types';

export type DrawnPage = {
  page: SitePage;
  /** The site page drawn: the page itself, or a post's or docs page's page. */
  pageId: string;
  /** The connected kinds it draws, for its scripts. */
  kinds: Set<string>;
  /** The origins its frames may show (media/media.ts). */
  frames: string[];
  /** Background videos the build had no copy of: left out, their posters shown. */
  videosMissing: string[];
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
  missing: { src: string; nodeId: string | null; leftOut?: true }[];
  unlabelled: (string | null)[];
  /** Links that ran code, dropped from the page (their nodes). */
  unsafe: (string | null)[];
};

/** Section ids by role: the site-wide header and footer, and the page's own. */
export function rolesOf(site: Site, pageId: string): Map<string, SectionRole> {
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

export function drawPage(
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
    ...(input.media ? { media: input.media } : {}),
  });
  const roles = rolesOf(site, target.pageId);
  // The notice before anything else, so its link is checked as every other is (timed-changes.md).
  let html = input.notice
    ? withNotice(rendered.html, noticeBarHtml(site, input.notice))
    : rendered.html;
  // Pictures first, on the renderer's own HTML.
  const ranges = elementRanges(html);
  const sections = sectionRanges(ranges);
  const ordered = [...sections.entries()].sort(([, a], [, b]) => a.tag.start - b.tag.start);
  const headerRange = ordered.find(([id]) => roles.get(id) === 'header')?.[1] ?? null;
  // A post's hero is in the post itself (its cover), drawn before the post page's own sections.
  const post =
    target.item && articlesForPostPage(site, target.pageId)?.id === target.item.sectionId
      ? sections.get(target.item.sectionId)
      : undefined;
  const heroRange = post ?? ordered.find(([id]) => roles.get(id) === 'page')?.[1] ?? null;
  const imgTags = ranges.map((r) => r.tag).filter((t) => t.name === 'img');
  const pictures = rewritePictures(html, imgTags, assets, sizes, heroRange, headerRange);
  // Background videos play the site's own copy, or are left out for their poster (videos.ts).
  const videos = rewriteVideos(pictures.html, assets);
  const played = rewriteVideoFiles(videos.html, assets);
  const safe = withoutUnsafeLinks(played, scanTags(played));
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
    videosMissing: videos.missing,
    frames: pageFrames(site, target.pageId, input.media ?? {}),
    unlabelled: pictures.unlabelled,
    unsafe: safe.dropped,
  };
}

/** What a drawn page's checks find: pictures that couldn't be fetched or have no words, links that ran code, and
 *  its links and headings. `targets` holds every route and file the site serves. */
export function drawnProblems(
  d: DrawnPage,
  targets: ReadonlySet<string>,
  skipped: readonly string[],
): BuildProblem[] {
  const problems: BuildProblem[] = [];
  const where = pageWords(d.page.route);
  for (const m of d.missing)
    problems.push({
      code: 'picture_missing',
      route: d.page.route,
      ...(m.nodeId ? { nodeId: m.nodeId } : {}),
      message: m.leftOut
        ? `The picture of a link on ${where} couldn’t be fetched, so its words show alone.`
        : `A picture on ${where} couldn’t be fetched. Choose it again or remove it.`,
      blocking: !m.leftOut,
    });
  if (d.videosMissing.length)
    problems.push({
      code: 'video_missing',
      route: d.page.route,
      message: `${d.videosMissing.length === 1 ? 'A video' : `${d.videosMissing.length} videos`} on ${where} couldn’t be fetched, so ${d.videosMissing.length === 1 ? 'its picture shows' : 'their pictures show'} instead. Check the link is an MP4 or WebM file of 25 MB or less.`,
      blocking: false,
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
  problems.push(...checkLinksAndHeadings(d.page.route, scanTags(d.body), targets, skipped));
  return problems;
}

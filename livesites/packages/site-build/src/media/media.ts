// A build's videos and embeds (docs/specs/030-site/video-and-embeds.md "What loads, and when", "Containment", "Checks
// and reports"): the ones it draws, the links the api reads before it, each page's frame origins, a video file's own
// copy in its link, and what its checks find. All from the parsed site, never from a page's text. Pure.
import {
  domainOf,
  embedName,
  fileKey,
  frameOriginsOf,
  isChromeSlot,
  isMedia,
  parseVideoLink,
  videoPoster,
  type MediaState,
  type Site,
  type SiteEmbed,
  type SiteNode,
  type SiteVideo,
} from '@livesites/design/site';
import { pageWords } from '../checks/pages';
import { lookalikeBrand } from '../checks/lookalike';
import { scanTags, writeTag } from '../html';
import { mediaPath, rootOf } from '../pictures';
import type { BuildAssets, BuildProblem } from '../types';

/** The most different websites and files one page may hold. */
export const EMBEDS_PER_PAGE = 40;

export type MediaUse = { node: SiteNode; pageId: string } & (
  { video: SiteVideo; embed?: undefined } | { embed: SiteEmbed; video?: undefined }
);

/** Every video and embed the site draws: in its mode, and not hidden (what a swap keeps is not drawn). */
export function mediaUses(site: Site): MediaUse[] {
  const out: MediaUse[] = [];
  for (const section of site.sections) {
    const walk = (node: SiteNode) => {
      if (node.props.hidden) return;
      if (node.type === 'image' && isMedia(node.props))
        out.push(
          node.props.media === 'video'
            ? { node, pageId: section.pageId, video: node.props.video! }
            : { node, pageId: section.pageId, embed: node.props.embed! },
        );
      for (const c of node.children ?? []) walk(c);
    };
    walk(rootOf(site, section));
  }
  return out;
}

/** The stills those show, beside the pictures of the person's own: each copied to the site, or left out when it
 *  can't be (none stops a publish). Never one of our own files', which is asked for through its site link each time. */
export function stillAddresses(site: Site, posters: MediaState['posters'] = {}): string[] {
  const out = new Set<string>();
  for (const u of mediaUses(site)) {
    const from = u.video ?? u.embed;
    if (from.own || u.embed?.kind === 'file') continue;
    const found = u.video
      ? (videoPoster(u.video) ?? posters[u.video.url])
      : (u.embed.poster ?? posters[u.embed.url]);
    if (found) out.add(found);
  }
  return [...out];
}

/** The video files played by a press, and their captions, for the api to copy. */
export function videoFiles(site: Site): { videos: string[]; captions: string[] } {
  const videos = new Set<string>();
  const captions = new Set<string>();
  for (const { video } of mediaUses(site))
    if (video && parseVideoLink(video.url)?.provider === 'file') {
      videos.add(video.url);
      if (video.captions) captions.add(video.captions);
    }
  return { videos: [...videos], captions: [...captions] };
}

/** What is known of them, with the video files the build has no copy of among the gone. */
export function mediaStateOf(
  site: Site,
  given: MediaState | undefined,
  assets: BuildAssets,
): MediaState {
  const gone = new Set(given?.gone);
  for (const url of videoFiles(site).videos) if (!assets.videos?.[url]) gone.add(url);
  return { ...given, gone };
}

/** The origins one page's frames may show. */
export function pageFrames(site: Site, pageId: string, state: MediaState): string[] {
  return frameOriginsOf(
    site.sections
      .filter((s) => s.pageId === pageId || isChromeSlot(s.pageId))
      .map((s) => rootOf(site, s)),
    state,
  );
}

/** Each video file's link pointed at the site's own copy, its captions with it. */
export function rewriteVideoFiles(html: string, assets: BuildAssets): string {
  if (!html.includes(' data-v="file"')) return html;
  let out = '';
  let at = 0;
  for (const t of scanTags(html)) {
    if (t.closing || t.name !== 'a' || t.attrs.get('data-v') !== 'file' || t.attrs.has('data-f'))
      continue;
    const asset = assets.videos?.[t.attrs.get('href') ?? ''];
    if (!asset) continue;
    const vtt = assets.captions?.[t.attrs.get('data-vtt') ?? ''];
    out +=
      html.slice(at, t.start) +
      writeTag(
        'a',
        [...t.attrs].flatMap(([k, v]): [string, string | null][] => [
          [
            k,
            k === 'href'
              ? mediaPath(asset.sha)
              : k === 'data-vtt'
                ? vtt
                  ? mediaPath(vtt.sha)
                  : null
                : v,
          ],
        ]),
      );
    at = t.end;
  }
  return out + html.slice(at);
}

/** The company a website's name is made to look like, or null; the company's own `<brand>.com` is its own. */
export function impersonates(url: string): string | null {
  const labels = domainOf(url).split('.');
  const brand = lookalikeBrand(labels.slice(0, -1).join('-'));
  return brand && labels.slice(-2).join('.') !== `${brand}.com` ? brand : null;
}

/** What the checks find of them: an address that can't be shown stops the publish; what has gone, refuses or has no
 *  title is said, and publishes tidily. */
export function checkMedia(
  site: Site,
  routeOfPage: ReadonlyMap<string, string>,
  state: MediaState,
  origin: string,
): BuildProblem[] {
  const problems: BuildProblem[] = [];
  const perPage = new Map<string, Set<string>>();
  const own = domainOf(origin);
  for (const u of mediaUses(site)) {
    const route = routeOfPage.get(u.pageId) ?? null;
    if (route === null && !isChromeSlot(u.pageId)) continue;
    const where = route === null ? 'every page' : pageWords(route);
    const add = (code: BuildProblem['code'], message: string, blocking = false) =>
      problems.push({ code, route, nodeId: u.node.id, message, blocking });
    if (u.video) {
      const file = parseVideoLink(u.video.url)?.provider === 'file';
      if (state.gone?.has(u.video.url))
        add(
          'media_gone',
          file
            ? `The video ${named(u.video.title)}on ${where} couldn’t be fetched, so a message shows instead. Check the link is an MP4 or WebM file of 25 MB or less.`
            : `The video ${named(u.video.title)}on ${where} has been removed or made private, so a message shows instead.`,
        );
      else if (!u.video.title)
        add(
          'embed_untitled',
          `A video on ${where} has no title. Add one so screen readers can say what it is.`,
        );
      continue;
    }
    const e = u.embed;
    if (e.kind === 'card') continue;
    const seen = perPage.get(u.pageId) ?? new Set<string>();
    perPage.set(u.pageId, seen.add(e.kind === 'file' ? fileKey(e) : e.url));
    if (e.kind === 'file') {
      if (!e.code || state.gone?.has(fileKey(e)))
        add(
          'media_gone',
          `${e.title ?? e.name ?? 'A file'} on ${where} isn’t shared any more, so a message shows instead. Choose it again or remove it.`,
        );
      continue;
    }
    if (state.refuses?.has(e.url)) {
      add(
        'embed_refuses',
        `${domainOf(e.url)} doesn’t let other sites show it, so ${where} has a link card instead.`,
      );
      continue;
    }
    if (domainOf(e.url) === own)
      add(
        'embed_unsafe',
        `${where === 'every page' ? 'A page' : capital(where)} can’t show this site inside itself. Remove the embed.`,
        true,
      );
    else if (impersonates(e.url))
      add(
        'embed_unsafe',
        `${domainOf(e.url)} on ${where} looks like it belongs to another company, so it can’t be embedded. Remove it or use another website.`,
        true,
      );
    if (!e.title)
      add(
        'embed_untitled',
        `${embedName(e)} on ${where} has no title. Add one so screen readers can say what it is.`,
      );
  }
  for (const [pageId, seen] of perPage)
    if (seen.size > EMBEDS_PER_PAGE)
      problems.push({
        code: 'too_many_embeds',
        route: routeOfPage.get(pageId) ?? null,
        message: `A page holds at most ${EMBEDS_PER_PAGE} embeds. ${capital(pageWords(routeOfPage.get(pageId) ?? '/'))} has ${seen.size}.`,
        blocking: true,
      });
  return problems;
}

const named = (title: string | undefined) => (title ? `"${title}" ` : '');
const capital = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
